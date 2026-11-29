import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import * as Y from 'yjs';
import { io as ioClient } from 'socket.io-client';
import { setupTestEnvironment } from './helpers/testEnv.js';

const connectUserSocket = (baseUrl, token) =>
  new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });

describe('Real-Time Collaboration, Chat, Persistence & Execution', () => {
  let ctx;
  let userAToken;
  let userBToken;
  let room;

  before(async () => {
    ctx = await setupTestEnvironment();

    const resA = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Collab A', email: 'a@example.com', password: 'password123' });
    userAToken = resA.body.data.token;

    const resB = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Collab B', email: 'b@example.com', password: 'password123' });
    userBToken = resB.body.data.token;

    const roomRes = await request(ctx.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Yjs Sync Room', language: 'javascript', visibility: 'public' });
    room = roomRes.body.data.room;

    await request(ctx.app)
      .post(`/api/rooms/${room.roomCode}/join`)
      .set('Authorization', `Bearer ${userBToken}`);
  });

  after(async () => {
    await ctx.cleanup();
  });

  it('synchronizes Yjs edits, chat messages, and persists workspace snapshots', async () => {
    const socketA = await connectUserSocket(ctx.baseUrl, userAToken);
    const socketB = await connectUserSocket(ctx.baseUrl, userBToken);

    try {
      const docA = new Y.Doc();
      const docB = new Y.Doc();

      const syncA = new Promise((resolve) => {
        socketA.once('yjs-sync', ({ state }) => {
          Y.applyUpdate(docA, new Uint8Array(Buffer.from(state, 'base64')), 'remote');
          resolve();
        });
      });

      const syncB = new Promise((resolve) => {
        socketB.once('yjs-sync', ({ state }) => {
          Y.applyUpdate(docB, new Uint8Array(Buffer.from(state, 'base64')), 'remote');
          resolve();
        });
      });

      const twoParticipantsReady = new Promise((resolve) => {
        socketA.on('participants-updated', ({ participants }) => {
          if (participants.length === 2) resolve(participants);
        });
      });

      const joinA = new Promise((resolve) => socketA.emit('join-room', { roomId: room._id }, resolve));
      const joinB = new Promise((resolve) => socketB.emit('join-room', { roomId: room._id }, resolve));

      const [ackA, ackB, , , finalParticipants] = await Promise.all([
        joinA,
        joinB,
        syncA,
        syncB,
        twoParticipantsReady,
      ]);
      assert.equal(ackA.ok, true);
      assert.equal(ackB.ok, true);
      assert.equal(finalParticipants.length, 2);

      // Wire live yjs-update propagation
      const bReceivedUpdate = new Promise((resolve) => {
        socketB.on('yjs-update', ({ update }) => {
          Y.applyUpdate(docB, new Uint8Array(Buffer.from(update, 'base64')), 'remote');
          resolve();
        });
      });

      const fileId = Array.from(docA.getMap('filesMeta').keys())[0];
      assert.ok(fileId);

      docA.on('update', (update, origin) => {
        if (origin !== 'remote') {
          socketA.emit('yjs-update', {
            roomId: room._id,
            update: Buffer.from(update).toString('base64'),
          });
        }
      });

      docA.getText(`file:${fileId}`).insert(0, '// Synced via Yjs\n');
      await bReceivedUpdate;

      assert.equal(
        docB.getText(`file:${fileId}`).toString(),
        docA.getText(`file:${fileId}`).toString()
      );
      assert.ok(docB.getText(`file:${fileId}`).toString().startsWith('// Synced via Yjs\n'));

      // Real-time room chat + persistence
      const chatReceived = new Promise((resolve) => {
        socketB.once('chat-message', (msg) => resolve(msg));
      });

      const chatAck = await new Promise((resolve) => {
        socketA.emit('chat-message', { roomId: room._id, message: 'Hello from Collab A!' }, resolve);
      });
      assert.equal(chatAck.ok, true);

      const deliveredMsg = await chatReceived;
      assert.equal(deliveredMsg.message, 'Hello from Collab A!');
      assert.equal(deliveredMsg.sender.name, 'Collab A');
      assert.equal(deliveredMsg.senderName, 'Collab A');
      assert.ok(deliveredMsg.senderId);

      const historyRes = await request(ctx.app)
        .get(`/api/rooms/${room._id}/messages`)
        .set('Authorization', `Bearer ${userBToken}`);
      assert.equal(historyRes.status, 200);
      assert.equal(historyRes.body.data.messages.length, 1);

      // Persist workspace snapshot via socket
      const saveAck = await new Promise((resolve) => {
        socketA.emit('save-workspace', { roomId: room._id, activeFile: fileId }, resolve);
      });
      assert.equal(saveAck.ok, true);

      const wsRes = await request(ctx.app)
        .get(`/api/rooms/${room._id}/workspace`)
        .set('Authorization', `Bearer ${userBToken}`);
      assert.equal(wsRes.status, 200);
      assert.ok(wsRes.body.data.workspace.files[0].content.startsWith('// Synced via Yjs\n'));
      assert.ok(wsRes.body.data.workspace.snapshot);

      // Persist via REST PUT /workspace
      const putRes = await request(ctx.app)
        .put(`/api/rooms/${room._id}/workspace`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          activeFile: fileId,
          files: [
            {
              id: fileId,
              name: 'index.js',
              language: 'javascript',
              content: 'console.log("persisted via REST");',
            },
          ],
        });
      assert.equal(putRes.status, 200);
      assert.equal(putRes.body.data.workspace.files[0].content, 'console.log("persisted via REST");');
    } finally {
      socketA.close();
      socketB.close();
    }
  });

  it('tracks multi-user presence by userId -> socketIds and separates chat sender identities', async () => {
    const pavanReg = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'ISUKAPUDI PAVAN KISHORE', email: 'pavan-presence@example.com', password: 'password123' });
    const pavanToken = pavanReg.body.data.token;
    const pavanId = pavanReg.body.data.user._id;

    const maniReg = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Manikanta', email: 'manikanta-presence@example.com', password: 'password123' });
    const maniToken = maniReg.body.data.token;
    const maniId = maniReg.body.data.user._id;

    const contestRes = await request(ctx.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${pavanToken}`)
      .send({ title: 'WEEKLY CONTEST', language: 'cpp', visibility: 'private' });
    const contestRoom = contestRes.body.data.room;

    await request(ctx.app)
      .post(`/api/rooms/${contestRoom.roomCode}/join`)
      .set('Authorization', `Bearer ${maniToken}`);

    const pavanSock1 = await connectUserSocket(ctx.baseUrl, pavanToken);
    const pavanSock2 = await connectUserSocket(ctx.baseUrl, pavanToken);
    const maniSock = await connectUserSocket(ctx.baseUrl, maniToken);

    try {
      const ackP1 = await new Promise((r) => pavanSock1.emit('join-room', { roomId: contestRoom._id }, r));
      const ackP2 = await new Promise((r) => pavanSock2.emit('join-room', { roomId: contestRoom._id }, r));
      assert.equal(ackP1.participants.length, 1);
      // Same user with two tabs still counts as 1 participant
      assert.equal(ackP2.participants.length, 1);

      const ackM = await new Promise((r) => maniSock.emit('join-room', { roomId: contestRoom._id }, r));
      assert.equal(ackM.participants.length, 2);
      const names = ackM.participants.map((p) => p.name).sort();
      assert.deepEqual(names, ['ISUKAPUDI PAVAN KISHORE', 'Manikanta']);

      // Manikanta sends a message -> senderId/senderName reflect Manikanta, not Pavan
      const receivedByPavan = new Promise((resolve) => {
        pavanSock1.once('chat-message', resolve);
      });
      await new Promise((r) =>
        maniSock.emit('chat-message', { roomId: contestRoom._id, message: 'Hi Pavan!' }, r)
      );
      const msg = await receivedByPavan;
      assert.equal(msg.senderId, maniId);
      assert.equal(msg.senderName, 'Manikanta');
      assert.notEqual(msg.senderId, pavanId);

      // Closing one of Pavan's two tabs keeps Pavan AND Manikanta online (2 online)
      const waitAfterPavanTabClose = new Promise((resolve) => setTimeout(resolve, 150));
      pavanSock2.close();
      await waitAfterPavanTabClose;

      // Closing Manikanta's window removes only Manikanta (1 online)
      const oneRemaining = new Promise((resolve) => {
        pavanSock1.on('participants-updated', ({ participants }) => {
          if (participants.length === 1) resolve(participants);
        });
      });
      maniSock.close();
      const remaining = await oneRemaining;
      assert.equal(remaining.length, 1);
      assert.equal(remaining[0].userId, pavanId);
      assert.equal(remaining[0].name, 'ISUKAPUDI PAVAN KISHORE');
    } finally {
      pavanSock1.close();
      pavanSock2.close();
      maniSock.close();
    }
  });

  it('returns explicit 503 configuration error when Judge0 credentials are unavailable', async () => {
    const prevUrl = process.env.JUDGE0_API_URL;
    const prevKey = process.env.JUDGE0_API_KEY;
    process.env.JUDGE0_API_URL = 'https://judge0-ce.p.rapidapi.com';
    process.env.JUDGE0_API_KEY = '';

    try {
      const execRes = await request(ctx.app)
        .post('/api/execute')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          language: 'javascript',
          code: 'console.log("hi");',
          roomId: room._id,
        });

      assert.equal(execRes.status, 503);
      assert.equal(execRes.body.success, false);
      assert.equal(execRes.body.error.code, 'EXECUTION_NOT_CONFIGURED');
    } finally {
      if (prevUrl === undefined) delete process.env.JUDGE0_API_URL;
      else process.env.JUDGE0_API_URL = prevUrl;
      if (prevKey === undefined) delete process.env.JUDGE0_API_KEY;
      else process.env.JUDGE0_API_KEY = prevKey;
    }
  });
});

