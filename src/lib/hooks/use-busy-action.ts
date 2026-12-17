"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Prevents duplicate concurrent API requests (even on rapid double-clicks before React re-renders)
 * and tracks which action key is currently loading.
 */
export function useBusyAction() {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const run = useCallback(async <T,>(key: string, fn: () => Promise<T>): Promise<T | undefined> => {
    if (inFlightRef.current) return undefined;
    inFlightRef.current = true;
    setBusyKey(key);
    try {
      return await fn();
    } finally {
      inFlightRef.current = false;
      setBusyKey(null);
    }
  }, []);

  return { busyKey, isBusy: busyKey !== null, run };
}

