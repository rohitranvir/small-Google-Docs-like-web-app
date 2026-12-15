import { useCallback, useEffect, useRef, useState } from "react";
import { registerFlusher, trackSave } from "../api/pendingSaves";

export type SaveStatus = "saved" | "saving" | "error";

/**
 * Save changed fields about one second after the last change.
 *
 * Only one request runs at a time, so an older version can never overwrite a
 * newer one. Pending changes are also saved when leaving the page, switching
 * tabs or logging out.
 */
export function useAutosave<T extends object>(
  save: (changes: T) => Promise<unknown>,
  delay = 1000,
) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const pending = useRef<T | null>(null);
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<number>(undefined);
  const saveRef = useRef(save);
  saveRef.current = save;

  /** Save now. Resolves to false if it failed. */
  const flush = useCallback((): Promise<boolean> => {
    async function savePending() {
      try {
        while (pending.current) {
          const changes: T = pending.current;
          pending.current = null;
          setStatus("saving");
          try {
            await saveRef.current(changes);
          } catch {
            // Keep the changes for a retry, but let anything typed since then win.
            pending.current = Object.assign({}, changes, pending.current);
            setStatus("error");
            return false;
          }
        }
        setStatus("saved");
        return true;
      } finally {
        running.current = null;
      }
    }

    clearTimeout(timer.current);
    if (running.current) return running.current; // its loop picks up the newest changes
    if (!pending.current) return Promise.resolve(true);
    running.current = trackSave(savePending());
    return running.current;
  }, []);

  const schedule = useCallback(
    (changes: T) => {
      pending.current = Object.assign({}, pending.current, changes);
      setStatus("saving"); // from the user's point of view, saving starts now
      clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, delay);
    },
    [delay, flush],
  );

  useEffect(() => {
    const warnIfUnsaved = (event: BeforeUnloadEvent) => {
      if (pending.current || running.current) event.preventDefault();
    };
    // Phones often close a background tab without any further warning.
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    const unregister = registerFlusher(flush);
    window.addEventListener("beforeunload", warnIfUnsaved);
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      unregister();
      window.removeEventListener("beforeunload", warnIfUnsaved);
      document.removeEventListener("visibilitychange", saveWhenHidden);
      void flush();
    };
  }, [flush]);

  return { status, schedule, flush };
}
