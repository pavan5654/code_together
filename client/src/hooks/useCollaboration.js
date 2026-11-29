import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Y from 'yjs';
import * as awarenessProtocol from 'y-protocols/awareness';
import { createSocketConnection } from '../services/socket';
import { api } from '../services/api';
import { inferLanguageFromName } from '../utils/languages';

const uint8ToBase64 = (bytes) => {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

const base64ToUint8 = (base64) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const pickColor = (userId = '') => {
  const palette = [
    '#2F81F7',
    '#3FB950',
    '#D29922',
    '#F85149',
    '#A371F7',
    '#39D353',
    '#79C0FF',
    '#FF7B72',
  ];
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
};

const extractOrderedFiles = (ydoc) => {
  const metaMap = ydoc.getMap('filesMeta');
  const list = [];
  metaMap.forEach((meta, id) => {
    if (!meta || meta.deleted) return;
    list.push({
      id: meta.id || id,
      name: meta.name,
      language: meta.language || 'plaintext',
      order: typeof meta.order === 'number' ? meta.order : 0,
    });
  });
  list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  return list;
};

export const useCollaboration = ({ room, user, token, onToast, onKicked, onRoomDeleted }) => {
  const roomId = room?._id;
  const ydoc = useMemo(() => new Y.Doc(), [roomId]);
  const awareness = useMemo(() => new awarenessProtocol.Awareness(ydoc), [ydoc]);

  const socketRef = useRef(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [files, setFiles] = useState([]);
  const [activeFileId, setActiveFileId] = useState('');
  const [participants, setParticipants] = useState([]);
  const [messages, setMessages] = useState([]);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [synced, setSynced] = useState(false);

  // Keep local awareness state populated with user info
  useEffect(() => {
    if (!user) return;
    awareness.setLocalStateField('user', {
      id: user._id,
      name: user.name,
      color: pickColor(user._id),
    });
  }, [awareness, user]);

  // Dynamically inject remote cursor styles per awareness clientID
  useEffect(() => {
    const styleId = 'codetogether-awareness-styles';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    const updateCursorStyles = () => {
      const rules = [];
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === awareness.clientID || !state?.user) return;
        const color = state.user.color || '#2F81F7';
        const safeName = (state.user.name || 'Developer').replace(/["\\]/g, '');
        rules.push(`
          .yRemoteSelection-${clientId} {
            background-color: ${color}33;
          }
          .yRemoteSelectionHead-${clientId} {
            position: absolute;
            border-left: 2px solid ${color};
            border-top: 2px solid ${color};
            border-bottom: 2px solid ${color};
            height: 100%;
            box-sizing: border-box;
          }
          .yRemoteSelectionHead-${clientId}::after {
            content: "${safeName}";
            position: absolute;
            top: -18px;
            left: -2px;
            background: ${color};
            color: #0B0F17;
            font-family: Inter, sans-serif;
            font-size: 10px;
            font-weight: 600;
            line-height: 1;
            padding: 2px 5px;
            border-radius: 3px 3px 3px 0;
            white-space: nowrap;
            pointer-events: none;
            z-index: 20;
          }
        `);
      });
      styleEl.textContent = rules.join('\n');
    };

    awareness.on('change', updateCursorStyles);
    updateCursorStyles();

    return () => {
      awareness.off('change', updateCursorStyles);
    };
  }, [awareness]);

  // Sync React file list state from Y.Map('filesMeta')
  useEffect(() => {
    const metaMap = ydoc.getMap('filesMeta');
    const syncFiles = () => {
      const nextFiles = extractOrderedFiles(ydoc);
      setFiles(nextFiles);
      setActiveFileId((prev) => {
        if (prev && nextFiles.some((f) => f.id === prev)) return prev;
        return nextFiles[0]?.id || '';
      });
    };

    metaMap.observe(syncFiles);
    syncFiles();
    return () => metaMap.unobserve(syncFiles);
  }, [ydoc]);

  // Load persisted chat history & establish Socket.IO connection
  useEffect(() => {
    if (!roomId || !user) return undefined;

    let isMounted = true;
    const socket = createSocketConnection({ token, userId: user._id });
    socketRef.current = socket;

    const loadChatHistory = async () => {
      try {
        const { data } = await api.get(`/rooms/${roomId}/messages`);
        if (isMounted) {
          setMessages(data.data.messages || []);
        }
      } catch {
        // Non-fatal if chat history fails initially
      }
    };
    loadChatHistory();

    const joinRoomChannel = () => {
      socket.emit('join-room', { roomId }, (res) => {
        if (!isMounted) return;
        if (!res?.ok) {
          onToast?.(res?.error || 'Failed to join room session.', 'error');
          return;
        }
        setParticipants(res.participants || []);
        if (res.activeFile) {
          setActiveFileId((prev) => prev || res.activeFile);
        }
      });
    };

    socket.on('connect', () => {
      if (!isMounted) return;
      setConnectionStatus('connected');
      joinRoomChannel();
    });

    socket.io.on('reconnect_attempt', () => {
      if (isMounted) setConnectionStatus('reconnecting');
    });

    socket.on('disconnect', () => {
      if (isMounted) setConnectionStatus('disconnected');
    });

    socket.on('connect_error', () => {
      if (isMounted) setConnectionStatus('disconnected');
    });

    socket.on('yjs-sync', ({ state, activeFile }) => {
      if (!state) return;
      Y.applyUpdate(ydoc, base64ToUint8(state), 'remote');
      if (activeFile) {
        setActiveFileId((prev) => prev || activeFile);
      }
      setSynced(true);
    });

    socket.on('yjs-update', ({ update }) => {
      if (!update) return;
      Y.applyUpdate(ydoc, base64ToUint8(update), 'remote');
    });

    socket.on('awareness-update', ({ update }) => {
      if (!update) return;
      awarenessProtocol.applyAwarenessUpdate(awareness, base64ToUint8(update), 'remote');
    });

    socket.on('participants-updated', ({ participants: next }) => {
      if (isMounted) {
        setParticipants(next || []);
      }
    });

    socket.on('user-joined', ({ name }) => {
      onToast?.(`${name} joined the room`, 'info');
    });

    socket.on('user-left', ({ name }) => {
      onToast?.(`${name} left the room`, 'info');
    });

    socket.on('chat-message', (msg) => {
      if (isMounted) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === msg._id)) return prev;
          return [...prev, msg];
        });
      }
    });

    socket.on('workspace-saved', ({ savedAt, savedBy }) => {
      if (isMounted) {
        setLastSavedAt(savedAt);
        onToast?.(`Workspace saved by ${savedBy}`, 'success');
      }
    });

    socket.on('room-kicked', ({ reason }) => {
      onKicked?.(reason || 'You were removed from this room.');
    });

    socket.on('room-deleted', () => {
      onRoomDeleted?.();
    });

    // Broadcast local Yjs document updates (skip remote/seed origins to avoid loops)
    const handleDocUpdate = (update, origin) => {
      if (origin === 'remote') return;
      if (socket.connected) {
        socket.emit('yjs-update', {
          roomId,
          update: uint8ToBase64(update),
        });
      }
    };
    ydoc.on('update', handleDocUpdate);

    // Broadcast local awareness cursor/selection updates
    const handleAwarenessUpdate = ({ added, updated, removed }, origin) => {
      if (origin === 'remote') return;
      const changedClients = added.concat(updated).concat(removed);
      if (changedClients.length === 0 || !socket.connected) return;
      const encoded = awarenessProtocol.encodeAwarenessUpdate(awareness, changedClients);
      socket.emit('awareness-update', {
        roomId,
        update: uint8ToBase64(encoded),
      });
    };
    awareness.on('update', handleAwarenessUpdate);

    return () => {
      isMounted = false;
      ydoc.off('update', handleDocUpdate);
      awareness.off('update', handleAwarenessUpdate);
      awareness.destroy();
      if (socket.connected) {
        socket.emit('leave-room', { roomId });
      }
      socket.disconnect();
    };
  }, [roomId, user, token, ydoc, awareness, onToast, onKicked, onRoomDeleted]);

  const getFileText = useCallback((fileId) => ydoc.getText(`file:${fileId}`), [ydoc]);

  const notifyActiveFile = useCallback(
    (fileName) => {
      if (socketRef.current?.connected) {
        socketRef.current.emit('awareness-update', {
          roomId,
          activeFileName: fileName,
        });
      }
    },
    [roomId]
  );

  const createFile = useCallback(
    (rawName) => {
      const name = rawName.trim();
      if (!name) return null;

      const existing = extractOrderedFiles(ydoc);
      if (existing.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
        onToast?.(`File "${name}" already exists.`, 'error');
        return null;
      }

      const id = crypto.randomUUID ? crypto.randomUUID() : `file-${Date.now()}`;
      const language = inferLanguageFromName(name);
      const maxOrder = existing.reduce((max, f) => Math.max(max, f.order), -1);

      const metaMap = ydoc.getMap('filesMeta');
      ydoc.transact(() => {
        metaMap.set(id, {
          id,
          name,
          language,
          order: maxOrder + 1,
        });
      }, 'local');

      setActiveFileId(id);
      return { id, name, language };
    },
    [ydoc, onToast]
  );

  const renameFile = useCallback(
    (fileId, rawNewName) => {
      const newName = rawNewName.trim();
      if (!newName) return false;

      const existing = extractOrderedFiles(ydoc);
      if (
        existing.some(
          (f) => f.id !== fileId && f.name.toLowerCase() === newName.toLowerCase()
        )
      ) {
        onToast?.(`Another file named "${newName}" already exists.`, 'error');
        return false;
      }

      const metaMap = ydoc.getMap('filesMeta');
      const current = metaMap.get(fileId);
      if (!current) return false;

      metaMap.set(fileId, {
        ...current,
        name: newName,
        language: inferLanguageFromName(newName),
      });
      return true;
    },
    [ydoc, onToast]
  );

  const deleteFile = useCallback(
    (fileId) => {
      const existing = extractOrderedFiles(ydoc);
      if (existing.length <= 1) {
        onToast?.('Workspace must keep at least one file.', 'error');
        return false;
      }

      const metaMap = ydoc.getMap('filesMeta');
      metaMap.delete(fileId);
      if (activeFileId === fileId) {
        const next = existing.find((f) => f.id !== fileId);
        if (next) setActiveFileId(next.id);
      }
      return true;
    },
    [ydoc, activeFileId, onToast]
  );

  const updateFileLanguage = useCallback(
    (fileId, language) => {
      const metaMap = ydoc.getMap('filesMeta');
      const current = metaMap.get(fileId);
      if (!current) return;
      metaMap.set(fileId, {
        ...current,
        language,
      });
    },
    [ydoc]
  );

  const switchFileLanguage = useCallback(
    ({ fileId, targetLanguage, nextContent, nextName }) => {
      const metaMap = ydoc.getMap('filesMeta');
      const current = metaMap.get(fileId);
      if (!current) return false;

      const ytext = ydoc.getText(`file:${fileId}`);
      ydoc.transact(() => {
        metaMap.set(fileId, {
          ...current,
          name: nextName || current.name,
          language: targetLanguage,
        });

        if (typeof nextContent === 'string') {
          const currentText = ytext.toString();
          if (currentText !== nextContent) {
            ytext.delete(0, currentText.length);
            if (nextContent.length > 0) {
              ytext.insert(0, nextContent);
            }
          }
        }
      }, 'local');

      return true;
    },
    [ydoc]
  );

  const sendMessage = useCallback(
    (message) =>
      new Promise((resolve, reject) => {
        if (!socketRef.current?.connected) {
          reject(new Error('Not connected to room chat.'));
          return;
        }
        socketRef.current.emit('chat-message', { roomId, message }, (res) => {
          if (res?.ok) resolve(res.message);
          else reject(new Error(res?.error || 'Failed to send message.'));
        });
      }),
    [roomId]
  );

  const saveWorkspace = useCallback(async () => {
    if (!roomId) return;
    setSaving(true);
    try {
      if (socketRef.current?.connected) {
        await new Promise((resolve, reject) => {
          socketRef.current.emit(
            'save-workspace',
            { roomId, activeFile: activeFileId },
            (res) => {
              if (res?.ok) resolve(res);
              else reject(new Error(res?.error || 'Save failed'));
            }
          );
        });
      } else {
        const currentFiles = extractOrderedFiles(ydoc).map((f) => ({
          id: f.id,
          name: f.name,
          language: f.language,
          content: ydoc.getText(`file:${f.id}`).toString(),
        }));
        const snapshot = uint8ToBase64(Y.encodeStateAsUpdate(ydoc));
        const { data } = await api.put(`/rooms/${roomId}/workspace`, {
          files: currentFiles,
          activeFile: activeFileId,
          snapshot,
        });
        setLastSavedAt(data.data.workspace.updatedAt);
        onToast?.('Workspace saved', 'success');
      }
    } catch (err) {
      onToast?.(err.message || 'Failed to save workspace.', 'error');
    } finally {
      setSaving(false);
    }
  }, [roomId, activeFileId, ydoc, onToast]);

  return {
    ydoc,
    awareness,
    synced,
    connectionStatus,
    files,
    activeFileId,
    setActiveFileId,
    participants,
    messages,
    lastSavedAt,
    saving,
    getFileText,
    notifyActiveFile,
    createFile,
    renameFile,
    deleteFile,
    updateFileLanguage,
    switchFileLanguage,
    sendMessage,
    saveWorkspace,
  };
};

