// Haunted Forecast service worker — app shell only.
//
// What it does: saves the app's own files (HTML, JS, CSS, icons) on the
// device so the installed app opens instantly and still shows its shell
// offline. It collects nothing and stores no personal data.
//
// What it never caches: weather data. Every forecast request goes straight
// to Open-Meteo over the network, so the weather is always live.

const CACHE = 'haunted-forecast-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add('/haunted-forecast/'))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Only same-origin GET requests (the app's own files). Everything else —
  // including all Open-Meteo weather calls — always goes to the network.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
