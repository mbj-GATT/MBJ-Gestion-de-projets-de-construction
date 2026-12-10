import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App.tsx';

const warmOfflineShellCache = async () => {
  if (typeof window === 'undefined' || !('caches' in window) || !navigator.onLine) return;
  try {
    const cache = await caches.open('app-shell-and-modules');
    const origin = window.location.origin;
    const urls = new Set<string>([
      `${origin}/`,
      `${origin}/index.html`,
      `${origin}/manifest.webmanifest`,
      `${origin}/logo.jpg`,
      `${origin}/pwa-192x192.png`,
      `${origin}/pwa-512x512.png`,
      `${origin}/icon.svg`,
    ]);

    if (typeof performance !== 'undefined' && performance.getEntriesByType) {
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      for (const entry of resources) {
        if (entry.name && entry.name.startsWith(origin)) {
          const parsed = new URL(entry.name);
          if (
            !parsed.pathname.startsWith('/dev-sw.js') &&
            !parsed.pathname.startsWith('/sw.js') &&
            !parsed.pathname.startsWith('/workbox-')
          ) {
            urls.add(entry.name);
          }
        }
      }
    }

    await Promise.allSettled(
      Array.from(urls).map(async (u) => {
        const existing = await cache.match(u, { ignoreVary: true });
        if (!existing) {
          const res = await fetch(u, { credentials: 'same-origin' });
          if (res && res.ok) {
            await cache.put(u, res);
          }
        }
      })
    );
  } catch (err) {
    console.debug('Offline cache warm-up skipped:', err);
  }
};

try {
  if ('serviceWorker' in navigator) {
    if (import.meta.env.PROD) {
      const updateSW = registerSW({
        immediate: true,
        onNeedReload: () => {},
        onNeedRefresh: () => {
          void updateSW(false);
        },
        onRegisteredSW: () => {
          void warmOfflineShellCache();
          setTimeout(() => {
            void warmOfflineShellCache();
          }, 2500);
        },
        onOfflineReady: () => {
          void warmOfflineShellCache();
        },
      });
      void navigator.serviceWorker.ready.then(() => {
        void warmOfflineShellCache();
      });
    } else {
      void navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => {
          void registration.unregister();
        });
      });
      if ('caches' in window) {
        void caches.keys().then((keys) => {
          keys.forEach((key) => {
            void caches.delete(key);
          });
        });
      }
    }
  }
} catch (err) {
  console.debug('Service worker registration skipped:', err);
}

console.log("React is bootstrapping...");

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

try {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
  console.log("React render initiated.");
} catch (err) {
  console.error("Critical error during React mount:", err);
  rootElement.innerHTML = `<div style="padding: 20px; color: red; font-family: sans-serif;">
    <h2>Erreur de chargement</h2>
    <p>${err instanceof Error ? err.message : 'Erreur inconnue'}</p>
    <button onclick="window.location.reload()">Réessayer</button>
  </div>`;
}
