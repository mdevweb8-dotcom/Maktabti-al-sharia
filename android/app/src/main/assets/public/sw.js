const CACHE_NAME = 'islamic-library-v3';
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/pdf.worker.min.mjs',
  '/fonts/NotoNaskhArabic-Regular.ttf',
  '/fonts/NotoNaskhArabic-Bold.ttf',
  '/fonts/NotoSansArabic-Regular.ttf',
  '/fonts/NotoSansArabic-Bold.ttf',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

function saveSharedFilesToDB(files) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('islamic_smart_library_db', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('shared_inbox')) {
        db.createObjectStore('shared_inbox', { keyPath: 'id' });
      }
    };
    req.onsuccess = async () => {
      try {
        const db = req.result;
        const items = [];
        for (const file of files) {
          const buf = await file.arrayBuffer();
          items.push({
            id: `shared-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name || 'shared-book.pdf',
            size: file.size || buf.byteLength,
            type: file.type || 'application/pdf',
            receivedAt: Date.now(),
            buffer: buf,
          });
        }
        const tx = db.transaction('shared_inbox', 'readwrite');
        const store = tx.objectStore('shared_inbox');
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    };
    req.onerror = () => reject(req.error);
  });
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Handle Web Share Target POST with shared PDFs from Android / other apps
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const files = formData
            .getAll('books')
            .filter((f) => f && typeof f.arrayBuffer === 'function');
          if (files.length > 0) {
            await saveSharedFilesToDB(files);
          }
          return Response.redirect('/?screen=sources&shared=1', 303);
        } catch {
          return Response.redirect('/?screen=sources&shared=error', 303);
        }
      })()
    );
    return;
  }

  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Never cache API endpoints or Vite HMR/dev sources
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Static immutable assets (fonts, PDF worker, icon) -> Cache-First
  const isImmutableStatic =
    url.pathname.startsWith('/fonts/') ||
    url.pathname === '/pdf.worker.min.mjs' ||
    url.pathname === '/icon.svg' ||
    url.pathname === '/manifest.webmanifest';

  if (isImmutableStatic) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // App shell & bundled JS/CSS -> Network-First so users always receive latest updates
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
        throw new Error('Offline');
      })
  );
});
