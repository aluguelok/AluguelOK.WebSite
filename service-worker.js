// wwwroot/service-worker.js

const CACHE_NAME = 'aluguelok-v16';
const IS_LOCAL_HOST = /^(localhost|127\.0\.0\.1)$/i.test(self.location.hostname) || /\.(localhost|local)$/i.test(self.location.hostname);
const URLS_TO_CACHE = [
    '/',
    '/em-breve.html',
    '/lp/a.html',
    '/lp/b.html',
    '/lp/c.html',
    '/css/main.css?v=20261217',
    '/lib/lineicons/lineicons.css?v=20261217',
    '/lib/lineicons/fonts/lineicons.woff2',
    '/js/main.js?v=20261217',
    '/js/ab-router.js?v=20261217',
    '/favicon/favicon-32x32.png',
    '/img/logo/aluguelok-white.png',
    '/img/logo/aluguelok-blue.png'
];

self.addEventListener('install', event => {
    // Força a nova versão a assumir o controle imediatamente
    self.skipWaiting();
    if (IS_LOCAL_HOST) return;
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(URLS_TO_CACHE))
    );
});

self.addEventListener('activate', event => {
    // Limpa caches antigos (em ambiente local, limpa tudo)
    const cacheAllowlist = IS_LOCAL_HOST ? [] : [CACHE_NAME];
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheAllowlist.indexOf(cacheName) === -1) {
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// Estratégia: Stale-While-Revalidate apenas para GET da mesma origem (nunca intercepta APIs externas ou localhost)
self.addEventListener('fetch', event => {
    if (IS_LOCAL_HOST) return;
    if (event.request.method !== 'GET') return;
    const reqUrl = new URL(event.request.url);
    if (reqUrl.origin !== self.location.origin) return;

    event.respondWith(
        caches.match(event.request).then(cachedResponse => {
            const fetchPromise = fetch(event.request).then(networkResponse => {
                // Atualiza o cache com a versão nova apenas para requests básicos com sucesso
                if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then(cache => {
                        cache.put(event.request, responseToCache);
                    });
                }
                return networkResponse;
            }).catch(() => cachedResponse);

            // Retorna a resposta do cache imediatamente (se existir).
            // Senão, aguarda a resposta da rede.
            return cachedResponse || fetchPromise;
        })
    );
});
