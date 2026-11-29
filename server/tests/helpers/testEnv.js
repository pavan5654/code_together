import http from 'http';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import dotenv from 'dotenv';

dotenv.config();
process.env.NODE_ENV = 'test';

import { createApp } from '../../src/app.js';
import { registerSocketHandlers } from '../../src/sockets/socketHandler.js';
import { clearAllSessions } from '../../src/services/collaborationService.js';

export const setupTestEnvironment = async () => {
  const baseUri = process.env.MONGODB_URI;
  if (!baseUri) {
    throw new Error('MONGODB_URI must be set in server/.env to run integration tests.');
  }

  const dbName = `codetogether_test_${crypto.randomBytes(4).toString('hex')}`;
  const url = new URL(baseUri);
  url.pathname = `/${dbName}`;

  await mongoose.connect(url.toString(), {
    serverSelectionTimeoutMS: 10000,
  });

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });
  registerSocketHandlers(io);

  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', resolve);
  });

  const address = httpServer.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const cleanup = async () => {
    clearAllSessions();
    io.disconnectSockets(true);
    httpServer.closeAllConnections?.();
    await new Promise((resolve) => io.close(() => resolve()));
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  };

  return { app, io, httpServer, baseUrl, cleanup };
};

