import * as Y from 'yjs';
import * as awarenessProtocol from 'y-protocols/awareness';
import { Workspace } from '../models/Workspace.js';
import { Room } from '../models/Room.js';
import { createInitialFiles } from '../utils/starterTemplates.js';

const PARTICIPANT_COLORS = [
  '#2F81F7',
  '#3FB950',
  '#D29922',
  '#F85149',
  '#A371F7',
  '#39D353',
  '#79C0FF',
  '#FF7B72',
];

// roomId (string) -> session object
const sessions = new Map();
const sessionPromises = new Map();
let ioInstance = null;

export const setSocketIO = (io) => {
  ioInstance = io;
};

export const getSocketIO = () => ioInstance;

export const pickUserColor = (userId) => {
  const str = userId.toString();
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return PARTICIPANT_COLORS[hash % PARTICIPANT_COLORS.length];
};

const seedDocFromFiles = (ydoc, files) => {
  const metaMap = ydoc.getMap('filesMeta');
  ydoc.transact(() => {
    files.forEach((file, index) => {
      const existingMeta = metaMap.get(file.id);
      if (!existingMeta) {
        metaMap.set(file.id, {
          id: file.id,
          name: file.name,
          language: file.language || 'plaintext',
          order: index,
        });
      }
      const ytext = ydoc.getText(`file:${file.id}`);
      if (ytext.length === 0 && file.content) {
        ytext.insert(0, file.content);
      }
    });
  }, 'server-seed');
};

export const extractFilesFromDoc = (ydoc) => {
  const metaMap = ydoc.getMap('filesMeta');
  const entries = [];
  metaMap.forEach((meta, id) => {
    if (!meta || meta.deleted) return;
    const ytext = ydoc.getText(`file:${id}`);
    entries.push({
      id: meta.id || id,
      name: meta.name,
      language: meta.language || 'plaintext',
      order: typeof meta.order === 'number' ? meta.order : 0,
      content: ytext.toString(),
      updatedAt: new Date(),
    });
  });

  entries.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  return entries.map(({ order: _order, ...rest }) => rest);
};

export const getOrCreateSession = async (room) => {
  const roomKey = room._id.toString();
  if (sessions.has(roomKey)) {
    return sessions.get(roomKey);
  }
  if (sessionPromises.has(roomKey)) {
    return sessionPromises.get(roomKey);
  }

  const initPromise = (async () => {
    let workspace = await Workspace.findOne({ roomId: room._id });
    if (!workspace) {
      const initial = createInitialFiles(room.language, room.title);
      workspace = await Workspace.create({
        roomId: room._id,
        files: initial.files,
        activeFile: initial.activeFile,
      });
    }

    const ydoc = new Y.Doc();
    if (workspace.snapshot && workspace.snapshot.length > 0) {
      try {
        Y.applyUpdate(ydoc, new Uint8Array(workspace.snapshot), 'server-load');
      } catch {
        seedDocFromFiles(ydoc, workspace.files);
      }
    } else {
      seedDocFromFiles(ydoc, workspace.files);
    }

    // Guarantee filesMeta is populated if snapshot lacked metadata
    if (ydoc.getMap('filesMeta').size === 0 && workspace.files.length > 0) {
      seedDocFromFiles(ydoc, workspace.files);
    }

    const awareness = new awarenessProtocol.Awareness(ydoc);
    const session = {
      roomId: roomKey,
      roomCode: room.roomCode,
      ydoc,
      awareness,
      activeFile: workspace.activeFile || workspace.files[0]?.id || '',
      // roomId -> userId -> { user info, sockets: Set<socketId>, socketFiles: Map<socketId, string> }
      userPresence: new Map(),
      socketUsers: new Map(), // socketId -> userId
      socketAwarenessIds: new Map(), // socketId -> Set<number>
      saveTimer: null,
      dirty: false,
    };

    sessions.set(roomKey, session);
    return session;
  })();

  sessionPromises.set(roomKey, initPromise);
  try {
    return await initPromise;
  } finally {
    sessionPromises.delete(roomKey);
  }
};

