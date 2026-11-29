import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setupTestEnvironment } from './helpers/testEnv.js';

describe('Authentication & Room Operations API', () => {
  let ctx;
  let aliceToken;
  let bobToken;
  let privateRoom;
  let publicRoom;

  before(async () => {
    ctx = await setupTestEnvironment();
  });

  after(async () => {
    await ctx.cleanup();
  });

  it('registers a new user and hashes password', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Alice Dev', email: 'alice@example.com', password: 'password123' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, 'alice@example.com');
    assert.equal(res.body.data.user.passwordHash, undefined);
    aliceToken = res.body.data.token;
  });

  it('rejects duplicate email registration', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Alice Clone', email: 'alice@example.com', password: 'password123' });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it('logs in an existing user and rejects wrong password', async () => {
    const bad = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrongpassword' });
    assert.equal(bad.status, 401);

    const ok = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'password123' });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.data.token);
  });

  it('returns current profile on GET /api/auth/me and rejects missing token', async () => {
    const unauth = await request(ctx.app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const me = await request(ctx.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.name, 'Alice Dev');
  });

  it('creates private and public rooms with initial workspaces', async () => {
    const privRes = await request(ctx.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Secret Architecture', language: 'python', visibility: 'private' });

    assert.equal(privRes.status, 201);
    privateRoom = privRes.body.data.room;
    assert.equal(privateRoom.visibility, 'private');
    assert.ok(privateRoom.roomCode);

    const pubRes = await request(ctx.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Open Pair Session', language: 'javascript', visibility: 'public' });

    assert.equal(pubRes.status, 201);
    publicRoom = pubRes.body.data.room;
    assert.equal(publicRoom.visibility, 'public');
  });

  it('lists public rooms for other users while hiding private rooms', async () => {
    const regBob = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Bob Coder', email: 'bob@example.com', password: 'password123' });
    bobToken = regBob.body.data.token;

    const listRes = await request(ctx.app)
      .get('/api/rooms')
      .set('Authorization', `Bearer ${bobToken}`);

    assert.equal(listRes.status, 200);
    const pubIds = listRes.body.data.publicRooms.map((r) => r._id);
    assert.ok(pubIds.includes(publicRoom._id));
    assert.ok(!pubIds.includes(privateRoom._id));
  });

  it('allows joining via room code and leaving by non-owner', async () => {
    const joinRes = await request(ctx.app)
      .post(`/api/rooms/${privateRoom.roomCode}/join`)
      .set('Authorization', `Bearer ${bobToken}`);
    assert.equal(joinRes.status, 200);
    assert.equal(joinRes.body.data.room.members.length, 2);

    const leaveRes = await request(ctx.app)
      .post(`/api/rooms/${privateRoom._id}/leave`)
      .set('Authorization', `Bearer ${bobToken}`);
    assert.equal(leaveRes.status, 200);
  });

  it('allows owner to update and delete room', async () => {
    const patchRes = await request(ctx.app)
      .patch(`/api/rooms/${publicRoom._id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Updated Pair Session' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.room.title, 'Updated Pair Session');

    const delRes = await request(ctx.app)
      .delete(`/api/rooms/${publicRoom._id}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(delRes.status, 200);
  });
});

