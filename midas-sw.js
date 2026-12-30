// Service worker da Midas: guarda só a "casca" do painel. Nunca guarda dados da API.
const CACHE = "midas-v35";
const SHELL = ["/midas", "/midas/admin.css?v=13", "/midas/theme.css?v=15", "/midas/admin.js?v=31", "/midas/novo.css?v=1", "/midas/quiz.css?v=1", "/midas/quiz.js?v=1", "/midas/quiz-builder.js?v=1", "/midas/hand.webp", "/midas/story.js?v=6", "/midas/emblem.webp", "/midas/fonts/manrope.woff2", "/midas/fonts/inter.woff2", "/midas/fonts/jakarta.woff2",
  "/midas/mark.svg", "/midas/logo-dark.svg", "/midas/favicon.png", "/midas/icon-192.png", "/midas/icon-512.png"];

self.addEventListener("install", (e) => {
  // cache: "reload" evita guardar uma cópia antiga que esteja na cache HTTP do navegador
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (!u.pathname.startsWith("/midas")) return;
  // Páginas: rede primeiro (para teres sempre a versão nova), cache se estiveres sem internet
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("/midas")));
    return;
  }
  // Código do painel (JS/CSS): rede primeiro, para nunca ficares preso numa versão antiga
  if (/\.(js|css)$/.test(u.pathname)) {
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request)));
    return;
  }
  // Imagens e fontes: cache primeiro, depois rede
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  })));
});
