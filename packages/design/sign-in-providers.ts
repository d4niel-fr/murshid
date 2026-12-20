'use client';

import { useEffect, useState } from 'react';

const emailOnly = { azure: false, google: false };

// Both sign-in pages should only offer OAuth buttons for providers enabled on this Supabase project.
export function useSignInProviders() {
  const [providers, setProviders] = useState(emailOnly);
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const apikey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !apikey) return;
    const controller = new AbortController();
    void fetch(new URL('/auth/v1/settings', url), {
      headers: { apikey }, signal: controller.signal, redirect: 'error',
    }).then(async response => {
      if (!response.ok) return;
      const settings = await response.json();
      setProviders({ azure: settings?.external?.azure === true, google: settings?.external?.google === true });
    }).catch(() => { /* Email sign-in remains available if provider discovery fails. */ });
    return () => controller.abort();
  }, []);
  return providers;
}
