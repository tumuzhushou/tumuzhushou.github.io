// 使用相对 scope 的路径，兼容 GitHub Pages 子目录部署
const CACHE_NAME = 'tumuzhushou-cache-v5';
const PRECACHE_URLS = [
    './',
    './index.html',
    './about.html',
    './zuhetable_page.html',
    './jubushouya_page.html',
    './hntceyali_page.html',
    './fenghezai_page.html',
    './mantang_wind.html',
    './js/mantang-wind.js',
    './css/main_styles.css',
    './css/first_styles.css',
    './css/second_styles.css',
    './js/customfun.js',
    './js/site-common.js',
    './manifest.webmanifest',
    './icons/icon-192x192.png',
    './icons/icon-512x512.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    // 不拦截第三方 CDN（MathJax），交给浏览器直接请求
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        caches.match(request).then(cached => {
            const network = fetch(request).then(response => {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                }
                return response;
            });
            return cached || network.catch(() => cached);
        })
    );
});
