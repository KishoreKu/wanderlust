import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { isAssistant, travelBuild, takeTripQuestion } from './services'

async function start() {
  const assistant = !travelBuild && isAssistant(window.location.pathname);
  if (assistant && import.meta.env.DEV && import.meta.env.VITE_ENTRA_CLIENT_ID &&
      window.location.hostname === '127.0.0.1') {
    const local = new URL(window.location.href);
    local.hostname = 'localhost';
    window.location.replace(local.href);
    return;
  }
  const question = assistant ? takeTripQuestion() : '';
  // Keep separate import boundaries so Vite preloads each route's own CSS.
  const { default: App } = assistant
    ? await import('./Account.jsx')
    : await import('./App.jsx');
  createRoot(document.getElementById('root')).render(
    <StrictMode><App initialQuery={question} /></StrictMode>,
  );
}

start();
