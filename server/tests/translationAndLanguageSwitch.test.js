import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import * as Y from 'yjs';
import { io as ioClient } from 'socket.io-client';
import { setupTestEnvironment } from './helpers/testEnv.js';
import { stripMarkdownFences } from '../src/services/translationService.js';
import {
  __setGeminiClientFactoryForTest,
  getGeminiConfig,
} from '../src/ai/gemini.js';

const connectUserSocket = (baseUrl, token, userId) =>
  new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      auth: { token, userId },
      transports: ['websocket'],
      reconnection: false,
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });

const PYTHON_SAMPLE = `n = int(input())\nprint(n * 2)`;
const CPP_CONVERTED = `#include <iostream>\n\nint main() {\n    int n;\n    std::cin >> n;\n    std::cout << n * 2 << std::endl;\n    return 0;\n}`;

describe('Gemini Code Conversion & Language Switching Sync', () => {
  let ctx;
  let ownerToken;
  let ownerId;
  let memberToken;
  let memberId;
  let outsiderToken;
  let room;
  let lastPromptSeen = '';

  const savedEnv = {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  };

  before(async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;

    ctx = await setupTestEnvironment();

    const r1 = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Lang Owner', email: 'lang-owner@example.com', password: 'password123' });
    ownerToken = r1.body.data.token;
    ownerId = r1.body.data.user._id;

    const r2 = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Lang Collaborator', email: 'lang-collab@example.com', password: 'password123' });
    memberToken = r2.body.data.token;
    memberId = r2.body.data.user._id;

    const r3 = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Lang Outsider', email: 'lang-out@example.com', password: 'password123' });
    outsiderToken = r3.body.data.token;

    const roomRes = await request(ctx.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Polyglot Room', language: 'python', visibility: 'private' });
    assert.equal(roomRes.status, 201);
    room = roomRes.body.data.room;

    await request(ctx.app)
      .post(`/api/rooms/${room.roomCode}/join`)
      .set('Authorization', `Bearer ${memberToken}`);
  });

  after(async () => {
    __setGeminiClientFactoryForTest(null);
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await ctx.cleanup();
  });

  it('strips markdown code fences cleanly', () => {
    const raw = '```cpp\n#include <iostream>\n```';
    assert.equal(stripMarkdownFences(raw), '#include <iostream>');
  });

  it('sanitizes surrounding quotes and whitespace from GEMINI_API_KEY and defaults model', () => {
    process.env.GEMINI_API_KEY = '  "AIzaTestKey123456"  ';
    delete process.env.GEMINI_MODEL;
    const cfg = getGeminiConfig();
    assert.equal(cfg.apiKey, 'AIzaTestKey123456');
    assert.equal(cfg.model, 'gemini-3.1-flash-lite');
    delete process.env.GEMINI_API_KEY;
  });

  it('supports creating a room in C language', async () => {
    const res = await request(ctx.app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'C Systems Room', language: 'c', visibility: 'private' });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.room.language, 'c');

    const wsRes = await request(ctx.app)
      .get(`/api/rooms/${res.body.data.room._id}/workspace`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(wsRes.status, 200);
    assert.equal(wsRes.body.data.workspace.files[0].name, 'main.c');
    assert.equal(wsRes.body.data.workspace.files[0].language, 'c');
  });

  it('reports unconfigured status and returns 503 when GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;

    const statusRes = await request(ctx.app)
      .get('/api/ai/status')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.configured, false);
    assert.equal(statusRes.body.data.provider, null);

    const convertRes = await request(ctx.app)
      .post('/api/ai/convert')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        sourceLanguage: 'python',
        targetLanguage: 'cpp',
        code: PYTHON_SAMPLE,
        roomId: room._id,
      });
    assert.equal(convertRes.status, 503);
    assert.equal(convertRes.body.error.code, 'TRANSLATION_NOT_CONFIGURED');
    assert.equal(convertRes.body.error.message, 'GEMINI_API_KEY is not set');
  });

  it('blocks unauthorized users from converting room code', async () => {
    const unauth = await request(ctx.app)
      .post('/api/ai/convert')
      .send({ sourceLanguage: 'python', targetLanguage: 'cpp', code: PYTHON_SAMPLE });
    assert.equal(unauth.status, 401);

    const forbidden = await request(ctx.app)
      .post('/api/ai/convert')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({
        sourceLanguage: 'python',
        targetLanguage: 'cpp',
        code: PYTHON_SAMPLE,
        roomId: room._id,
      });
    assert.equal(forbidden.status, 403);
  });

  it('returns friendly errors for invalid key, rate limit (429), and empty response', async () => {
    process.env.GEMINI_API_KEY = 'AIzaTestInvalid';

    __setGeminiClientFactoryForTest(() => ({
      models: {
        generateContent: async () => {
          const err = new Error('API key not valid. Please pass a valid API key.');
          err.status = 400;
          throw err;
        },
      },
    }));

    const badKeyRes = await request(ctx.app)
      .post('/api/ai/convert')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sourceLanguage: 'python', targetLanguage: 'cpp', code: PYTHON_SAMPLE });
    assert.equal(badKeyRes.status, 502);
    assert.equal(badKeyRes.body.error.code, 'GEMINI_INVALID_KEY');
    assert.match(badKeyRes.body.error.message, /invalid or unauthorized/i);

    __setGeminiClientFactoryForTest(() => ({
      models: {
        generateContent: async () => {
          const err = new Error('Quota exceeded');
          err.status = 429;
          throw err;
        },
      },
    }));

    const rateRes = await request(ctx.app)
      .post('/api/ai/convert')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sourceLanguage: 'python', targetLanguage: 'cpp', code: PYTHON_SAMPLE });
    assert.equal(rateRes.status, 429);
    assert.equal(rateRes.body.error.code, 'GEMINI_RATE_LIMIT');

    __setGeminiClientFactoryForTest(() => ({
      models: {
        generateContent: async () => ({ text: '   ' }),
      },
    }));

    const emptyRes = await request(ctx.app)
      .post('/api/ai/convert')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sourceLanguage: 'python', targetLanguage: 'cpp', code: PYTHON_SAMPLE });
    assert.equal(emptyRes.status, 502);
    assert.equal(emptyRes.body.error.code, 'TRANSLATION_EMPTY');

    __setGeminiClientFactoryForTest(() => ({
      models: {
        generateContent: async () => {
          const err = new Error('models/gemini-2.5-flash is not found');
          err.status = 404;
          throw err;
        },
      },
    }));

    const notFoundRes = await request(ctx.app)
      .post('/api/ai/convert')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sourceLanguage: 'python', targetLanguage: 'cpp', code: PYTHON_SAMPLE });
    assert.equal(notFoundRes.status, 502);
    assert.equal(notFoundRes.body.error.code, 'GEMINI_MODEL_NOT_FOUND');

    __setGeminiClientFactoryForTest(() => ({
      models: {
        generateContent: async () => {
          const err = new Error('The model is overloaded. Please try again later.');
          err.status = 503;
          throw err;
        },
      },
    }));

    const unavailableRes = await request(ctx.app)
      .post('/api/ai/convert')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sourceLanguage: 'python', targetLanguage: 'cpp', code: PYTHON_SAMPLE });
    assert.equal(unavailableRes.status, 503);
    assert.equal(unavailableRes.body.error.code, 'GEMINI_UNAVAILABLE');
  });

  it('converts Python to C++ via Gemini and syncs converted code to all room collaborators', async () => {
    process.env.GEMINI_API_KEY = 'AIzaTestValidMock';
    process.env.GEMINI_MODEL = 'gemini-3.1-flash-lite';

    __setGeminiClientFactoryForTest((apiKey) => {
      assert.equal(apiKey, 'AIzaTestValidMock');
      return {
        models: {
          generateContent: async ({ model, contents }) => {
            assert.equal(model, 'gemini-3.1-flash-lite');
            lastPromptSeen = contents;
            return { text: `\`\`\`cpp\n${CPP_CONVERTED}\n\`\`\`` };
          },
        },
      };
    });

    const statusRes = await request(ctx.app)
      .get('/api/ai/status')
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.configured, true);
    assert.equal(statusRes.body.data.provider, 'gemini');

    const socketA = await connectUserSocket(ctx.baseUrl, ownerToken, ownerId);
    const socketB = await connectUserSocket(ctx.baseUrl, memberToken, memberId);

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

      await Promise.all([
        new Promise((resolve) => socketA.emit('join-room', { roomId: room._id }, resolve)),
        new Promise((resolve) => socketB.emit('join-room', { roomId: room._id }, resolve)),
        syncA,
        syncB,
      ]);

      socketB.on('yjs-update', ({ update }) => {
        Y.applyUpdate(docB, new Uint8Array(Buffer.from(update, 'base64')), 'remote');
      });

      docA.on('update', (update, origin) => {
        if (origin !== 'remote') {
          socketA.emit('yjs-update', {
            roomId: room._id,
            update: Buffer.from(update).toString('base64'),
          });
        }
      });

      const convertRes = await request(ctx.app)
        .post('/api/ai/convert')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          sourceLanguage: 'python',
          targetLanguage: 'cpp',
          code: PYTHON_SAMPLE,
          roomId: room._id,
        });

      assert.equal(convertRes.status, 200);
      assert.equal(convertRes.body.data.provider, 'gemini');
      assert.equal(convertRes.body.data.translatedCode, CPP_CONVERTED);
      assert.ok(
        lastPromptSeen.startsWith(
          'Convert this Python code to C++. Keep the same logic and input/output behavior. Return only the code, no markdown fences, no explanation.'
        )
      );

      const fileId = Array.from(docA.getMap('filesMeta').keys())[0];
      const syncedToCollaborator = new Promise((resolve) => {
        const check = () => {
          const meta = docB.getMap('filesMeta').get(fileId);
          const txt = docB.getText(`file:${fileId}`).toString();
          if (meta?.language === 'cpp' && meta?.name === 'main.cpp' && txt === CPP_CONVERTED) {
            docB.off('afterTransaction', check);
            resolve();
          }
        };
        docB.on('afterTransaction', check);
      });

      docA.transact(() => {
        const currentMeta = docA.getMap('filesMeta').get(fileId);
        docA.getMap('filesMeta').set(fileId, {
          ...currentMeta,
          name: 'main.cpp',
          language: 'cpp',
        });
        const ytext = docA.getText(`file:${fileId}`);
        ytext.delete(0, ytext.length);
        ytext.insert(0, convertRes.body.data.translatedCode);
      }, 'local');

      await syncedToCollaborator;
      assert.equal(docB.getMap('filesMeta').get(fileId).language, 'cpp');
      assert.equal(docB.getMap('filesMeta').get(fileId).name, 'main.cpp');
      assert.equal(docB.getText(`file:${fileId}`).toString(), CPP_CONVERTED);

      const saveAck = await new Promise((resolve) => {
        socketA.emit('save-workspace', { roomId: room._id, activeFile: fileId }, resolve);
      });
      assert.equal(saveAck.ok, true);

      const wsRes = await request(ctx.app)
        .get(`/api/rooms/${room._id}/workspace`)
        .set('Authorization', `Bearer ${memberToken}`);
      assert.equal(wsRes.status, 200);
      assert.equal(wsRes.body.data.workspace.files[0].name, 'main.cpp');
      assert.equal(wsRes.body.data.workspace.files[0].language, 'cpp');
      assert.equal(wsRes.body.data.workspace.files[0].content, CPP_CONVERTED);
    } finally {
      socketA.close();
      socketB.close();
    }
  });
});
