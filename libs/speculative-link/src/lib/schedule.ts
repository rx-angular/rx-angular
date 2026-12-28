/**
 * Runs `cb` when the browser is idle, or in the next macrotask where
 * `requestIdleCallback` is missing. Returns a function that cancels it.
 */
export function schedule(cb: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(cb);
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(cb);
  return () => clearTimeout(id);
}
