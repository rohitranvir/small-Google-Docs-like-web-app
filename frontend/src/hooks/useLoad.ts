import { useCallback, useEffect, useState } from "react";
import { waitForSaves } from "../api/pendingSaves";

/**
 * Load data when a page opens. `load` must be stable (module-level or
 * useCallback); passing a different function loads again.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false; // drop results that arrive after leaving the page
    setData(null);
    setError(null);
    // Otherwise we could load, and later save over, an outdated version.
    waitForSaves()
      .then(load)
      .then(
        (result) => !ignore && setData(result),
        (e) => !ignore && setError(e),
      );
    return () => {
      ignore = true;
    };
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, error, setData, reload };
}
