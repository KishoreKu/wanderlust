import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Aperture, LogOut, RefreshCw, Search, Upload, X } from 'lucide-react';
import './Photos.css';

const useEntra = import.meta.env.PROD || import.meta.env.VITE_PHOTOS_ENTRA === 'true';

const errors = {
  400: 'Check the details and try again.',
  401: 'Sign in again to continue.',
  403: 'Check your account access or complete your password change in Immich.',
  413: 'Choose a file up to 25 MiB.',
  415: 'Choose a JPEG, PNG, WebP or MP4 file.',
  429: 'Too many attempts. Try again in a minute.',
};

async function request(path, session, data, signal) {
  const headers = { 'X-Gubbu-Photos': '1' };
  if (session) headers['X-Photo-Session'] = session;
  const upload = data instanceof File;
  if (upload) {
    headers['X-File-Date'] = String(data.lastModified);
    headers['X-File-Name'] = data.name.replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9 _-]/g, '_').slice(0, 120);
    headers['Content-Type'] = data.type;
  } else if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api-proxy/photos/' + path, {
    headers, signal, method: data ? 'POST' : 'GET', credentials: 'omit', redirect: 'error',
    body: upload ? data : data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const message = path === 'login' && response.status === 401 ? 'Check your email and password.'
      : errors[response.status] || 'Photos is unavailable. Please try again shortly.';
    throw Object.assign(new Error(message), { status: response.status });
  }
  return data ? response.json() : response.blob();
}

function Picture({ item, session, size = 'thumbnail' }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let url;
    request(size + '/' + item.id, session, null, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setSrc(url);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [item.id, size, session]);
  if (failed) return <span>Preview unavailable. Refresh to retry.</span>;
  if (!src) return <span>Loading…</span>;
  if (size === 'video') return <video controls playsInline src={src} aria-label={item.name} style={{ maxWidth: '85vw', maxHeight: '70vh' }} />;
  return <img src={src} alt={item.name} />;
}

function Preview({ item, session, close }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} onClose={close} aria-label={item.name}>
    <button aria-label="Close preview" onClick={close}><X /></button>
    <Picture item={item} session={session} size={item.type === 'VIDEO' ? 'video' : 'preview'} />
    <p>{item.name} · {new Date(item.date).toLocaleDateString()}</p>
  </dialog>;
}

function initialSearch() {
  if (useEntra && window.location.search && sessionStorage.getItem('photo-flow')) {
    return sessionStorage.getItem('photo-query') || '';
  }
  try { return decodeURIComponent(window.location.hash.slice(1)).slice(0, 300); }
  catch { return ''; }
}

