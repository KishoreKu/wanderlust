import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

const msal = vi.hoisted(() => {
  const app = {
    initialize: vi.fn().mockResolvedValue(undefined),
    handleRedirectPromise: vi.fn().mockResolvedValue(null),
    getActiveAccount: vi.fn().mockReturnValue(null),
    loginRedirect: vi.fn().mockResolvedValue(undefined),
    loginPopup: vi.fn(),
  };
  return { app, createClient: vi.fn(() => app) };
});

vi.mock('@azure/msal-browser', () => ({
  PublicClientApplication: msal.createClient,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

test('uses top-level redirect sign-in to avoid popup bridge timeouts', async () => {
  vi.stubEnv('VITE_ENTRA_CLIENT_ID', 'client-id');
  vi.stubEnv('VITE_ENTRA_AUTHORITY', 'https://tenant.ciamlogin.com/tenant/');
  vi.stubEnv('VITE_ENTRA_API_SCOPE', 'api://api-id/access_as_user');

  const { default: Account } = await import('./Account');
  render(<Account initialQuery="" />);

  const button = await screen.findByRole('button', { name: 'Sign in or sign up' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);

  await waitFor(() => expect(msal.app.loginRedirect).toHaveBeenCalledOnce());
  expect(msal.app.loginRedirect).toHaveBeenCalledWith({
    scopes: ['api://api-id/access_as_user'],
    redirectUri: window.location.origin,
  });
  expect(msal.app.loginPopup).not.toHaveBeenCalled();
  expect(msal.createClient).toHaveBeenCalledWith(expect.objectContaining({
    auth: expect.objectContaining({ redirectUri: window.location.origin }),
  }));
});
