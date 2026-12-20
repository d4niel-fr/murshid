import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminAccess } from './api';
import { bearer } from './auth';

vi.mock('./auth', () => ({ authEnabled: true, bearer: vi.fn() }));
afterEach(() => { vi.resetAllMocks(); vi.unstubAllGlobals(); });

describe('signed-in staff portal', () => {
  it.each([
    ['school_admin', 'ok'], ['platform_admin', 'ok'], ['teacher', 'locked'],
    ['student', 'locked'], ['parent', 'locked'], [null, 'locked'],
  ])('checks the verified account role %s without sending demo headers', async (role, result) => {
    const headers = { authorization: 'Bearer synthetic' };
    vi.mocked(bearer).mockResolvedValue(headers);
    const request = vi.fn().mockResolvedValue(Response.json({ me: { role } }));
    vi.stubGlobal('fetch', request);
    expect(await adminAccess('ignored')).toBe(result);
    expect(request).toHaveBeenCalledWith('/api/account', expect.objectContaining({ headers }));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does not fall back to the demo when the session is missing', async () => {
    vi.mocked(bearer).mockResolvedValue(null);
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    expect(await adminAccess('')).toBe('locked');
    expect(request).not.toHaveBeenCalled();
  });
});
