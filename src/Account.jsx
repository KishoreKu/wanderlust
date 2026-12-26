import { useEffect, useRef, useState } from 'react';
import Workspace from './Workspace';

const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID;
const authority = import.meta.env.VITE_ENTRA_AUTHORITY;
const scope = import.meta.env.VITE_ENTRA_API_SCOPE;
let instance;

async function initialize() {
  const { PublicClientApplication } = await import('@azure/msal-browser');
  if (!clientId || !authority || !scope) {
    throw new Error('Invalid Entra settings');
  }
  const url = new URL(authority);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.ciamlogin.com')) {
    throw new Error('Invalid Entra settings');
  }
  const app = new PublicClientApplication({
    auth: { clientId, authority, knownAuthorities: [url.hostname], redirectUri: window.location.origin },
    cache: { cacheLocation: 'sessionStorage' },
  });
  await app.initialize();
  const redirectResult = await app.handleRedirectPromise();
  if (redirectResult?.account) app.setActiveAccount(redirectResult.account);
  return app;
}

export default function Account({ initialQuery }) {
  const [app, setApp] = useState(null);
  const [account, setAccount] = useState(null);
  const [notice, setNotice] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const loginInProgress = useRef(false);
  const enabled = Boolean(clientId && authority && scope);
  useEffect(() => {
    if (!enabled) return;
    instance ??= initialize();
    instance.then(client => {
      setApp(client);
      setAccount(client.getActiveAccount());
    }).catch(() => setNotice('Sign-in could not start. Check the Microsoft account configuration.'));
  }, [enabled]);
  if (!enabled) return <Workspace initialQuery={initialQuery} />;
  async function startLogin(prompt) {
    if (loginInProgress.current) return;
    loginInProgress.current = true;
    setSigningIn(true);
    try {
      await app.loginRedirect({
        scopes: [scope],
        prompt,
        redirectUri: window.location.origin,
      });
    } catch (error) {
      console.error('Gubbu sign-in failed', error?.errorCode);
      if (error?.errorCode === 'interaction_in_progress') {
        setNotice('Sign-in is already in progress. Reload this page to try again.');
      } else {
        setNotice(error?.errorCode === 'user_cancelled'
          ? 'Sign-in was closed before it finished.'
          : 'Sign-in could not finish. Please try again.');
      }
    } finally {
      loginInProgress.current = false;
      setSigningIn(false);
    }
  }
  if (!account) return <main className="min-h-screen grid place-items-center bg-slate-50 text-slate-800">
    <section className="max-w-sm p-6 text-center">
      <h1 className="text-3xl font-semibold">Gubbu</h1>
      <p className="my-4">Sign in or create a Westley Labs account to open your assistant.</p>
      <button disabled={!app || signingIn} className="bg-blue-700 rounded-lg px-5 py-3 text-white"
        onClick={() => startLogin('login')}>{signingIn ? 'Opening Microsoft…' : 'Sign in'}</button>
      <button disabled={!app || signingIn} className="block mx-auto my-4 underline"
        onClick={() => startLogin('create')}>Create a customer account</button>
      {notice && <p role="alert">{notice}</p>}
    </section>
  </main>;
  const auth = {
    historyKey: 'gubbu-conversations-' + account.homeAccountId,
    async headers() {
      try {
        const result = await app.acquireTokenSilent({ account, scopes: [scope] });
        return { Authorization: 'Bearer ' + result.accessToken };
      } catch (error) {
        if (error?.name === 'InteractionRequiredAuthError') {
          await app.acquireTokenRedirect({ account, scopes: [scope] });
        }
        throw new Error('Your session expired. Sign out and sign in again.');
      }
    },
    logout() {
      app.setActiveAccount(null);
      setAccount(null);
      app.logoutRedirect({ account, postLogoutRedirectUri: window.location.origin });
    },
  };
  return <Workspace initialQuery={initialQuery} auth={auth} />;
}
