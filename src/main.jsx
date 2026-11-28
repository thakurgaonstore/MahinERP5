import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'

// Auto-recover from dynamic chunk load errors during new version deploys
window.addEventListener('unhandledrejection', (event) => {
  const errMsg = String(event?.reason?.message || event?.reason || '').toLowerCase();
  if (
    errMsg.includes('failed to fetch dynamically imported module') ||
    errMsg.includes('chunkloaderror') ||
    errMsg.includes('importing a module script failed')
  ) {
    const now = Date.now();
    const lastReload = parseInt(sessionStorage.getItem('last_chunk_reload_ts') || '0', 10);
    if (now - lastReload > 15000) {
      sessionStorage.setItem('last_chunk_reload_ts', String(now));
      console.warn("New version assets deployed, auto-reloading...");
      window.location.reload();
    }
  }
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