export const getSession = (roomKey) => sessions.get(roomKey) || null;

export const persistSession = async (roomKey, activeFileOverride = null) => {
  const session = sessions.get(roomKey);
  if (!session) return null;

  if (session.saveTimer) {
    clearTimeout(session.saveTimer);
    session.saveTimer = null;
  }

  const files = extractFilesFromDoc(session.ydoc);
  if (activeFileOverride && files.some((f) => f.id === activeFileOverride)) {
    session.activeFile = activeFileOverride;
  } else if (!files.some((f) => f.id === session.activeFile)) {
    session.activeFile = files[0]?.id || '';
  }

  const snapshot = Buffer.from(Y.encodeStateAsUpdate(session.ydoc));

  const workspace = await Workspace.findOneAndUpdate(
    { roomId: roomKey },
    {
      $set: {
        files,
        activeFile: session.activeFile,
        snapshot,
      },
    },
    { new: true, upsert: true }
  );

  await Room.updateOne({ _id: roomKey }, { $set: { updatedAt: new Date() } });
  session.dirty = false;
  return workspace;
};

export const schedulePersist = (roomKey, delayMs = 3000) => {
  const session = sessions.get(roomKey);
  if (!session) return;
  session.dirty = true;

  if (session.saveTimer) {
    clearTimeout(session.saveTimer);
  }

  session.saveTimer = setTimeout(() => {
    persistSession(roomKey).catch((err) => {
      console.error(`Failed auto-persisting workspace for room ${roomKey}:`, err.message);
    });
  }, delayMs);
};

export const addParticipantSocket = (roomKey, socketId, userInfo) => {
  const session = sessions.get(roomKey);
  if (!session) {
    return { isFirstSocketForUser: false, participants: [] };
  }

  const userId = String(userInfo.userId);
  let entry = session.userPresence.get(userId);
  const isFirstSocketForUser = !entry;

  if (!entry) {
    entry = {
      userId,
      name: userInfo.name,
      email: userInfo.email,
      color: userInfo.color,
      role: userInfo.role,
      activeFileName: null,
      sockets: new Set(),
      socketFiles: new Map(),
    };
    session.userPresence.set(userId, entry);
  } else {
    entry.name = userInfo.name;
    entry.role = userInfo.role;
  }

  entry.sockets.add(socketId);
  session.socketUsers.set(socketId, userId);

  return {
    isFirstSocketForUser,
    participants: getRoomParticipants(roomKey),
  };
};

export const removeParticipantSocket = (roomKey, socketId) => {
  const session = sessions.get(roomKey);
  if (!session) {
    return { isLastSocketForUser: false, userId: null, participants: [] };
  }

  const userId = session.socketUsers.get(socketId);
  session.socketUsers.delete(socketId);

  if (!userId) {
    return { isLastSocketForUser: false, userId: null, participants: getRoomParticipants(roomKey) };
  }

  const entry = session.userPresence.get(userId);
  if (!entry) {
    return { isLastSocketForUser: false, userId, participants: getRoomParticipants(roomKey) };
  }

  entry.sockets.delete(socketId);
  entry.socketFiles.delete(socketId);

  let isLastSocketForUser = false;
  if (entry.sockets.size === 0) {
    session.userPresence.delete(userId);
    isLastSocketForUser = true;
  } else {
    const latestFile = Array.from(entry.socketFiles.values()).pop() || null;
    entry.activeFileName = latestFile;
  }

  return {
    isLastSocketForUser,
    userId,
    participants: getRoomParticipants(roomKey),
  };
};

export const updateParticipantActiveFile = (roomKey, socketId, fileName) => {
  const session = sessions.get(roomKey);
  if (!session) return false;

  const userId = session.socketUsers.get(socketId);
  if (!userId) return false;

  const entry = session.userPresence.get(userId);
  if (!entry) return false;

  const prev = entry.activeFileName;
  entry.socketFiles.set(socketId, fileName);
  entry.activeFileName = fileName;
  return prev !== fileName;
};

