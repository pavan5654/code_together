import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { setupTestEnvironment } from './helpers/testEnv.js';

describe('Room & Socket Authorization', () => {
  let ctx;
  let ownerToken;
  let outsiderToken;
  let outsiderUser;
  let privateRoom;

  before(async () => {
    ctx = await setupTestEnvironment();

    const ownerRes = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Owner User', email: 'owner@example.com', password: 'password123' });
    ownerToken = ownerRes.body.data.token;

    const outRes = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Outsider User', email: 'outsider@example.com', password: 'password123' });
    outsiderToken = outRes.body.data.token;
    outsiderUser = outRes.body.data.user;

    const roomRes = await request(ctx.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Locked Vault', language: 'typescript', visibility: 'private' });
    privateRoom = roomRes.body.data.room;
  });

  after(async () => {
    await ctx.cleanup();
  });

  it('blocks non-members from reading private room details, workspace, or messages', async () => {
    const r1 = await request(ctx.app)
      .get(`/api/rooms/${privateRoom._id}`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(r1.status, 403);

    const r2 = await request(ctx.app)
      .get(`/api/rooms/${privateRoom._id}/workspace`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(r2.status, 403);

    const r3 = await request(ctx.app)
      .put(`/api/rooms/${privateRoom._id}/workspace`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({
        files: [{ id: 'f1', name: 'hack.js', language: 'javascript', content: 'evil' }],
      });
    assert.equal(r3.status, 403);

    const r4 = await request(ctx.app)
      .get(`/api/rooms/${privateRoom._id}/messages`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(r4.status, 403);

    const r5 = await request(ctx.app)
      .post(`/api/rooms/${privateRoom._id}/join`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(r5.status, 403);
  });

  it('blocks non-owners from updating, deleting, or removing members', async () => {
    await request(ctx.app)
      .post(`/api/rooms/${privateRoom.roomCode}/join`)
      .set('Authorization', `Bearer ${outsiderToken}`);

    const patchRes = await request(ctx.app)
      .patch(`/api/rooms/${privateRoom._id}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ title: 'Hijacked' });
    assert.equal(patchRes.status, 403);

    const delRes = await request(ctx.app)
      .delete(`/api/rooms/${privateRoom._id}`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    assert.equal(delRes.status, 403);

    // Owner removes outsider
    const kickRes = await request(ctx.app)
      .delete(`/api/rooms/${privateRoom._id}/members/${outsiderUser._id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(kickRes.status, 200);
    assert.equal(kickRes.body.data.room.members.length, 1);
  });

  it('rejects unauthenticated sockets and unauthorized room joins over Socket.IO', async () => {
    // Missing JWT
    await assert.rejects(
      () =>
        new Promise((resolve, reject) => {
          const s = ioClient(ctx.baseUrl, { transports: ['websocket'], reconnection: false });
          s.on('connect', () => {
            s.close();
            resolve('connected');
          });
          s.on('connect_error', (err) => {
            s.close();
            reject(err);
          });
        })
    );

    // Authenticated user who is NOT a member of privateRoom
    const socket = ioClient(ctx.baseUrl, {
      auth: { token: outsiderToken },
      transports: ['websocket'],
      reconnection: false,
    });

    await new Promise((resolve) => socket.on('connect', resolve));

    const joinReply = await new Promise((resolve) => {
      socket.emit('join-room', { roomId: privateRoom._id }, resolve);
    });

    assert.equal(joinReply.ok, false);
    assert.equal(joinReply.code, 'FORBIDDEN');
    socket.close();
  });
});

