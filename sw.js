// =============================================================================
// sw.js · "service worker": guarda la app en el móvil para que abra rápido
// y funcione sin cobertura en las zonas ya visitadas.
// - La app (HTML, CSS, JS): primero intenta la red para recibir actualizaciones;
//   si no hay conexión, usa la copia guardada.
// - Los datos (teselas, equipamientos): primero la copia guardada; si no está,
//   los descarga y los guarda.
// Al publicar datos nuevos, subir el número de VERSION para renovar la caché.
// =============================================================================
const VERSION = "v2";
const BASICO = ["./", "index.html", "style.css", "app.js", "i18n.js", "manifest.json",
                "iconos/icono-192.png", "iconos/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open("base-" + VERSION).then(c => c.addAll(BASICO)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks =>
    Promise.all(ks.filter(k => !k.endsWith(VERSION)).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;          // mapa base y librerías: sin tocar

  if (url.pathname.includes("/data/")) {
    e.respondWith(caches.open("datos-" + VERSION).then(c =>
      c.match(e.request).then(r => r || fetch(e.request).then(resp => {
        if (resp.ok) c.put(e.request, resp.clone());
        return resp;
      }))));
  } else {
    // cache "no-cache": pregunta siempre a GitHub si hay versión nueva antes de usar la guardada
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(resp => {
      const copia = resp.clone();
      caches.open("base-" + VERSION).then(c => c.put(e.request, copia));
      return resp;
    }).catch(() => caches.match(e.request)));
  }
});