export const getRoomParticipants = (roomKey) => {
  const session = sessions.get(roomKey);
  if (!session) return [];

  return Array.from(session.userPresence.values()).map((entry) => ({
    userId: entry.userId,
    name: entry.name,
    email: entry.email,
    color: entry.color,
    role: entry.role,
    activeFileName: entry.activeFileName || null,
    status: 'online',
  }));
};

export const getActiveParticipantCount = (roomKey) => getRoomParticipants(roomKey).length;

export const getRoomLiveState = (roomKey) => {
  const session = sessions.get(roomKey);
  if (!session) return null;
  return {
    files: extractFilesFromDoc(session.ydoc),
    activeFile: session.activeFile,
  };
};

export const syncLiveDocFromFiles = (roomKey, files, activeFile) => {
  const session = sessions.get(roomKey);
  if (!session) return;

  const ydoc = session.ydoc;
  const metaMap = ydoc.getMap('filesMeta');

  ydoc.transact(() => {
    const incomingIds = new Set(files.map((f) => f.id));
    Array.from(metaMap.keys()).forEach((existingId) => {
      if (!incomingIds.has(existingId)) {
        metaMap.delete(existingId);
      }
    });

    files.forEach((file, index) => {
      metaMap.set(file.id, {
        id: file.id,
        name: file.name,
        language: file.language || 'plaintext',
        order: index,
      });
      const ytext = ydoc.getText(`file:${file.id}`);
      const current = ytext.toString();
      if (current !== (file.content ?? '')) {
        ytext.delete(0, current.length);
        if (file.content) {
          ytext.insert(0, file.content);
        }
      }
    });
  }, 'rest-sync');

  if (activeFile) {
    session.activeFile = activeFile;
  }

  if (ioInstance) {
    const update = Buffer.from(Y.encodeStateAsUpdate(ydoc)).toString('base64');
    ioInstance.to(roomKey).emit('yjs-sync', {
      state: update,
      activeFile: session.activeFile,
    });
  }
};

export const cleanupSessionIfEmpty = async (roomKey) => {
  const session = sessions.get(roomKey);
  if (!session) return;
  if (session.userPresence.size > 0) return;

  if (session.dirty || session.saveTimer) {
    await persistSession(roomKey).catch((err) => {
      console.error(`Error flushing session ${roomKey}:`, err.message);
    });
  }

  session.awareness.destroy();
  session.ydoc.destroy();
  sessions.delete(roomKey);
};

export const disconnectRoomUser = (roomKey, userId, reason) => {
  if (!ioInstance) return;
  const session = sessions.get(roomKey);
  if (!session) return;

  const targetUserId = userId.toString();
  const entry = session.userPresence.get(targetUserId);
  if (entry) {
    Array.from(entry.sockets).forEach((socketId) => {
      const targetSocket = ioInstance.sockets.sockets.get(socketId);
      if (targetSocket) {
        targetSocket.emit('room-kicked', { roomId: roomKey, reason });
        targetSocket.leave(roomKey);
      }
      session.socketUsers.delete(socketId);
      const clientIds = session.socketAwarenessIds.get(socketId);
      if (clientIds && clientIds.size > 0) {
        awarenessProtocol.removeAwarenessStates(session.awareness, Array.from(clientIds), 'kicked');
        session.socketAwarenessIds.delete(socketId);
      }
    });
    session.userPresence.delete(targetUserId);
  }

  ioInstance.to(roomKey).emit('participants-updated', {
    participants: getRoomParticipants(roomKey),
  });
};

export const broadcastRoomDeleted = (roomKey) => {
  if (!ioInstance) return;
  ioInstance.to(roomKey).emit('room-deleted', { roomId: roomKey });
  const session = sessions.get(roomKey);
  if (session) {
    if (session.saveTimer) clearTimeout(session.saveTimer);
    session.awareness.destroy();
    session.ydoc.destroy();
    sessions.delete(roomKey);
  }
};

export const clearAllSessions = () => {
  sessions.forEach((session) => {
    if (session.saveTimer) clearTimeout(session.saveTimer);
    session.awareness.destroy();
    session.ydoc.destroy();
  });
  sessions.clear();
};

