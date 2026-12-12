"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Runs `fn` now and every `ms` (skipping ticks while the tab is hidden). */
export function usePoll<T>(fn: () => Promise<T>, ms: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);

  useEffect(() => {
    fnRef.current = fn;
  });

  const run = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fnRef.current());
      setError(null);
      setUpdatedAt(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void run(), 0);
    const id = setInterval(() => {
      if (!document.hidden) void run();
    }, ms);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [ms, run]);

  return { data, error, updatedAt, loading, refresh: run };
}
