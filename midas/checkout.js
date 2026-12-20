(() => {
  "use strict";
  const app = document.getElementById("app");
  const slug = decodeURIComponent((location.pathname.match(/\/c\/([^/?#]+)/) || [])[1] || new URLSearchParams(location.search).get("slug") || "").toLowerCase();
  const params = new URLSearchParams(location.search);
  const KEY = "midas_order_" + slug;
  const BUYER = "midas_buyer";
  let data = null;      // configuração do checkout
  let order = null;     // pedido atual
  let px = { fb: false, tt: false, g: false };
  let coupon = { code: "", discount: 0, label: "" };

  const kz = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const store = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
    del: (k) => { try { localStorage.removeItem(k); } catch (_) {} },
  };
  const $ = (root, name) => root.querySelector(`[data-el="${name}"]`);

  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 1800);
  }

  async function api(path, opts = {}) {
    const r = await fetch("/api/p?" + path, opts);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Não foi possível ligar. Verifica a internet e tenta novamente.");
    return j;
  }

  // UTMs: guardadas na sessão para irem com o pedido
  const utm = (() => {
    const saved = (() => { try { return JSON.parse(sessionStorage.getItem("midas_utm")) || {}; } catch (_) { return {}; } })();
    for (const [k, v] of params) if (/^(utm_|fbclid|ttclid|gclid|src|sck|xcod)/.test(k)) saved[k] = v;
    try { sessionStorage.setItem("midas_utm", JSON.stringify(saved)); } catch (_) {}
    return Object.assign({}, window.MidasTrack ? window.MidasTrack.utm() : {}, saved);
  })();

  // Afiliado: ?ref=CODIGO fica guardado 30 dias (último clique)
  const affRef = (() => {
    const r = (params.get("ref") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
    if (r) store.set("midas_ref", { r, t: Date.now() });
    const v = store.get("midas_ref");
    return v && v.r && Date.now() - v.t < 30 * 864e5 ? v.r : "";
  })();

  // ---------- Pixels ----------
  function loadPixels(p) {
    if (!p) return;
    const fbIds = String(p.facebook || "").split(/[,\s]+/).filter(Boolean);
    if (fbIds.length) {
      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
      fbIds.forEach((id) => window.fbq("init", id, window.MidasTrack ? { external_id: window.MidasTrack.sid } : undefined));
      px.fb = true;
    }
    const tt = String(p.tiktok || "").split(/[,\s]+/).filter(Boolean);
    if (tt.length) {
      !function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=d.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)}}(window,document,"ttq");
      tt.forEach((id) => window.ttq.load(id));
      window.ttq.page();
      px.tt = true;
    }
    const g = String(p.google || "").split(/[,\s]+/).filter(Boolean);
    if (g.length) {
      const s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(g[0]); document.head.appendChild(s);
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date()); g.forEach((id) => window.gtag("config", id));
      px.g = true; px.gconv = p.google_conversion || "";
    }
    if (p.custom_head) {
      const box = document.createElement("div"); box.innerHTML = p.custom_head;
      box.querySelectorAll("script").forEach((old) => {
        const s = document.createElement("script");
        for (const at of old.attributes) s.setAttribute(at.name, at.value);
        s.textContent = old.textContent; document.head.appendChild(s);
      });
      box.querySelectorAll(":not(script)").forEach((n) => { if (n.parentNode === box) document.body.appendChild(n); });
    }
  }
  function track(ev, value, extra = {}) {
    const v = { value: value || 0, currency: "AOA", content_name: data && data.product.name, ...extra };
    const MT = window.MidasTrack;
    try {
      if (MT) {
        // InitiateCheckout vai também pelo servidor; os outros eventos o servidor envia sozinho com o mesmo ID
        const server = ev === "InitiateCheckout";
        if (px.fb || server) MT.track(ev, { value_kz: value || 0, content_name: v.content_name }, { eventID: extra.eventID, custom: !!extra.custom, serverSide: server });
      } else if (px.fb) window.fbq("track", ev, v, extra.eventID ? { eventID: extra.eventID } : undefined);
    } catch (_) {}
    try {
      if (px.tt) {
        const map = { InitiateCheckout: "InitiateCheckout", AddPaymentInfo: "AddPaymentInfo", Purchase: "CompletePayment" };
        if (map[ev]) window.ttq.track(map[ev], { value: v.value, currency: "AOA", content_name: v.content_name });
      }
    } catch (_) {}
    try {
      if (px.g) {
        const map = { InitiateCheckout: "begin_checkout", AddPaymentInfo: "add_payment_info", Purchase: "purchase" };
        if (map[ev]) window.gtag("event", map[ev], { value: v.value, currency: "AOA", transaction_id: extra.eventID });
        if (ev === "Purchase" && px.gconv) window.gtag("event", "conversion", { send_to: px.gconv, value: v.value, currency: "AOA", transaction_id: extra.eventID });
      }
    } catch (_) {}
  }

  // ---------- Formulário ----------
  function renderForm() {
    const node = document.getElementById("tpl-form").content.cloneNode(true);
    const c = data.config;
    const banner = $(node, "banner");
    if (c.banner_url) { banner.src = c.banner_url; banner.alt = c.title; } else $(node, "bannerWrap").remove();
    const thumb = $(node, "thumb");
    if (data.product.image_url) { thumb.src = data.product.image_url; thumb.alt = ""; } else thumb.remove();
    $(node, "title").textContent = c.title;
    const sub = $(node, "subtitle");
    if (c.subtitle) sub.textContent = c.subtitle; else sub.remove();
    $(node, "price").textContent = kz(data.product.price);
    $(node, "ctaText").textContent = c.cta_text || "Gerar a minha referência";
    if (c.guarantee_days > 0) { $(node, "guarantee").hidden = false; $(node, "guaranteeText").textContent = `Tens ${c.guarantee_days} dias de garantia.`; }
    if (!c.ask_email) $(node, "emailField").remove();

    const bumpsBox = $(node, "bumps");
    if (data.bumps.length) {
      bumpsBox.hidden = false;
      data.bumps.forEach((b) => {
        const l = document.createElement("label");
        l.className = "bump";
        l.innerHTML = `<span class="bump-top"><span class="tick" aria-hidden="true"></span><b class="bump-cta">Sim! Quero adicionar ao meu pedido</b><span class="bump-hand" aria-hidden="true">👈</span></span>
          <span class="bump-body">${b.image_url ? `<img alt="" width="84" height="84">` : ""}
            <span class="bump-t"><span class="bump-k">Oferta única: só aparece aqui</span><span class="bump-n"></span><span class="bump-d"></span>
            <span class="bump-p">${b.regular_price ? `<s>${kz(b.regular_price)}</s> ` : ""}<b>+ ${kz(b.price)}</b>${b.regular_price ? ` <em>-${Math.round((1 - b.price / b.regular_price) * 100)}%</em>` : ""}</span></span></span>
          <input type="checkbox" value="${b.product_id}">`;
        if (b.image_url) l.querySelector("img").src = b.image_url;
        l.querySelector(".bump-n").textContent = b.title;
        const d = l.querySelector(".bump-d"); if (b.description) d.textContent = b.description; else d.remove();
        const cb = l.querySelector("input");
        cb.addEventListener("change", () => {
          l.classList.toggle("on", cb.checked);
          l.querySelector(".bump-cta").textContent = cb.checked ? "Adicionado ao teu pedido" : "Sim! Quero adicionar ao meu pedido";
          updateTotal();
        });
        bumpsBox.appendChild(l);
      });
    }
    app.replaceChildren(node);
    document.title = c.title + " · Checkout seguro";
    if (data.coupons) setupCoupon();

    const form = app.querySelector("form");
    const buyer = store.get(BUYER) || {};
    for (const k of ["name", "phone", "email"]) if (buyer[k] && form.elements[k]) form.elements[k].value = k === "phone" ? fmtPhone(buyer[k]) : buyer[k];
    form.elements.phone.addEventListener("input", (e) => { e.target.value = fmtPhone(e.target.value); });
    form.querySelectorAll("input").forEach((i) => i.addEventListener("input", () => i.closest(".field") && i.closest(".field").classList.remove("bad")));
    form.addEventListener("submit", submit);
    updateTotal();
    if (window.MidasTrack) window.MidasTrack.track("PageView");
    track("InitiateCheckout", data.product.price);
  }

  function fmtPhone(v) {
    let d = String(v).replace(/\D/g, "");
    if (d.startsWith("244") && d.length > 9) d = d.slice(3);
    d = d.slice(0, 9);
    return d.replace(/^(\d{3})(\d{0,3})(\d{0,3}).*/, (m, a, b, c) => [a, b, c].filter(Boolean).join(" "));
  }

  function chosenBumps() {
    return [...app.querySelectorAll(".bump input:checked")].map((i) => Number(i.value));
  }
  function subtotal() {
    const ids = chosenBumps();
    return data.product.price + data.bumps.filter((b) => ids.includes(b.product_id)).reduce((s, b) => s + b.price, 0);
  }
  function updateTotal() {
    const t = subtotal();
    const el = app.querySelector('[data-el="total"]');
    const dl = app.querySelector('[data-el="discountLine"]');
    if (coupon.code && coupon.discount) {
      // o desconto em % muda com os bumps: recalcula no servidor
      if (coupon.kindPct && !updateTotal._busy) { updateTotal._busy = true; applyCoupon(coupon.code, true).finally(() => { updateTotal._busy = false; }); }
      if (el) el.innerHTML = `<s>${kz(t)}</s> ${kz(t - coupon.discount)}`;
      if (dl) { dl.hidden = false; dl.textContent = `Cupão ${coupon.code}: − ${kz(coupon.discount)}`; }
    } else {
      if (el) el.textContent = kz(t);
      if (dl) dl.hidden = true;
    }
  }
  function setupCoupon() {
    const box = app.querySelector('[data-el="couponBox"]');
    box.hidden = false;
    const open = $(box, "couponOpen"), row = $(box, "couponRow"), inp = $(box, "couponIn");
    open.addEventListener("click", () => { open.hidden = true; row.hidden = false; inp.focus(); });
    $(box, "couponApply").addEventListener("click", () => applyCoupon(inp.value));
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(inp.value); } });
    const pre = params.get("cupom") || params.get("cupao") || params.get("coupon");
    if (pre) { open.hidden = true; row.hidden = false; inp.value = pre.toUpperCase(); applyCoupon(pre); }
  }
  async function applyCoupon(code, quiet) {
    const msg = app.querySelector('[data-el="couponMsg"]');
    code = String(code || "").trim();
    if (!code) { coupon = { code: "", discount: 0 }; updateTotal(); return; }
    try {
      const r = await api("a=coupon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, code, bumps: chosenBumps() }) });
      coupon = { code: r.code, discount: r.discount, label: r.label, kindPct: /%/.test(r.label || "") };
      msg.className = "coupon-msg ok"; msg.textContent = `✓ Cupão ${r.code} aplicado: poupas ${kz(r.discount)}`;
    } catch (x) {
      coupon = { code: "", discount: 0 };
      if (!quiet) { msg.className = "coupon-msg bad"; msg.textContent = x.message; }
    }
    const el = app.querySelector('[data-el="total"]');
    const t = subtotal();
    if (el) el.innerHTML = coupon.discount ? `<s>${kz(t)}</s> ${kz(t - coupon.discount)}` : kz(t);
    const dl = app.querySelector('[data-el="discountLine"]');
    if (dl) { dl.hidden = !coupon.discount; dl.textContent = coupon.discount ? `Cupão ${coupon.code}: − ${kz(coupon.discount)}` : ""; }
  }

  function markBad(input, msg) {
    const f = input.closest(".field"); f.classList.add("bad"); f.querySelector(".err").textContent = msg;
  }

  function ripple(btn, e) {
    const r = btn.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const x = (e && e.clientX ? e.clientX : r.left + r.width / 2) - r.left - size / 2;
    const y = (e && e.clientY ? e.clientY : r.top + r.height / 2) - r.top - size / 2;
    const s = document.createElement("span");
    s.className = "ripple"; s.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
    btn.appendChild(s); setTimeout(() => s.remove(), 700);
  }

  let lastPointer = null;
  document.addEventListener("pointerdown", (e) => { lastPointer = e; }, true);

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector(".cta");
    const err = form.querySelector('[data-el="formErr"]');
    err.textContent = "";
    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.replace(/\D/g, "");
    const email = form.elements.email ? form.elements.email.value.trim() : "";
    let bad = null;
    if (name.split(/\s+/).length < 2 || name.length < 5) { markBad(form.elements.name, "Escreve o nome e o apelido."); bad = bad || form.elements.name; }
    if (!/^9\d{8}$/.test(phone)) { markBad(form.elements.phone, "O número tem 9 dígitos e começa por 9."); bad = bad || form.elements.phone; }
    if (form.elements.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { markBad(form.elements.email, "Confirma o e-mail: é para lá que enviamos o acesso."); bad = bad || form.elements.email; }
    if (bad) { bad.focus(); return; }
    if (btn.classList.contains("busy")) return;
    ripple(btn, lastPointer);
    btn.classList.add("busy");
    try {
      const o = await api("a=order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, name, phone, email, bumps: chosenBumps(), coupon: coupon.code, utm, ref: affRef, tracking: window.MidasTrack ? window.MidasTrack.tracking() : {} }) });
      store.set(BUYER, { name, phone, email });
      store.set(KEY, { id: o.id, t: o.token });
      order = o;
      track("GerouReferencia", o.total, { eventID: "ref_" + o.id, custom: true });
      setTimeout(() => { renderPay(); window.scrollTo({ top: 0, behavior: "smooth" }); }, 280);
    } catch (x) {
      err.textContent = x.message;
      btn.classList.remove("busy");
    }
  }

  // ---------- Pagamento ----------
  function renderPay() {
    const node = document.getElementById("tpl-pay").content.cloneNode(true);
    $(node, "entity").textContent = order.entity;
    $(node, "reference").textContent = String(order.reference).replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
    $(node, "amount").textContent = kz(order.total);
    const exp = new Date(order.expires_at);
    const hrs = Math.max(0, Math.round((exp - Date.now()) / 36e5));
    const d = exp.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" });
    const h = exp.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
    $(node, "valid").innerHTML = `⏳ Esta referência é válida até ${d} às ${h} (<b>faltam ${hrs}h</b>).`;
    $(node, "orderId").textContent = order.id;
    app.replaceChildren(node);
    document.title = "Pagamento por Referência";
    if (order.auto && order.status !== "review" && order.status !== "paid" && order.status !== "cancelled") {
      app.querySelector('[data-el="autoArea"]').hidden = false;
      const up = app.querySelector('[data-el="uploadArea"]');
      up.querySelector(".next").textContent = "Já pagaste e não confirmou passados alguns minutos? Envia o comprovativo:";
      up.classList.add("quiet");
      poll();
    }

    const copies = { entity: order.entity, reference: order.reference, amount: String(order.total) };
    app.querySelectorAll(".copy").forEach((b) => b.addEventListener("click", async () => {
      const v = copies[b.dataset.copy];
      try { await navigator.clipboard.writeText(v); }
      catch (_) { const t = document.createElement("textarea"); t.value = v; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
      b.classList.add("done"); toast("Copiado: " + v); setTimeout(() => b.classList.remove("done"), 1600);
    }));
    app.querySelector('[data-el="file"]').addEventListener("change", (e) => e.target.files[0] && upload(e.target.files[0]));
    app.querySelector('[data-el="newOrder"]').addEventListener("click", () => { store.del(KEY); order = null; history.replaceState(null, "", location.pathname); renderForm(); window.scrollTo(0, 0); });
    if (order.status === "review" || order.status === "paid") showDone(false);
    if (order.status === "cancelled") {
      app.querySelector('[data-el="uploadArea"]').innerHTML = `<p class="next">Este pedido foi cancelado. Faz um pedido novo para continuar.</p>`;
    }
  }

  async function shrink(file) {
    if (!/^image\//.test(file.type) || file.type === "image/gif") return file;
    if (file.size < 900 * 1024 && file.type !== "image/heic") return file;
    try {
      const bmp = await createImageBitmap(file);
      const max = 1800, sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * sc); cv.height = Math.round(bmp.height * sc);
      cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
      return await new Promise((res) => cv.toBlob((b) => res(b || file), "image/jpeg", 0.82));
    } catch (_) { return file; }
  }

  function upload(file) {
    const drop = app.querySelector('[data-el="drop"]');
    const bar = app.querySelector('[data-el="bar"]');
    const err = app.querySelector('[data-el="upErr"]');
    err.textContent = "";
    if (!/^image\/|application\/pdf/.test(file.type)) { err.textContent = "Envia uma foto, captura de ecrã ou PDF."; return; }
    drop.classList.add("busy");
    drop.querySelector("b").textContent = "A enviar…";
    shrink(file).then((blob) => {
      if (blob.size > 4 * 1024 * 1024) throw new Error("O ficheiro tem mais de 4 MB. Envia uma captura de ecrã.");
      return new Promise((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open("POST", `/api/p?a=proof&id=${encodeURIComponent(order.id)}&t=${encodeURIComponent(order.token)}`);
        x.setRequestHeader("Content-Type", blob.type || file.type);
        x.upload.onprogress = (e) => { if (e.lengthComputable) bar.style.width = Math.round((e.loaded / e.total) * 100) + "%"; };
        x.onload = () => {
          let j = {}; try { j = JSON.parse(x.responseText); } catch (_) {}
          x.status < 300 ? resolve(j) : reject(new Error(j.error || "Não foi possível enviar. Tenta novamente."));
        };
        x.onerror = () => reject(new Error("Sem ligação. Verifica a internet e tenta novamente."));
        x.send(blob);
      });
    }).then((j) => {
      order.status = "review";
      order.redirect = j.redirect || "";
      track("AddPaymentInfo", order.total, { eventID: "api_" + order.id });
      showDone(true);
    }).catch((x) => {
      err.textContent = x.message;
      drop.classList.remove("busy"); bar.style.width = "0";
      drop.querySelector("b").textContent = "Enviar comprovativo";
    });
  }

  // Pagamento automático: pergunta o estado a cada 6 s enquanto a página está aberta
  function poll() {
    clearTimeout(poll._t);
    poll._t = setTimeout(async () => {
      if (!order || order.status === "paid") return;
      try {
        const o = await api(`a=order&id=${encodeURIComponent(order.id)}&t=${encodeURIComponent(order.token)}`);
        if (o.status === "paid") {
          order.status = "paid";
          app.querySelector('[data-el="autoArea"]').hidden = true;
          track("Purchase", order.total, { eventID: "pur_" + order.id });
          showDone(true);
          return;
        }
      } catch (_) {}
      if (document.visibilityState === "visible") poll(); else document.addEventListener("visibilitychange", poll, { once: true });
    }, 6000);
  }

  function showDone(fresh) {
    const auto = app.querySelector('[data-el="autoArea"]');
    if (auto) auto.hidden = true;
    app.querySelector('[data-el="uploadArea"]').hidden = true;
    const done = app.querySelector('[data-el="done"]');
    done.hidden = false;
    if (order.status === "paid") {
      done.querySelector("h2").textContent = "Pagamento confirmado!";
      app.querySelector('[data-el="doneText"]').textContent = "O acesso foi enviado para o teu e-mail.";
    }
    const target = order.redirect === "none" ? "" : order.redirect || (data && data.config.redirect_url) || "";
    if (target) {
      const url = target + (target.includes("?") ? "&" : "?") + new URLSearchParams(utm).toString();
      const btn = app.querySelector('[data-el="nextBtn"]');
      btn.href = url.replace(/[?&]$/, ""); btn.hidden = false;
      if (fresh) setTimeout(() => { location.href = btn.href; }, 2600);
    }
    if (fresh) store.del(KEY);
  }

  // ---------- Arranque ----------
  async function start() {
    if (!slug) { app.innerHTML = `<div class="empty"><h1>Checkout não encontrado</h1><p>Confirma o link que recebeste.</p></div>`; return; }
    try {
      data = await api("a=checkout&slug=" + encodeURIComponent(slug));
    } catch (x) {
      app.innerHTML = `<div class="empty"><h1>Este checkout não está disponível</h1><p></p></div>`;
      app.querySelector("p").textContent = x.message;
      return;
    }
    if (data.config.footer_note) document.getElementById("footNote").textContent = data.config.footer_note;
    if (data.seller && data.seller.name) {
      const fs = document.getElementById("footSeller");
      fs.hidden = false;
      fs.innerHTML = "Vendido por <b></b>" + (data.seller.whatsapp ? ` · <a target="_blank" rel="noopener">Suporte no WhatsApp</a>` : "");
      fs.querySelector("b").textContent = data.seller.name;
      if (data.seller.whatsapp) fs.querySelector("a").href = "https://wa.me/244" + data.seller.whatsapp.replace(/^244/, "");
    }
    if (data.config.accent) document.documentElement.style.setProperty("--accent", data.config.accent);
    loadPixels(data.pixels);
    const ref = params.get("o") && params.get("t") ? { id: params.get("o"), t: params.get("t") } : store.get(KEY);
    if (ref && ref.id) {
      try {
        const o = await api(`a=order&id=${encodeURIComponent(ref.id)}&t=${encodeURIComponent(ref.t)}`);
        if (["pending", "review"].includes(o.status) || (o.status === "expired" && params.get("o"))) {
          order = o; store.set(KEY, ref); renderPay(); return;
        }
        store.del(KEY);
      } catch (_) { store.del(KEY); }
    }
    renderForm();
  }
  start();
})();
