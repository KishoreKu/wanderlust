import { test, expect, vi, afterEach } from 'vitest';
import { listen } from './speech';

afterEach(() => vi.unstubAllGlobals());
test('dictation requests a short-lived speech token and handles unavailability', async () => {
  const api = vi.fn().mockResolvedValue({ ok: false });
  vi.stubGlobal('fetch', api);
  const done = vi.fn();
  const fail = vi.fn();
  listen({ headers: async () => ({ Authorization: 'Bearer fixture' }) }, vi.fn(), vi.fn(), done, fail);
  await vi.waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(api).toHaveBeenCalledWith('/api-proxy/speech-token', {
    method: 'POST', headers: { Authorization: 'Bearer fixture' },
  });
  expect(fail).toHaveBeenCalledOnce();
});
