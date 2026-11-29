import { env } from './config/env.js';
import http from 'http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { registerSocketHandlers } from './sockets/socketHandler.js';

const startServer = async () => {
  try {
    await connectDB(env.mongoUri);
    console.log('Connected to MongoDB');

    const app = createApp();
    const httpServer = http.createServer(app);

    const io = new Server(httpServer, {
      cors: {
        origin: env.clientUrls,
        methods: ['GET', 'POST'],
        credentials: true,
      },
      maxHttpBufferSize: 5e6,
    });

    registerSocketHandlers(io);

    httpServer.listen(env.port, () => {
      console.log(`CodeTogether server listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start CodeTogether server:', err.message);
    process.exit(1);
  }
};

startServer();
