/**
 * Keeps track of saves that are still running, so that:
 * - a page never loads a document before the last edit to it has been stored;
 * - logging out waits until everything is saved.
 */
const running = new Set<Promise<unknown>>();
const flushers = new Set<() => Promise<boolean>>();

export function trackSave<T>(save: Promise<T>): Promise<T> {
  running.add(save);
  const done = () => running.delete(save);
  save.then(done, done);
  return save;
}

/** Wait for running saves to finish, whether or not they succeed. */
export async function waitForSaves() {
  while (running.size > 0) await Promise.allSettled(running);
}

/** Register a function that saves unsaved edits now. Returns an unregister function. */
export function registerFlusher(flush: () => Promise<boolean>) {
  flushers.add(flush);
  return () => void flushers.delete(flush);
}

/** Save all unsaved edits. Resolves to false if something couldn't be saved. */
export async function flushAllSaves(): Promise<boolean> {
  const results = await Promise.all([...flushers].map((flush) => flush()));
  await waitForSaves();
  return results.every(Boolean);
}
