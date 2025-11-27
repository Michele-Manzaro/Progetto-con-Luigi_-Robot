const CACHE_NAME = "avatar-app-v1";
const urlsToCache = [
    "/",
    "/index.html",
    "/styles.css",
    "/avatar.js",
    "/main.js",
    "/manifest.json",
    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"
    // aggiungi qui anche eventuali icone o altre risorse
];

// Installa il service worker e salva tutto in cache
self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(urlsToCache))
    );
});

// Attiva e gestisci la pulizia delle vecchie cache
self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            )
        )
    );
});

// Intercetta le richieste e serve prima dalla cache, poi dalla rete
self.addEventListener("fetch", event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => response || fetch(event.request))
    );
});
