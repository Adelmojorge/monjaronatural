// MidasPay · rastreamento do funil: espelhamento de UTMs, Pixel da Meta e API de Conversões (com deduplicação)
(() => {
  "use strict";
  const me = document.currentScript;
  const PAGE = (me && me.dataset.page) || "vsl";
  const MANUAL = me && me.dataset.pixel === "manual"; // o checkout carrega o pixel ele próprio
  const SLUG = PAGE === "checkout" ? decodeURIComponent((location.pathname.match(/\/c\/([^/?#]+)/) || [])[1] || "").toLowerCase() : "";
  const TTL = 30 * 864e5, now = Date.now();
  const LS = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  };
  const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id", "fbclid", "ttclid", "gclid", "src", "sck", "ref"];
  const params = new URLSearchParams(location.search);
  const incoming = {};
  for (const k of KEYS) { const v = params.get(k); if (v) incoming[k] = v.slice(0, 200); }
  const isAd = incoming.utm_source || incoming.utm_campaign || incoming.fbclid || incoming.ttclid || incoming.gclid;
  if (isAd) {
    LS.set("mp_last", { v: incoming, t: now });
    const f = LS.get("mp_first");
    if (!f || now - f.t > TTL) LS.set("mp_first", { v: incoming, t: now });
  }
  const fresh = (x) => (x && now - x.t < TTL ? x.v : {});
  const last = fresh(LS.get("mp_last"));
  const first = fresh(LS.get("mp_first"));

  let sid = LS.get("mp_sid");
  if (!sid) { sid = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + now.toString(36)); LS.set("mp_sid", sid); }

  const cookie = (n) => decodeURIComponent((document.cookie.match("(?:^|; )" + n + "=([^;]*)") || [])[1] || "");
  // _fbc a partir do fbclid (formato fb.1.<ms>.<fbclid>), sem alterar um _fbc existente do mesmo clique
  if (incoming.fbclid && !cookie("_fbc").endsWith(incoming.fbclid)) {
    document.cookie = `_fbc=fb.1.${now}.${incoming.fbclid}; path=/; max-age=${90 * 86400}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }
  const fbc = () => cookie("_fbc") || (last.fbclid ? `fb.1.${(LS.get("mp_last") || {}).t || now}.${last.fbclid}` : "");
  const fbp = () => cookie("_fbp");

  // ---------- Espelhamento: as UTMs acompanham a pessoa em todos os links do funil ----------
  const FUNNEL = /^\/(?:$|\?|c\/|upsell|downsell|obrigado|afiliados)/;
  function mirror(href) {
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin || !FUNNEL.test(u.pathname + u.search)) return href;
      for (const [k, v] of Object.entries(last)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
      return u.pathname + u.search + u.hash;
    } catch (_) { return href; }
  }
  function mirrorLinks(root) {
    (root || document).querySelectorAll("a[href]").forEach((a) => {
      const h = a.getAttribute("href");
      if (!h || h.startsWith("#") || h.startsWith("mailto:") || h.startsWith("tel:")) return;
      const m = mirror(h);
      if (m !== h) a.setAttribute("href", m);
    });
  }
  // Também mantém as UTMs no endereço da página (se a pessoa partilhar ou recarregar)
  if (!isAd && Object.keys(last).length && history.replaceState && PAGE !== "checkout") {
    const u = new URL(location.href);
    let changed = false;
    for (const [k, v] of Object.entries(last)) if (!u.searchParams.has(k)) { u.searchParams.set(k, v); changed = true; }
    if (changed) history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }

  // ---------- Pixel + API de Conversões ----------
  let cfg = { pixel_id: "", currency: "AOA", fx: 1 };
  const cfgReady = fetch("/api/p?a=tracking" + (SLUG ? "&slug=" + encodeURIComponent(SLUG) : "")).then((r) => r.json()).then((j) => { cfg = j; return j; }).catch(() => cfg);
  const money = (kz) => cfg.currency === "AOA" ? Math.round(kz) : Math.round((kz / cfg.fx) * 100) / 100;

  function loadPixel(id) {
    if (!id || window.fbq) return;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    window.fbq("init", id, { external_id: sid });
  }
  const eid = (name) => name.slice(0, 3).toLowerCase() + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const waitFbp = () => new Promise((res) => { let n = 0; const t = setInterval(() => { if (fbp() || ++n > 20) { clearInterval(t); res(); } }, 100); });

  // Dispara no navegador e no servidor com o MESMO eventID (a Meta junta os dois)
  async function track(name, data = {}, opts = {}) {
    await cfgReady;
    const id = opts.eventID || eid(name);
    const custom = { ...data };
    if (typeof data.value_kz === "number") { custom.value = money(data.value_kz); custom.currency = cfg.currency; delete custom.value_kz; }
    try { if (window.fbq) (opts.custom ? window.fbq("trackCustom", name, custom, { eventID: id }) : window.fbq("track", name, custom, { eventID: id })); } catch (_) {}
    if (opts.serverSide === false) return id;
    await waitFbp();
    const body = { event: name, event_id: id, page: PAGE, slug: SLUG, utm: last, sid, fbp: fbp(), fbc: fbc(), url: location.href.split("#")[0],
      value: data.value_kz || 0, content_name: data.content_name || "" };
    try { fetch("/api/p?a=ev", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (_) {}
    return id;
  }

  window.MidasTrack = {
    page: PAGE, sid, utm: () => ({ ...last }), first: () => ({ ...first }), fbp, fbc, mirror, track, ready: cfgReady, money,
    loadPixel: (id) => loadPixel(id || cfg.pixel_id),
    tracking: () => ({ fbp: fbp(), fbc: fbc(), sid, url: location.href.split("#")[0], first }),
  };

  const start = () => {
    mirrorLinks();
    if (MANUAL) return;
    cfgReady.then(() => {
      loadPixel(cfg.pixel_id);
      track("PageView");
      if (PAGE === "vsl" || PAGE === "upsell" || PAGE === "downsell" || PAGE === "produto") track("ViewContent", { content_name: document.title });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
