import test from 'node:test';
import assert from 'node:assert/strict';
import { withSourceSearchTimeout } from '../../utils/source-search-timeout.js';

test('source timeout rejects a stalled source without waiting for its underlying promise', async () => {
  let finished = false;
  const stalled = new Promise(resolve => {
    setTimeout(() => { finished = true; resolve('late result'); }, 100);
  });

  await assert.rejects(
    withSourceSearchTimeout(stalled, 10, 'slow-source'),
    error => error.code === 'SOURCE_SEARCH_TIMEOUT' && /slow-source/.test(error.message)
  );
  assert.equal(finished, false);
});

test('source timeout preserves results from a source that finishes in time', async () => {
  const result = await withSourceSearchTimeout(Promise.resolve(['candidate']), 100, 'fast-source');
  assert.deepEqual(result, ['candidate']);
});
