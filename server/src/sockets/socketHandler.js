import * as Y from 'yjs';
import * as awarenessProtocol from 'y-protocols/awareness';
import { verifyToken } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Room } from '../models/Room.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { findRoomByIdentifier, isRoomMember, isRoomOwner } from '../services/roomService.js';
import {
  setSocketIO,
  pickUserColor,
  getOrCreateSession,
  getSession,
  persistSession,
  schedulePersist,
  addParticipantSocket,
  removeParticipantSocket,
  updateParticipantActiveFile,
  getRoomParticipants,
  cleanupSessionIfEmpty,
} from '../services/collaborationService.js';

const toUint8Array = (payload) => {
  if (!payload) return null;
  if (payload instanceof Uint8Array) return payload;
  if (Buffer.isBuffer(payload)) return new Uint8Array(payload);
  if (typeof payload === 'string') return new Uint8Array(Buffer.from(payload, 'base64'));
  if (payload instanceof ArrayBuffer) return new Uint8Array(payload);
  if (Array.isArray(payload)) return new Uint8Array(payload);
  return null;
};

const reply = (ack, data) => {
  if (typeof ack === 'function') ack(data);
};

export const registerSocketHandlers = (io) => {
  setSocketIO(io);

  // Authenticate every socket connection via JWT
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

      if (!rawToken) {
        return next(new Error('UNAUTHORIZED: Authentication token required'));
      }

      const decoded = verifyToken(rawToken);
      const user = await User.findById(decoded.sub).select('-passwordHash');
      if (!user) {
        return next(new Error('UNAUTHORIZED: User not found'));
      }

      const verifiedUserId = user._id.toString();
      const claimedUserId = socket.handshake.auth?.userId;
      if (claimedUserId && String(claimedUserId) !== verifiedUserId) {
        return next(new Error('UNAUTHORIZED: Token user mismatch'));
      }

      const verifiedUser = {
        id: verifiedUserId,
        name: user.name,
        email: user.email,
        color: pickUserColor(user._id),
      };
      socket.user = verifiedUser;
      socket.data.user = verifiedUser;
      socket.data.joinedRooms = new Set();

      return next();
    } catch {
      return next(new Error('UNAUTHORIZED: Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;

    socket.on('join-room', async ({ roomId } = {}, ack) => {
      try {
        const room = await findRoomByIdentifier(roomId);
        if (!isRoomMember(room, user.id)) {
          return reply(ack, {
            ok: false,
            error: 'You are not authorized to join this room. Join the room first.',
            code: 'FORBIDDEN',
          });
        }

        const roomKey = room._id.toString();
        const session = await getOrCreateSession(room);

        await socket.join(roomKey);
        socket.data.joinedRooms.add(roomKey);

        const role = isRoomOwner(room, user.id) ? 'owner' : 'editor';
        const { isFirstSocketForUser, participants } = addParticipantSocket(roomKey, socket.id, {
          userId: user.id,
          name: user.name,
          email: user.email,
          color: user.color,
          role,
        });

        await Room.updateOne(
          { _id: room._id, 'members.user': user.id },
          { $set: { 'members.$.lastAccessedAt': new Date() } }
        );

        const stateBase64 = Buffer.from(Y.encodeStateAsUpdate(session.ydoc)).toString('base64');
        const awarenessIds = Array.from(session.awareness.getStates().keys());
        const awarenessBase64 =
          awarenessIds.length > 0
            ? Buffer.from(
                awarenessProtocol.encodeAwarenessUpdate(session.awareness, awarenessIds)
              ).toString('base64')
            : null;

        socket.emit('yjs-sync', {
          roomId: roomKey,
          state: stateBase64,
          activeFile: session.activeFile,
        });

        if (awarenessBase64) {
          socket.emit('awareness-update', {
            roomId: roomKey,
            update: awarenessBase64,
          });
        }

        io.to(roomKey).emit('participants-updated', { participants });
        if (isFirstSocketForUser) {
          socket.to(roomKey).emit('user-joined', {
            userId: user.id,
            name: user.name,
            color: user.color,
            timestamp: new Date().toISOString(),
          });
        }

        return reply(ack, {
          ok: true,
          roomId: roomKey,
          roomCode: room.roomCode,
          participants,
          activeFile: session.activeFile,
        });
      } catch (err) {
        return reply(ack, {
          ok: false,
          error: err.message || 'Unable to join room',
          code: err.code || 'JOIN_FAILED',
        });
      }
    });

    socket.on('leave-room', async ({ roomId } = {}, ack) => {
      try {
        const roomKey = roomId ? roomId.toString() : null;
        if (!roomKey || !socket.data.joinedRooms.has(roomKey)) {
          return reply(ack, { ok: true });
        }
        await handleSocketLeaveRoom(socket, io, roomKey);
        return reply(ack, { ok: true });
      } catch (err) {
        return reply(ack, { ok: false, error: err.message });
      }
    });

    socket.on('yjs-update', async ({ roomId, update } = {}, ack) => {
      try {
        const roomKey = roomId?.toString();
        if (!roomKey || !socket.data.joinedRooms.has(roomKey)) {
          return reply(ack, { ok: false, error: 'Not joined to this room', code: 'FORBIDDEN' });
        }

        const session = getSession(roomKey);
        if (!session) {
          return reply(ack, { ok: false, error: 'Room session not found', code: 'NOT_FOUND' });
        }

        const updateBytes = toUint8Array(update);
        if (!updateBytes || updateBytes.byteLength === 0) {
          return reply(ack, { ok: false, error: 'Invalid Yjs update payload' });
        }

        Y.applyUpdate(session.ydoc, updateBytes, socket.id);

        const encoded = Buffer.from(updateBytes).toString('base64');
        socket.to(roomKey).emit('yjs-update', {
          roomId: roomKey,
          update: encoded,
        });

        schedulePersist(roomKey);
        return reply(ack, { ok: true });
      } catch (err) {
        return reply(ack, { ok: false, error: err.message || 'Failed to apply Yjs update' });
      }
    });

    socket.on('awareness-update', ({ roomId, update, activeFileName } = {}) => {
      const roomKey = roomId?.toString();
      if (!roomKey || !socket.data.joinedRooms.has(roomKey)) return;

      const session = getSession(roomKey);
      if (!session) return;

      if (activeFileName !== undefined) {
        const changed = updateParticipantActiveFile(roomKey, socket.id, activeFileName);
        if (changed) {
          io.to(roomKey).emit('participants-updated', {
            participants: getRoomParticipants(roomKey),
          });
        }
      }

      const updateBytes = toUint8Array(update);
      if (!updateBytes || updateBytes.byteLength === 0) return;

      // Track awareness client IDs owned by this socket so disconnect cleans up cursors
      const prevIds = new Set(session.awareness.getStates().keys());
      awarenessProtocol.applyAwarenessUpdate(session.awareness, updateBytes, socket.id);
      const nextIds = new Set(session.awareness.getStates().keys());

      if (!session.socketAwarenessIds.has(socket.id)) {
        session.socketAwarenessIds.set(socket.id, new Set());
      }
      const owned = session.socketAwarenessIds.get(socket.id);
      nextIds.forEach((id) => {
        if (!prevIds.has(id)) owned.add(id);
      });

      const encoded = Buffer.from(updateBytes).toString('base64');
      socket.to(roomKey).emit('awareness-update', {
        roomId: roomKey,
        update: encoded,
      });
    });

    socket.on('chat-message', async ({ roomId, message } = {}, ack) => {
      try {
        const roomKey = roomId?.toString();
        if (!roomKey || !socket.data.joinedRooms.has(roomKey)) {
          return reply(ack, { ok: false, error: 'You must join the room before chatting.', code: 'FORBIDDEN' });
        }

        const room = await Room.findById(roomKey);
        if (!room || !isRoomMember(room, user.id)) {
          return reply(ack, { ok: false, error: 'Room membership required.', code: 'FORBIDDEN' });
        }

        const cleanMessage = typeof message === 'string' ? message.trim() : '';
        if (!cleanMessage || cleanMessage.length > 2000) {
          return reply(ack, { ok: false, error: 'Message must be between 1 and 2000 characters.' });
        }

        const saved = await ChatMessage.create({
          roomId: room._id,
          sender: user.id,
          senderName: user.name,
          message: cleanMessage,
        });

        const payload = {
          _id: saved._id.toString(),
          roomId: roomKey,
          senderId: user.id,
          senderName: user.name,
          sender: {
            _id: user.id,
            name: user.name,
            email: user.email,
          },
          message: saved.message,
          createdAt: saved.createdAt,
        };

        io.to(roomKey).emit('chat-message', payload);
        return reply(ack, { ok: true, message: payload });
      } catch (err) {
        return reply(ack, { ok: false, error: err.message || 'Failed to send message' });
      }
    });

    socket.on('save-workspace', async ({ roomId, activeFile } = {}, ack) => {
      try {
        const roomKey = roomId?.toString();
        if (!roomKey || !socket.data.joinedRooms.has(roomKey)) {
          return reply(ack, { ok: false, error: 'Not joined to this room', code: 'FORBIDDEN' });
        }

        const room = await Room.findById(roomKey);
        if (!room || !isRoomMember(room, user.id)) {
          return reply(ack, { ok: false, error: 'Room membership required.', code: 'FORBIDDEN' });
        }

        const workspace = await persistSession(roomKey, activeFile);
        const savedInfo = {
          savedAt: workspace?.updatedAt || new Date().toISOString(),
          savedBy: user.name,
        };

        io.to(roomKey).emit('workspace-saved', savedInfo);
        return reply(ack, { ok: true, ...savedInfo });
      } catch (err) {
        return reply(ack, { ok: false, error: err.message || 'Failed to save workspace' });
      }
    });

    socket.on('disconnect', async () => {
      const rooms = Array.from(socket.data.joinedRooms || []);
      for (const roomKey of rooms) {
        await handleSocketLeaveRoom(socket, io, roomKey);
      }
    });
  });
};

async function handleSocketLeaveRoom(socket, io, roomKey) {
  const user = socket.user;
  socket.data.joinedRooms.delete(roomKey);
  await socket.leave(roomKey);

  const session = getSession(roomKey);
  if (!session) return;

  const { isLastSocketForUser, participants } = removeParticipantSocket(roomKey, socket.id);

  const clientIds = session.socketAwarenessIds.get(socket.id);
  if (clientIds && clientIds.size > 0) {
    const ids = Array.from(clientIds);
    awarenessProtocol.removeAwarenessStates(session.awareness, ids, 'disconnect');
    const removalUpdate = Buffer.from(
      awarenessProtocol.encodeAwarenessUpdate(session.awareness, ids)
    ).toString('base64');
    socket.to(roomKey).emit('awareness-update', {
      roomId: roomKey,
      update: removalUpdate,
    });
    session.socketAwarenessIds.delete(socket.id);
  }

  io.to(roomKey).emit('participants-updated', { participants });
  if (isLastSocketForUser) {
    socket.to(roomKey).emit('user-left', {
      userId: user.id,
      name: user.name,
      timestamp: new Date().toISOString(),
    });
  }

  await cleanupSessionIfEmpty(roomKey);
}

