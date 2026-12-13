'use client';

/**
 * The student's Murshid bot lives on the server (API: /me/mascot), so the one they made shows on every device they
 * sign in on. The prefs cookie is only this browser's copy, read first so the bot never flashes the default.
 * In the public demo everyone is the same demo student, so each browser keeps its own bot (a random device id).
 */
import { request } from './http';
import { parseMascot, type MascotPrefs } from './prefs';

const DEVICE_KEY = 'murshid:device';

/** A random id for this browser (only used to keep demo visitors' bots apart). */
export function deviceId(): string {
  try {
    const had = localStorage.getItem(DEVICE_KEY);
    if (had && /^[a-z0-9-]{8,40}$/.test(had)) return had;
    const made = (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`).toLowerCase();
    localStorage.setItem(DEVICE_KEY, made);
    return made;
  } catch { return 'device-unsaved'; }
}

const headers = (devUser: string) => ({ 'x-dev-user': devUser, 'x-murshid-device': deviceId() });

/** What the server sends and stores: the look, without the local version marker. */
export const mascotBody = (m: MascotPrefs) => ({ shape: m.shape, face: m.face, color: m.color, glow: m.glow, aura: m.aura ?? 'none' });
export const sameMascot = (a: MascotPrefs | undefined, b: MascotPrefs | undefined) =>
  Boolean(a && b) && JSON.stringify(mascotBody(a!)) === JSON.stringify(mascotBody(b!));

/** The saved bot, or null when this person has not changed it yet. Throws when the server cannot be reached. */
export async function loadMascot(devUser: string): Promise<MascotPrefs | null> {
  const r = await request<{ mascot: unknown }>('/me/mascot', { headers: headers(devUser), timeoutMs: 8000 });
  return r.mascot ? parseMascot({ ...(r.mascot as object), v: 2 }) : null;
}

export async function saveMascot(devUser: string, m: MascotPrefs): Promise<void> {
  await request('/me/mascot', { method: 'PUT', body: mascotBody(m), headers: headers(devUser), timeoutMs: 10_000 });
}
