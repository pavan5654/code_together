import { io } from 'socket.io-client';
import { getAuthToken } from './api';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const createSocketConnection = ({ token, userId } = {}) => {
  const activeToken = token || getAuthToken();

  return io(SOCKET_URL, {
    auth: {
      token: activeToken,
      ...(userId ? { userId } : {}),
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
};
