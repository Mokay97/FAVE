// Service worker di FAVE. Stesso nome e posizione della versione precedente (sw.js), così i telefoni
// che hanno installato l'app lo aggiornano da soli al primo avvio online.
// Strategia: prima la rete (si vede sempre l'ultima versione); senza rete si usa la copia salvata.
// Gestisce SOLO i file del sito: Firebase, Google e i caratteri passano sempre dalla rete.
// A ogni rilascio cambia V: la cache vecchia viene cancellata.
const V = "fave-v5.0";
const CORE = [
  "./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "css/app.css", "css/card.css",
  "js/app.js", "js/config.js", "js/firebase.js", "js/session.js", "js/store.js", "js/version.js",
  "js/data/cards.js", "js/data/rules.js", "js/data/patch.js",
  "js/ui/card.js", "js/ui/icons.js", "js/ui/dom.js",
  "js/views/album.js", "js/views/detail.js", "js/views/pages.js", "js/views/gate.js",
  "js/views/lobby.js", "js/views/social.js", "js/views/more.js", "js/views/migrate.js", "js/progress.js", "js/views/table.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
  );
});
