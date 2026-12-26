import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import Photos from './Photos';

afterEach(() => vi.unstubAllGlobals());

test('opens an assistant search in the signed-in library and clears it on logout', async () => {
  window.location.hash = 'red%20bikes';
  const api = vi.fn(async path => ({
    ok: true,
    json: async () => path.endsWith('login') ? { session: 'test-session', name: 'Pilot' } : { items: [] },
  }));
  vi.stubGlobal('fetch', api);
  render(<Photos />);
  expect(window.location.hash).toBe('');
  expect(api).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'pilot@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'example' } });
  fireEvent.click(screen.getByText('Sign in'));
  expect(await screen.findByText('No matches yet')).toBeInTheDocument();
  const [url, request] = api.mock.calls[1];
  expect(url).toBe('/api-proxy/photos/search');
  expect(request.headers['X-Photo-Session']).toBe('test-session');
  expect(JSON.parse(request.body)).toEqual({ query: 'red bikes', page: 1 });
  fireEvent.click(screen.getByText('Sign out'));
  expect(await screen.findByText('Sign in')).toBeInTheDocument();
  expect(screen.queryByText(/red bikes/)).toBeNull();
});
