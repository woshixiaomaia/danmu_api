import dotenv from 'dotenv';
dotenv.config();
import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { compressResponseForEdgeOne } from '../utils/http-util.js';
function createLargeDanmakuResponse() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let randomState = 0x12345678;
  const payload = { count: 39633, comments: Array.from({ length: 39633 }, (_, i) => {
    let variedText = '';
    for (let j = 0; j < 120; j += 1) {
      randomState = (1664525 * randomState + 1013904223) >>> 0;
      variedText += alphabet[(randomState >>> 16) % alphabet.length];
    }
    return { p: `${i},1,16777215,[dandan]`, m: `测试弹幕内容 ${variedText}`, cid: i + 1 };
  }) };
  const rawJson = JSON.stringify(payload);
  assert.ok(Buffer.byteLength(rawJson) > 6 * 1024 * 1024);
  return { payload, request: new Request('https://example.com/api/v2/comment/1', {
    headers: { 'accept-encoding': 'gzip, deflate, br' },
  }), response: new Response(rawJson, { headers: { 'content-type': 'application/json' } }) };
}
async function assertCompressedPayload({ payload, request, response }) {
  const compressed = await compressResponseForEdgeOne(response, request, 'edgeone');
  assert.equal(compressed.headers.get('content-encoding'), 'gzip');
  assert.equal(compressed.headers.has('content-length'), false);
  const bytes = Buffer.from(await compressed.arrayBuffer());
  assert.ok(bytes.length < 6 * 1024 * 1024);
  const decoded = JSON.parse(gunzipSync(bytes).toString('utf8'));
  assert.equal(decoded.comments.length, 39633);
  assert.deepEqual(decoded, payload);
}
test('Node 20 CompressionStream gzip preserves all 39,633 comments', async () => {
  assert.equal(typeof CompressionStream, 'function');
  await assertCompressedPayload(createLargeDanmakuResponse());
});
test('Node 20 zlib fallback preserves all 39,633 comments', async () => {
  const original = globalThis.CompressionStream;
  try { globalThis.CompressionStream = undefined; await assertCompressedPayload(createLargeDanmakuResponse()); }
  finally { globalThis.CompressionStream = original; }
});
