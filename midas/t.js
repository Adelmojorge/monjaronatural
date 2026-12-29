// MidasPay · rastreamento do funil: espelhamento de UTMs, Pixel da Meta e API de Conversões (com deduplicação)
(() => {
  "use strict";
  const me = document.currentScript;
  const PAGE = (me && me.dataset.page) || "vsl";
  const MANUAL = me && me.dataset.pixel === "manual"; // o checkout carrega o pixel ele próprio
  const SLUG = PAGE === "checkout" ? decodeURIComponent((location.pathname.match(/\/c\/([^/?#]+)/) || [])[1] || "").toLowerCase()
    : PAGE === "produto" ? decodeURIComponent((location.pathname.match(/\/p\/([^/?#]+)/) || [])[1] || "").toLowerCase()
    : PAGE === "quiz" ? decodeURIComponent((location.pathname.match(/\/q\/([^/?#]+)/) || [])[1] || "").toLowerCase()
    : ((me && me.dataset.slug) || "").toLowerCase();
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
  const FUNNEL = /^\/(?:$|\?|c\/|p\/|q\/|upsell|downsell|obrigado|afiliados)/;
  function mirror(href) {
    try {
      const u = new URL(href, location.href);
      // A MidasPay e o funil Monjaro vivem em domínios diferentes: as UTMs passam também entre eles
      const ours = u.origin === location.origin || /^https:$/.test(u.protocol) && /^(usemidaspay\.online|monjaronatural\.vercel\.app|checkout\.codedropstudio\.online)$/.test(u.hostname);
      if (!ours || !FUNNEL.test(u.pathname + u.search)) return href;
      for (const [k, v] of Object.entries(last)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
      return (u.origin === location.origin ? "" : u.origin) + u.pathname + u.search + u.hash;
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
  let cfg = { pixel_id: "", currency: "AOA", fx: 1, extra: {} };
  const cfgReady = fetch("/api/p?a=tracking" + (SLUG ? (PAGE === "quiz" ? "&quiz=" : "&slug=") + encodeURIComponent(SLUG) : "")).then((r) => r.json()).then((j) => { cfg = j; return j; }).catch(() => cfg);
  const money = (kz) => cfg.currency === "AOA" ? Math.round(kz) : Math.round((kz / cfg.fx) * 100) / 100;

  // Pixels extra das Integrações (vários pixels da Meta, TikTok, Google) e o script de UTMs da Utmify
  function loadExtra() {
    const ex = cfg.extra || {};
    (ex.facebook || []).forEach((id) => { if (id !== cfg.pixel_id) { loadPixel(id, true); } });
    if ((ex.tiktok || []).length && !window.ttq) {
      !function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=d.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)}}(window,document,"ttq");
      ex.tiktok.forEach((id) => window.ttq.load(id)); window.ttq.page();
    }
    if ((ex.google || []).length && !window.gtag) {
      const g = document.createElement("script"); g.async = true; g.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ex.google[0]); document.head.appendChild(g);
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date()); ex.google.forEach((id) => window.gtag("config", id));
    }
    if (cfg.utmify && !document.querySelector('script[src*="cdn.utmify.com.br"]')) {
      const u = document.createElement("script"); u.src = "https://cdn.utmify.com.br/scripts/utms/latest.js"; u.async = true; u.defer = true;
      u.setAttribute("data-utmify-prevent-subids", ""); document.head.appendChild(u);
    }
  }
  function loadPixel(id, extra) {
    if (!id) return;
    if (window.fbq) { if (extra || !window.__mpFb) { window.fbq("init", id, { external_id: sid }); window.__mpFb = true; } return; }
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    window.fbq("init", id, { external_id: sid }); window.__mpFb = true;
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
    try {
      const tt = { ViewContent: "ViewContent", InitiateCheckout: "InitiateCheckout", AddPaymentInfo: "AddPaymentInfo" }[name];
      if (window.ttq && tt) window.ttq.track(tt, { value: custom.value || 0, currency: custom.currency || cfg.currency, content_name: custom.content_name });
      const ga = { ViewContent: "view_item", InitiateCheckout: "begin_checkout", AddPaymentInfo: "add_payment_info" }[name];
      if (window.gtag && ga && (cfg.extra || {}).google) window.gtag("event", ga, { value: custom.value || 0, currency: custom.currency || cfg.currency });
    } catch (_) {}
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
    loadExtra: () => cfgReady.then(loadExtra),
    tracking: () => ({ fbp: fbp(), fbc: fbc(), sid, url: location.href.split("#")[0], first }),
  };

  const start = () => {
    mirrorLinks();
    if (MANUAL) return;
    cfgReady.then(() => {
      loadPixel(cfg.pixel_id);
      loadExtra();
      track("PageView");
      if (PAGE === "vsl" || PAGE === "upsell" || PAGE === "downsell" || PAGE === "produto" || PAGE === "quiz") track("ViewContent", { content_name: document.title });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
