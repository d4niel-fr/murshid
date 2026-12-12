import { describe, expect, it } from 'vitest';
import { authHeaders, demoHeaders } from './auth';

// The live site's API runs in production mode (sign-in tokens), and the site may have no Supabase keys. The demo
// student's requests must still carry the demo mark, or the API answers 401 and the app falls back to offline answers.
describe('demo identity headers', () => {
  it('marks the demo student as a demo request', () => {
    expect(demoHeaders('demo-ideal')).toEqual({ 'x-murshid-demo': '1', 'x-dev-user': 'demo-ideal', 'x-dev-user-id': 'demo-ideal' });
  });
  it('sends nothing without a demo student', () => {
    expect(demoHeaders(null)).toEqual({});
  });
  it('keeps the mark when sign-in is not set up on this site', async () => {
    expect(await authHeaders('demo-g7')).toMatchObject({ 'x-murshid-demo': '1', 'x-dev-user': 'demo-g7' });
  });
});
