import { useEffect } from 'react';

export const PARTNER_CONSENT_KEY = 'travel-partners';
const activeScripts = new Set();
const scriptsBySource = new Map();

export function appendPartnerScript(container, src, attributes = {}, onLoad, onError) {
  if (!container) return () => {};
  let shared;
  let released = false;
  const load = () => {
    if (released || !container.isConnected || shared) return;
    if (src.includes('getyourguide') && window.GetYourGuide) {
      onLoad?.();
      return;
    }
    shared = scriptsBySource.get(src);
    if (shared) {
      shared.references += 1;
      if (onLoad) shared.loaded ? onLoad() : shared.callbacks.add(onLoad);
      if (onError) shared.errors.add(onError);
      return;
    }
    const script = document.createElement('script');
    shared = { script, references: 1, loaded: false, callbacks: new Set(onLoad ? [onLoad] : []), errors: new Set(onError ? [onError] : []) };
    scriptsBySource.set(src, shared);
    script.src = src;
    script.async = true;
    Object.assign(script.dataset, attributes);
    script.addEventListener('load', () => {
      shared.loaded = true;
      for (const callback of shared.callbacks) callback();
      shared.callbacks.clear();
    }, { once: true });
    script.addEventListener('error', () => {
      for (const callback of shared.errors) callback();
      shared.errors.clear();
    }, { once: true });
    container.appendChild(script);
  };
  if (localStorage.getItem(PARTNER_CONSENT_KEY) === 'yes') load();
  else window.addEventListener('travel-partner-consent', load);
  const cleanup = () => {
    if (released) return;
    released = true;
    window.removeEventListener('travel-partner-consent', load);
    if (shared) {
      if (onLoad) shared.callbacks.delete(onLoad);
      if (onError) shared.errors.delete(onError);
      shared.references -= 1;
      if (shared.references <= 0) {
        shared.script.remove();
        scriptsBySource.delete(src);
      }
    }
    activeScripts.delete(cleanup);
  };
  activeScripts.add(cleanup);
  return cleanup;
}

export function revokePartnerScripts() {
  for (const cleanup of [...activeScripts]) cleanup();
}

export function usePartnerScript(containerRef, src, attributes = {}, onLoad, onError) {
  useEffect(() => appendPartnerScript(containerRef.current, src, attributes, onLoad, onError), [containerRef, src, onLoad, onError]);
}
