const CACHE_NAME = 'vernapsi-static-v15';
const STATIC_ASSET_ALLOWLIST = [
  '/apple-touch-icon.png?v=3',
  '/pwa-icon-192.png?v=3',
  '/pwa-icon-512.png?v=3',
  '/pwa-icon-512-maskable.png?v=3',
  '/vernapsilogo2.png?v=2',
  '/vernapsiicon.png?v=2',
  '/panel-base.css?v=2',
  '/panel-motion.css?v=10',
  '/panel-motion.js?v=8',
  '/panel-editor.css?v=1',
  '/panel-editor.js?v=1',
  '/panel-app.js?v=2',
  '/manifest.json',
];

function isAllowedStaticAsset(url) {
  if (url.origin !== self.location.origin) {
    return false;
  }
  const path = url.pathname;
  // Nunca cachear rotas de API, autenticação ou telas com dados clínicos/pessoais
  if (
    path.startsWith('/api/') ||
    path.startsWith('/auth/') ||
    path === '/painel' ||
    path.startsWith('/painel/') ||
    path === '/login' ||
    path.startsWith('/anamnese/') ||
    path.startsWith('/agendar/')
  ) {
    return false;
  }
  return (
    /\.(png|ico|webp|svg|woff2?)$/i.test(path) ||
    path === '/manifest.json' ||
    path === '/panel-base.css' ||
    path === '/panel-motion.css' ||
    path === '/panel-motion.js' ||
    path === '/panel-editor.css' ||
    path === '/panel-editor.js' ||
    path === '/panel-app.js'
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSET_ALLOWLIST))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode === 'navigate') {
    return;
  }

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (!isAllowedStaticAsset(url)) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) {
        return cached;
      }
      const response = await fetch(req);
      if (response && response.ok && response.type === 'basic') {
        cache.put(req, response.clone()).catch(() => {});
      }
      return response;
    }),
  );
});
