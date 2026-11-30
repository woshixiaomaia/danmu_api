import dotenv from 'dotenv';
dotenv.config();

import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { compressResponseForEdgeOne } from '../utils/http-util.js';

function createLargeDanmakuResponse() {
  // Deterministic, varied text prevents an unrealistically repetitive fixture
  // from making gzip look far more effective than it is on real danmaku.
  // Keep this fixture stable so CI results are reproducible across runtimes.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let randomState = 0x12345678;
  const payload = {
    count: 39633,
    comments: Array.from({ length: 39633 }, (_, i) => {
      let variedText = '';
      for (let j = 0; j < 120; j += 1) {
        randomState = (1664525 * randomState + 1013904223) >>> 0;
        variedText += alphabet[(randomState >>> 16) % alphabet.length];
      }
      return {
        p: `${i},1,16777215,[dandan]`,
        m: `测试弹幕内容 ${variedText}`,
        cid: i + 1,
      };
    }),
  };
  const rawJson = JSON.stringify(payload);
  assert.ok(Buffer.byteLength(rawJson) > 6 * 1024 * 1024,
    '回归样本必须超过 EdgeOne 6 MB 响应限制');
  const request = new Request('https://example.com/api/v2/comment/1', {
    headers: { 'accept-encoding': 'gzip, deflate, br' },
  });
  const response = new Response(rawJson, {
    headers: { 'content-type': 'application/json' },
  });
  return { payload, request, response };
}

async function assertCompressedPayload({ payload, request, response }) {
  const compressed = await compressResponseForEdgeOne(response, request, 'edgeone');
  assert.strictEqual(compressed.headers.get('content-encoding'), 'gzip');
  assert.strictEqual(compressed.headers.has('content-length'), false);
  const bytes = Buffer.from(await compressed.arrayBuffer());
  assert.ok(bytes.length < 6 * 1024 * 1024,
    'gzip 响应必须低于 EdgeOne 6 MB 响应限制');
  const decoded = JSON.parse(gunzipSync(bytes).toString('utf8'));
  assert.strictEqual(decoded.count, 39633);
  assert.strictEqual(decoded.comments.length, 39633);
  assert.deepStrictEqual(decoded.comments[39379], payload.comments[39379]);
  assert.deepStrictEqual(decoded.comments[39632], payload.comments[39632]);
  assert.deepStrictEqual(decoded, payload, '解压后所有弹幕必须逐条完整保留');
}

test('Node 20 CompressionStream gzip preserves all 39,633 comments', async () => {
  assert.equal(typeof CompressionStream, 'function',
    '目标 EdgeOne Node 20 runtime 必须提供 CompressionStream');
  await assertCompressedPayload(createLargeDanmakuResponse());
});

test('Node 20 zlib fallback preserves all 39,633 comments', async () => {
  const original = globalThis.CompressionStream;
  try {
    globalThis.CompressionStream = undefined;
    await assertCompressedPayload(createLargeDanmakuResponse());
  } finally {
    globalThis.CompressionStream = original;
  }
});
