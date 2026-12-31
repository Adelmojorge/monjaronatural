/* Código Drop · área de membros como app (PWA). Rede primeiro; sem rede mostra um aviso. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(function () {
    return new Response('<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Código Drop</title><body style="margin:0;background:#040806;color:#eef5f1;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px"><div><h2 style="margin:0 0 8px">Sem ligação à internet</h2><p style="color:#93a69d;margin:0 0 18px">Liga-te à internet para veres as aulas.</p><button onclick="location.reload()" style="background:#48F1AC;color:#03140c;border:0;border-radius:12px;padding:12px 20px;font-weight:800;font-size:15px">Tentar outra vez</button></div></body></html>', { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }));
});
