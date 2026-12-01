// Put a hard deadline around one source's complete search + candidate-processing pipeline.
// The original promise remains safely observed after timeout, but its isolated result containers
// are never merged because the timed wrapper has already rejected.
export function withSourceSearchTimeout(promise, timeoutMs, sourceKey = 'unknown') {
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      const error = new Error(`source search timed out after ${timeoutMs}ms (${sourceKey})`);
      error.code = 'SOURCE_SEARCH_TIMEOUT';
      reject(error);
    }, timeoutMs);
  });

  return Promise.race([Promise.resolve(promise), timeout]).finally(() => {
    clearTimeout(timeoutId);
  });
}
