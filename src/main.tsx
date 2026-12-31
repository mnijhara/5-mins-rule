import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// After a redeploy, an already-open tab can request a lazy chunk whose
// hashed filename no longer exists. Vite surfaces that as
// `vite:preloadError`; reload once (guarded, so a genuinely missing chunk
// cannot loop) to pick up the new shell, otherwise let the error boundary
// show its recoverable screen.
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'voicemirror-preload-reload-at';
  try {
    const last = Number(window.sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000) return;
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return; // Storage blocked: do not risk a reload loop.
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