export default function Photos() {
  const [user, setUser] = useState(null);
  const [text, setText] = useState(initialSearch);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [more, setMore] = useState(false);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const picker = useRef(null);


  function clear() {
    setUser(null);
    setItems([]);
    setPreview(null);
    setText('');
    setQuery('');
    setPage(0);
    setMore(false);
    setNotice('');
    setError('');
  }

  async function run(label, action) {
    setBusy(label);
    setError('');
    setNotice('');
    try { await action(); }
    catch (failure) {
      if (failure.status === 401 && user) clear();
      setError(failure.message);
    } finally { setBusy(''); }
  }

  async function load(session, search, number = 1) {
    const result = await request('search', session, { query: search, page: number });
    setItems(previous => number === 1 ? result.items : [...previous, ...result.items]);
    if (number === 1) setRevision(value => value + 1);
    setQuery(search);
    setText(search);
    setPage(number);
    setMore(result.more);
    setPreview(null);
  }

  function login(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    run('Opening library…', async () => {
      const account = await request('login', null, Object.fromEntries(fields));
      setUser(account);
      await load(account.session, text.trim());
    });
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (window.location.hash || window.location.search) window.history.replaceState(null, '', window.location.pathname);
    if (!useEntra || !params.has('state')) return;
    const flow = sessionStorage.getItem('photo-flow');
    sessionStorage.removeItem('photo-flow');
    sessionStorage.removeItem('photo-query');
    run('Opening library…', async () => {
      if (!flow || !params.has('code')) throw new Error('Sign-in did not finish. Please try again.');
      const account = await request('callback', null, { flow, code: params.get('code'), state: params.get('state') });
      setUser(account);
      await load(account.session, text.trim());
    });
  });

  function signIn() {
    run('Opening Microsoft sign-in…', async () => {
      const { flow, url } = await request('authorize', null, {});
      sessionStorage.setItem('photo-flow', flow);
      sessionStorage.setItem('photo-query', text);
      window.location.assign(url);
    });
  }

  function upload(event) {
    const files = Array.from(event.target.files);
    event.target.value = '';
    if (!files.length) return;
    run('Uploading…', async () => {
      let count = 0;
      let duplicates = 0;
      const failed = [];
      for (const file of files) {
        setBusy(`Uploading ${count + duplicates + failed.length + 1} of ${files.length}…`);
        try {
          if (file.size > 25 * 1024 * 1024) throw new Error(errors[413]);
          const result = await request('upload', user.session, file);
          if (result.status === 'duplicate') duplicates++;
          else count++;
        } catch (failure) {
          if (failure.status === 401) throw failure;
          failed.push(file.name + ' — ' + failure.message);
        }
      }
      setNotice(`${count} uploaded · ${duplicates} already saved. Previews may take a moment.`);
      await load(user.session, '');
      if (failed.length) setError(failed.join(' · '));
    });
  }

  return <main className="photos">
    <header>
      <a href={import.meta.env.VITE_MAIN_ORIGIN || (import.meta.env.DEV ? '/' : 'https://gubbu.westleylabs.com')}><ArrowLeft size={17} /> Gubbu</a>
      {user && <button disabled={!!busy} onClick={() => run('Signing out…', async () => {
        try { await request('logout', user.session, {}); } finally { clear(); }
      })}><LogOut size={16} /> Sign out</button>}
    </header>
    {!user ? <section className="photo-login">
      <Aperture size={54} strokeWidth={1.25} />
      <h1>Westley Labs Photos</h1>
      {useEntra ? <>
        <p>Open your private library with your invited Westley Labs account.</p>
        <button className="primary" disabled={!!busy} onClick={signIn}>Sign in with Microsoft</button>
      </> : <>
      <p>Sign in with your invited Immich account to open your library.</p>
      <form onSubmit={login}>
        <label>Email<input autoComplete="username" name="email" type="email" required /></label>
        <label>Password<input autoComplete="current-password" name="password" type="password" required /></label>
        <button className="primary" disabled={!!busy}>Sign in</button>
      </form>
      </>}
      <small>Powered by Immich · Private beta</small>
    </section> : <>
      <div className="photo-tools">
        <h1>Photos</h1>
        <form onSubmit={event => {
          event.preventDefault();
          run('Searching…', () => load(user.session, text.trim()));
        }}>
          <input aria-label="Search photos" type="search" maxLength={300} value={text} disabled={!!busy}
            placeholder="Try “sunset by the ocean”" onChange={event => setText(event.target.value)} />
          <button disabled={!!busy} aria-label="Search"><Search size={20} /></button>
        </form>
        <button title="Refresh previews" aria-label="Refresh previews" disabled={!!busy}
          onClick={() => run('Refreshing…', () => load(user.session, query))}><RefreshCw size={18} /></button>
        <input hidden type="file" ref={picker} accept="image/jpeg,image/png,image/webp,video/mp4" multiple onChange={upload} />
        <button className="primary" disabled={!!busy} onClick={() => picker.current.click()}><Upload size={18} />Upload</button>
      </div>
      <p>{user.name} · JPEG, PNG, WebP or MP4 up to 25 MiB each</p>
      {(query || text) && <button disabled={!!busy} onClick={() => run('Opening library…', () => load(user.session, ''))}>
        <ArrowLeft size={16} /> All photos</button>}
    </>}
    <p role="status">{busy || notice}</p>
    {error && <p role="alert">{error}</p>}
    {user && <>
      {query && <h2>Matches for “{query}”</h2>}
      {!busy && !items.length && !error && <section className="photo-empty">
        <Aperture size={44} /><h2>{query ? 'No matches yet' : 'Add your first photo'}</h2>
        <p>{query ? 'Try a different description or wait for indexing.' : 'Choose Upload to save photos and videos to your library.'}</p>
      </section>}
      <div className="photo-grid" key={revision}>{items.map(item => <button disabled={!!busy} key={item.id} aria-label={item.name} onClick={() => setPreview(item)}>
        <Picture item={item} session={user.session} />
        {item.type === 'VIDEO' && <span>Video</span>}
      </button>)}</div>
      {more && <button disabled={!!busy} onClick={() => run('Loading…', () => load(user.session, query, page + 1))}>Load more</button>}
      {preview && <Preview item={preview} session={user.session} close={() => setPreview(null)} />}
    </>}
  </main>;
}
