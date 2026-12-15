'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Fetch an admin endpoint. Never show a previous class's data while switching classes. */
export function useData<T = any>(path: string | null, as?: 'admin' | 'staff' | 'public') {
  const key = JSON.stringify([path, as]);
  const request = useRef(0);
  const [result, setResult] = useState<{ key: string; data: T | null; error: string | null }>();
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    if (!path) return;
    const id = ++request.current;
    setLoading(true);
    try {
      const data = await api<T>(path, { as });
      if (id === request.current) setResult({ key, data, error: null });
    } catch (e) {
      if (id === request.current) setResult({ key, data: null, error: (e as Error).message });
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [path, as, key]);
  useEffect(() => {
    void reload();
    return () => { request.current++; };
  }, [reload]);
  const current = result?.key === key ? result : null;
  return { data: current?.data ?? null, error: current?.error ?? null, loading: loading || !current, reload };
}
