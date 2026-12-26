// Keep legacy URLs on the main site until the Travel hostname is live.
export const travelBuild = import.meta.env.MODE === 'travel';
const mainOrigin = import.meta.env.VITE_MAIN_ORIGIN ||
  (import.meta.env.DEV ? 'http://127.0.0.1:5173' : 'https://gubbu.westleylabs.com');
const travelOrigin = import.meta.env.VITE_TRAVEL_ORIGIN ||
  (import.meta.env.MODE === 'development' ? 'http://127.0.0.1:5174' : '');
export const travelHome = travelBuild ? '/' : '/travel';
export const travelEntry = travelOrigin ? new URL('/', travelOrigin).href : '/travel';
export const assistantHome = travelBuild ? new URL('/', mainOrigin).href : '/';

export function isAssistant(path) {
  return /^\/(?:app\/?|index\.html)?$/i.test(path);
}

export function tripQuestion(query) {
  const url = new URL(assistantHome, window.location.origin);
  url.searchParams.set('mode', 'Travel');
  if (query.trim()) url.hash = 'trip=' + encodeURIComponent(query.trim());
  return url.href;
}

export function takeTripQuestion() {
  if (!window.location.hash.startsWith('#trip=')) return '';
  const value = window.location.hash.slice(6);
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  try { return decodeURIComponent(value); } catch { return ''; }
}
