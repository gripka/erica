const CACHE_NAME = 'vernapsi-static-v74';
const STATIC_ASSET_ALLOWLIST = [
  '/apple-touch-icon.png?v=3',
  '/pwa-icon-192.png?v=3',
  '/pwa-icon-512.png?v=3',
  '/pwa-icon-512-maskable.png?v=3',
  '/vernapsilogo2.png?v=2',
  '/vernapsiicon.png?v=2',
  '/panel-base.css?v=53',
  '/panel-motion.css?v=35',
  '/vendor/gsap.min.js?v=1',
  '/vendor/gsap-flip.min.js?v=1',
  '/vendor/gsap-scrolltrigger.min.js?v=1',
  '/landing-home.js?v=4',
  '/panel-motion.js?v=15',
  '/panel-editor.css?v=1',
  '/panel-editor.js?v=1',
  '/panel-app.js?v=53',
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
    path.startsWith('/agendar/') ||
    path === '/consulta' ||
    path.startsWith('/consulta/') ||
    path === '/acesso' ||
    path.startsWith('/acesso/') ||
    path === '/aguardando-ativacao' ||
    path.startsWith('/convite-consultorio/') ||
    path === '/briefing' ||
    path.startsWith('/briefing/')
  ) {
    return false;
  }
  return (
    /\.(png|ico|webp|svg|woff2?)$/i.test(path) ||
    path === '/manifest.json' ||
    path === '/panel-base.css' ||
    path === '/panel-motion.css' ||
    path === '/vendor/gsap.min.js' ||
    path === '/vendor/gsap-flip.min.js' ||
    path === '/vendor/gsap-scrolltrigger.min.js' ||
    path === '/landing-home.js' ||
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
