// Run against the production build. Source-level tests don't exercise Vite's CSS preloads.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM, ResourceLoader } from 'jsdom';

const root = resolve(process.argv[2] || 'dist');
class LocalStyles extends ResourceLoader {
  fetch(url) {
    const path = new URL(url).pathname;
    if (path.startsWith('/assets/') && path.endsWith('.css')) {
      return Promise.resolve(readFileSync(resolve(root, path.slice(1))));
    }
    return null;
  }
}
const { window } = new JSDOM(readFileSync(resolve(root, 'index.html'), 'utf8'), {
  url: 'https://localhost/',
  resources: new LocalStyles(),
});
const { document } = window;
// JSDOM does not implement modulepreload. Skip Vite's network fallback.
window.DOMTokenList.prototype.supports = token => token === 'modulepreload';
Object.assign(globalThis, { window, document, location: window.location, MutationObserver: window.MutationObserver });
const entry = document.querySelector('script[type="module"]').src;
await import(pathToFileURL(resolve(root, new URL(entry).pathname.slice(1))));
for (let i = 0; i < 100 && !document.querySelector('#root main'); i++) {
  await new Promise(done => setTimeout(done, 50));
}
assert.ok(document.querySelector('#root main'), 'The app did not mount');
const sidebar = document.createElement('aside');
sidebar.className = 'assistant-sidebar';
document.body.append(sidebar);
assert.equal(window.getComputedStyle(sidebar).display, 'flex', 'Assistant sidebar CSS did not load');
window.close();
