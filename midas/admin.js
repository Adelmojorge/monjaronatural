(() => {
  "use strict";
  const root = document.getElementById("root");

  // ---------- utilitários ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const fmtPhone = (p) => String(p || "").replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
  const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const when = (d) => {
    if (!d) return "";
    const t = new Date(d), s = (Date.now() - t) / 1000;
    if (s < 60) return "agora mesmo";
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    if (s < 172800) return "ontem, " + t.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
    return t.toLocaleDateString("pt-PT", { day: "2-digit", month: "short" }) + ", " + t.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
  };
  const fullDate = (d) => d ? new Date(d).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
  const STATUS = {
    review: ["Comprovativo enviado", "s-review"],
    pending: ["Aguarda pagamento", "s-pending"],
    paid: ["Paga", "s-paid"],
    cancelled: ["Cancelada", "s-cancelled"],
    expired: ["Expirada", "s-expired"],
  };
  const pill = (s) => `<span class="pill ${STATUS[s] ? STATUS[s][1] : ""}">${STATUS[s] ? STATUS[s][0] : esc(s)}</span>`;
  const origin = location.origin;

  function toast(msg, err) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.className = "toast show" + (err ? " err" : "");
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.className = "toast"), 2600);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); } catch (_) { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
    toast("Copiado");
  }

  async function api(action, body, extra = "") {
    const opt = body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    const r = await fetch(`/api/admin?a=${action}${extra}`, { credentials: "same-origin", ...opt });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && action !== "login") { showLogin(); throw new Error(j.error || "Sessão terminada."); }
    if (!r.ok) throw new Error(j.error || "Algo falhou. Tenta novamente.");
    return j;
  }
  async function uploadImage(file) {
    if (file.size > 4 * 1024 * 1024) throw new Error("A imagem tem mais de 4 MB.");
    const r = await fetch("/api/admin?a=upload", { method: "POST", headers: { "Content-Type": file.type }, body: file, credentials: "same-origin" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Não foi possível enviar a imagem.");
    return j.url;
  }

  // ---------- ícones ----------
  const P = {
    dash: "M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z",
    sales: "M18 17H6v-2h12v2zm0-4H6v-2h12v2zm0-4H6V7h12v2zM3 22l1.5-1.5L6 22l1.5-1.5L9 22l1.5-1.5L12 22l1.5-1.5L15 22l1.5-1.5L18 22l1.5-1.5L21 22V2l-1.5 1.5L18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2 4.5 3.5 3 2v20z",
    rec: "M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
    prod: "M20 7l-8-4-8 4v10l8 4 8-4V7zm-8-1.8L16.9 7.6 12 10 7.1 7.6 12 5.2zM6 9.2l5 2.5v6.6l-5-2.5V9.2zm7 9.1v-6.6l5-2.5v6.6l-5 2.5z",
    cart: "M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7.2 14.8 8.1 13h7.4a2 2 0 0 0 1.8-1l3.6-6.5L19.2 4 15.5 11H8.5L4.3 2H1v2h2l3.6 7.6L5.2 14A2 2 0 0 0 7 17h12v-2H7.4l-.2-.2z",
    track: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.9 3A9 9 0 0 0 13 3.1V1h-2v2.1A9 9 0 0 0 3.1 11H1v2h2.1a9 9 0 0 0 7.9 7.9V23h2v-2.1a9 9 0 0 0 7.9-7.9H23v-2h-2.1zM12 19a7 7 0 1 1 0-14 7 7 0 0 1 0 14z",
    hook: "M3.9 12a3.1 3.1 0 0 1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7A3.1 3.1 0 0 1 3.9 12zM8 13h8v-2H8v2zm9-6h-4v1.9h4a3.1 3.1 0 0 1 0 6.2h-4V17h4a5 5 0 0 0 0-10z",
    gear: "M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.7 7.7 0 0 0-1.7-1L15 3h-4l-.4 2.7c-.6.3-1.2.6-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5-2.2-1.8zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z",
    more: "M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
    wa: "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.1.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1.9 2 1.2 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.2 1.3z",
    mail: "M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z",
    search: "M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z",
    plus: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
    out: "M10 17l1.4-1.4L8.8 13H20v-2H8.8l2.6-2.6L10 7l-5 5 5 5zM4 5h8V3H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8v-2H4V5z",
    open: "M14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3h-7zm5 16H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7z",
    crown: "M5 16 3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z",
    chart: "M5 9.2h3V19H5V9.2zM10.6 5h2.8v14h-2.8V5zm5.6 8H19v6h-2.8v-6z",
    people: "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.2.8 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z",
    down: "M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z",
    shield: "M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.6-4.6 1.4 1.4-6 6z",
  };
  const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;

  const NAV = [
    ["painel", "Painel", "dash"], ["vendas", "Vendas", "sales"], ["jornada", "Jornada", "crown"], ["recuperacao", "Recuperação", "rec"], ["produtos", "Produtos", "prod"], ["afiliados", "Afiliados", "people"],
    ["campanhas", "Campanhas", "chart"], ["checkouts", "Checkouts", "cart"], ["rastreamento", "Rastreamento", "track"], ["webhooks", "Webhooks", "hook"], ["definicoes", "Definições", "gear"],
  ];
  const TABS = ["painel", "vendas", "jornada", "recuperacao"];
  let reviewCount = 0;
  let cache = {};

  // ---------- Entrar ----------
  let storyTimer = null;
  function showLogin() {
    const S = window.MidasStory;
    clearTimeout(storyTimer);
    root.innerHTML = `
      <div class="story" id="story">
        <div class="scenes">${S.SCENES.map((sc, i) => `<div class="scene" data-i="${i}">${sc.svg}</div>`).join("")}</div>
        <div class="story-shade"></div>
        <div class="story-bars" aria-hidden="true">${S.SCENES.map(() => `<span><i></i></span>`).join("")}</div>
        <div class="story-text" aria-live="polite"><p class="ch"></p><h2 class="st"></h2><p class="ss"></p></div>
        <button type="button" class="story-nav prev" aria-label="Cena anterior"></button>
        <button type="button" class="story-nav next" aria-label="Cena seguinte"></button>
        <form class="story-login" id="loginForm">
          <div class="brand-row">${S.MARK(42, "lg")}<b>MidasPay</b></div>
          <input type="password" name="password" placeholder="Palavra-passe" autocomplete="current-password" required aria-label="Palavra-passe">
          <button class="btn gold" type="submit">Entrar no reino</button>
          <div class="err" id="loginErr" role="alert"></div>
          <button type="button" class="forgot" id="forgotBtn">Esqueci a palavra-passe</button>
          <button type="button" class="install-btn" data-act="install" hidden>${ic("down")} Instalar a app MidasPay</button>
        </form>
      </div>`;
    const story = document.getElementById("story");
    let cur = -1;
    const show = (i) => {
      const n = S.SCENES.length;
      i = (i + n) % n;
      cur = i;
      story.querySelectorAll(".scene").forEach((el, k) => el.classList.toggle("on", k === i));
      story.querySelectorAll(".story-bars span").forEach((el, k) => { el.className = k < i ? "done" : k === i ? "now" : ""; });
      const t = story.querySelector(".story-text");
      t.classList.remove("txt-in"); void t.offsetWidth; t.classList.add("txt-in");
      const form = document.getElementById("loginForm");
      if (form && innerWidth < 900) t.style.bottom = (form.offsetHeight + 34) + "px"; else t.style.bottom = "";
      t.querySelector(".ch").textContent = S.SCENES[i].ch;
      t.querySelector(".st").textContent = S.SCENES[i].t;
      t.querySelector(".ss").textContent = S.SCENES[i].s;
      clearTimeout(storyTimer);
      storyTimer = setTimeout(() => { if (document.getElementById("story")) show(cur + 1); }, 6500);
    };
    story.querySelector(".prev").addEventListener("click", () => show(cur - 1));
    story.querySelector(".next").addEventListener("click", () => show(cur + 1));
    show(0);
    updateInstallButtons();
    const resetToken = new URLSearchParams(location.search).get("reset");
    const lf = document.getElementById("loginForm");
    const brand = lf.querySelector(".brand-row").outerHTML;
    const forgotView = () => {
      lf.innerHTML = `${brand}
        <p class="note">Vamos enviar um link para o e-mail de notificações do painel. Com ele crias uma palavra-passe nova.</p>
        <button class="btn gold" type="button" id="sendReset">Enviar link de recuperação</button>
        <div class="err" id="loginErr" role="alert"></div>
        <button type="button" class="forgot" id="backLogin">Voltar a entrar</button>`;
      lf.querySelector("#backLogin").onclick = () => { clearTimeout(storyTimer); showLogin(); };
      lf.querySelector("#sendReset").onclick = async (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = "A enviar…";
        try {
          const r = await api("reset_request", {});
          lf.querySelector(".note").innerHTML = `Enviámos o link para <b>${esc(r.to)}</b>. Abre o e-mail neste aparelho; o link vale 30 minutos. Não chegou? Vê a pasta de spam.`;
          b.remove();
        } catch (x) { lf.querySelector("#loginErr").textContent = x.message; b.disabled = false; b.textContent = "Enviar link de recuperação"; }
      };
      if (innerWidth < 900) story.querySelector(".story-text").style.bottom = (lf.offsetHeight + 34) + "px";
    };
    const resetView = () => {
      lf.innerHTML = `${brand}
        <p class="note">Cria a tua nova palavra-passe: 10 ou mais caracteres, com maiúsculas, números ou símbolos.</p>
        <input type="password" name="p1" placeholder="Nova palavra-passe" autocomplete="new-password" required minlength="10" aria-label="Nova palavra-passe">
        <input type="password" name="p2" placeholder="Repete a nova palavra-passe" autocomplete="new-password" required minlength="10" aria-label="Repete a nova palavra-passe" style="margin-top:10px">
        <button class="btn gold" type="submit">Guardar e entrar</button>
        <div class="err" id="loginErr" role="alert"></div>`;
      lf.onsubmit = async (e) => {
        e.preventDefault();
        const err = lf.querySelector("#loginErr"), btn = lf.querySelector('button[type="submit"]');
        if (lf.p1.value !== lf.p2.value) { err.textContent = "As duas palavras-passe não são iguais."; return; }
        btn.disabled = true; btn.textContent = "A guardar…";
        try {
          await api("reset_confirm", { token: resetToken, password: lf.p1.value });
          history.replaceState(null, "", "/midas"); clearTimeout(storyTimer); shell(); route(); toast("Palavra-passe nova guardada");
        } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = "Guardar e entrar"; }
      };
      if (innerWidth < 900) story.querySelector(".story-text").style.bottom = (lf.offsetHeight + 34) + "px";
    };
    document.getElementById("forgotBtn").onclick = forgotView;
    if (resetToken) { resetView(); return; }
    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "A abrir os portões…";
      try { await api("login", { password: e.target.password.value }); clearTimeout(storyTimer); shell(); route(); }
      catch (x) { document.getElementById("loginErr").textContent = x.message; btn.disabled = false; btn.textContent = "Entrar no reino"; }
    });
  }

  // ---------- Estrutura ----------
  function shell() {
    root.innerHTML = `
      <aside class="side">
        <div class="brand"><img src="/midas/logo-dark.svg" alt="MidasPay"></div>
        <nav class="nav" id="nav"></nav>
        <a class="jmini" href="#/jornada" id="jminiSide"></a>
        <button class="out" data-act="logout">Sair</button>
      </aside>
      <main class="main">
        <div class="mtop"><img src="/midas/logo-dark.svg" alt="MidasPay"><button data-act="logout">Sair</button></div>
        <div id="view"></div>
      </main>
      <a class="jstrip" href="#/jornada" id="jminiMob" aria-label="A tua jornada"></a>
      <nav class="tabbar" id="tabbar"></nav>`;
    paintNav();
    loadJourney();
  }

  // ---------- Jornada de Midas (barra global + celebrações) ----------
  let journey = null;
  async function loadJourney(celebrate = true) {
    try { journey = await api("journey"); } catch (_) { return; }
    paintJourney();
    if (celebrate) checkMilestones();
  }
  function paintJourney() {
    if (!journey) return;
    const S = window.MidasStory, p = S.progress(journey.total);
    const pct = Math.round(p.pct * 100);
    const label = p.next ? `Rumo a ${p.next.name}` : "Lenda do Pactolo alcançada";
    const side = document.getElementById("jminiSide"), mob = document.getElementById("jminiMob");
    if (side) side.innerHTML = `<span class="jm-k">${ic("crown")} ${esc(label)}</span><span class="jm-bar"><i style="width:${p.next ? pct : 100}%"></i></span><span class="jm-v">${kz(journey.total)}${p.next ? ` <em>/ ${p.next.short}</em>` : ""}</span>`;
    if (mob) mob.innerHTML = `<span class="js-bar"><i style="width:${p.next ? pct : 100}%"></i></span><span class="js-t">${p.next ? `${pct}% · ${esc(p.next.name)} · faltam ${kz(p.remaining)}` : "És lenda: 25 milhões alcançados"}</span>`;
  }
  function checkMilestones() {
    const S = window.MidasStory;
    const reached = S.MILESTONES.filter((m) => journey.total >= m.value);
    const fresh = reached.filter((m) => !journey.seen.includes(m.id));
    if (!fresh.length) return;
    const m = fresh[fresh.length - 1];
    celebrate(m);
    api("journey_seen", { ids: reached.map((x) => x.id) }).catch(() => {});
    journey.seen = reached.map((x) => x.id);
  }
  function celebrate(m) {
    const S = window.MidasStory;
    const bg = document.createElement("div");
    bg.className = "celebrate";
    bg.innerHTML = `<div class="cel-rays"></div><div class="cel-box" role="dialog" aria-label="${esc(m.name)}">
      <p class="cel-ch">${esc(m.ch)} desbloqueado</p>
      <div class="cel-plaque">${S.plaque(m, { owner: (cache.settings && cache.settings.business_name) || "", uid: "cel" })}</div>
      <h2>${esc(m.name)}</h2>
      <p class="cel-story">${esc(m.story)}</p>
      <div class="row" style="justify-content:center"><button class="btn sm" data-dl="${m.id}">${ic("down")} Guardar a placa</button><button class="btn gold" data-act="celClose">Continuar a jornada</button></div>
    </div>`;
    document.body.appendChild(bg);
    coinBurst(innerWidth / 2, innerHeight / 2, 34);
    bg.addEventListener("click", (e) => { if (e.target.closest('[data-act="celClose"]')) bg.remove(); });
  }
  function coinBurst(x, y, n = 16) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < n; i++) {
      const c = document.createElement("span");
      c.className = "coin-fx";
      const ang = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 180;
      c.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist - 120}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 120}ms`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 1500);
    }
  }
  async function downloadPlaque(id) {
    const S = window.MidasStory, m = S.MILESTONES.find((x) => x.id === id);
    const svg = S.plaque(m, { owner: (cache.settings && cache.settings.business_name) || "", uid: "dl" });
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await new Promise((r, j) => { img.onload = r; img.onerror = j; });
    const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 1600;
    cv.getContext("2d").drawImage(img, 0, 0, 1200, 1600);
    const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = `midas-${m.id}.png`; a.click();
  }
  function paintNav() {
    const cur = (location.hash.slice(2).split("/")[0]) || "painel";
    const nav = document.getElementById("nav");
    if (!nav) return;
    nav.innerHTML = NAV.map(([k, l, i]) => `<a href="#/${k}" class="${cur === k ? "on" : ""}">${ic(i)}${l}${k === "vendas" && reviewCount ? `<span class="badge">${reviewCount}</span>` : ""}</a>`).join("");
    document.getElementById("tabbar").innerHTML = TABS.map((k) => {
      const [, l, i] = NAV.find((n) => n[0] === k);
      return `<a href="#/${k}" class="${cur === k ? "on" : ""}">${ic(i)}${l === "Recuperação" ? "Recuperar" : l}${k === "vendas" && reviewCount ? `<span class="dot">${reviewCount}</span>` : ""}</a>`;
    }).join("") + `<button data-act="more" class="${TABS.includes(cur) ? "" : "on"}">${ic("more")}Mais</button>`;
  }
  const view = () => document.getElementById("view");
  const top = (title, sub, right = "") => `<div class="top"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${right}</div>`;

  async function refreshBadge() {
    try { const s = await api("orders", undefined, "&status=review"); reviewCount = (s.counts && s.counts.review) || 0; paintNav(); } catch (_) {}
  }

  // ---------- Rotas ----------
  async function route() {
    const [page, arg] = location.hash.slice(2).split("/");
    paintNav();
    document.querySelectorAll(".sheet-bg").forEach((n) => n.remove());
    const v = view();
    if (!v) return;
    v.innerHTML = `<div class="loading">A carregar…</div>`;
    try {
      switch (page || "painel") {
        case "painel": await pageDash(); break;
        case "vendas": await pageOrders(arg); break;
        case "recuperacao": await pageRecovery(); break;
        case "produtos": await pageProducts(); break;
        case "checkouts": await pageCheckouts(); break;
        case "rastreamento": await pageTracking(); break;
        case "campanhas": await pageCampaigns(); break;
        case "webhooks": await pageHooks(); break;
        case "definicoes": await pageSettings(); break;
        case "jornada": await pageJourney(); break;
        case "afiliados": await pageAffiliates(); break;
        default: location.hash = "#/painel";
      }
    } catch (x) {
      if (document.getElementById("view")) v.innerHTML = `<div class="card empty"><b>Não foi possível carregar</b>${esc(x.message)}</div>`;
    }
    window.scrollTo(0, 0);
  }

  // ---------- Painel ----------
  let period = 30;
  const ORACLE = [
    "O rio não para: cada referência gerada é ouro a caminho.",
    "Midas não esperou pelo ouro. Tocou. Hoje, toca no teu próximo cliente.",
    "Um comprovativo por confirmar é ouro parado. Confirma e deixa-o correr.",
    "Os que ficaram a meio também são ouro: a Recuperação está à tua espera.",
    "Cada venda é um toque. Cada toque, um passo para a próxima placa.",
    "O Pactolo começou como um fio de água. Hoje corre sobre areias de ouro.",
    "Reis não contam moedas. Contam clientes satisfeitos.",
  ];
  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? "Ainda acordado, Midas?" : h < 12 ? "Bom dia, Midas." : h < 19 ? "Boa tarde, Midas." : "Boa noite, Midas.";
  }
  async function pageDash() {
    const [s, h, st] = await Promise.all([api("stats", undefined, `&days=${period}`), api("health"), cache.settings ? Promise.resolve(cache.settings) : api("settings")]);
    cache.settings = st;
    const by = s.by;
    const totalOrders = Object.values(by).reduce((t, x) => t + x.n, 0);
    const conv = totalOrders ? Math.round((by.paid.n / totalOrders) * 100) : 0;
    const ticket = by.paid.n ? by.paid.v / by.paid.n : 0;
    reviewCount = by.review.n; paintNav();
    const needsSetup = !h.db || !h.resend || !h.notify_email;
    const oracle = ORACLE[new Date().getDate() % ORACLE.length];
    view().innerHTML = top(greeting(), esc(oracle), `<div class="periods">${[[1, "Hoje"], [7, "7 dias"], [30, "30 dias"], [90, "90 dias"]].map(([d, l]) => `<button data-period="${d}" class="${period === d ? "on" : ""}">${l}</button>`).join("")}</div>`) + `
      ${needsSetup ? setupCard(h) : ""}
      ${h.pw_strength < 3 ? `<section class="card setup" style="margin-bottom:14px"><h2>${ic("shield")} Protege o teu reino</h2><p class="small" style="margin:0">A palavra-passe do painel é fraca. Em Definições → Segurança, muda-a para uma com 14 ou mais caracteres, com maiúsculas, números e símbolos.</p></section>` : ""}
      <div class="grid" style="margin-bottom:14px">
        <section class="card hero">
          <span class="lab">Ouro forjado ${period === 1 ? "hoje" : `nos últimos ${period} dias`}</span>
          <span class="foil">${kz(by.paid.v)}</span>
          <span class="sub"><b>${by.paid.n}</b> ${by.paid.n === 1 ? "toque de ouro" : "toques de ouro"} · ticket médio <b>${kz(ticket)}</b> · conversão <b>${conv}%</b></span>
        </section>
      </div>
      <div class="grid g4" style="margin-bottom:14px">
        ${stat("review", "Por confirmar", by.review, "--c:var(--gold)", by.review.n > 0, by.review.n ? `${kz(by.review.v)} à espera do teu toque` : "")}
        ${stat("pending", "Aguardam pagamento", by.pending, "--c:#B7791F")}
        ${stat("paid", "Pagas", by.paid, "--c:var(--paid)")}
        ${stat("cancelled", "Canceladas", { n: by.cancelled.n + by.expired.n, v: by.cancelled.v + by.expired.v }, "--c:var(--cancel)", false, `${by.expired.n} expiradas`)}
      </div>
      <div class="grid g2 stack">
        <section class="card chart-card"><h2>O tesouro por dia <small>${s.visits} visitas aos checkouts</small></h2>${chart(s.series)}<div class="chart-tip" id="chartTip" hidden></div></section>
        <section class="card"><h2>Últimos pedidos</h2>
          <div class="list">${s.recent.length ? s.recent.map(orderRow).join("") : `<div class="empty"><b>O reino aguarda o primeiro toque</b>Partilha o link de um checkout para começar a vender.</div>`}</div>
          ${s.recent.length ? `<a class="btn sm" href="#/vendas" style="margin-top:10px">Ver todas as vendas</a>` : ""}
        </section>
      </div>
      ${s.top.length ? `<section class="card" style="margin-top:14px"><h2>Produtos que mais faturam</h2><div class="list">${s.top.map((t) => `<div class="li" style="cursor:default"><div class="t"><b>${esc(t.name)}</b><span>${t.n} ${t.n === 1 ? "venda" : "vendas"}</span></div><div class="r"><b>${kz(t.v)}</b></div></div>`).join("")}</div></section>` : ""}
      <div id="journeyCard" style="margin-top:14px"></div>`;
    bindChart();
    await loadJourney(true);
    paintJourneyCard();
  }

  function journeyTrack(total) {
    const S = window.MidasStory, pos = S.trackPos(total), n = S.MILESTONES.length;
    return `<div class="track" role="img" aria-label="Progresso da jornada">
      <div class="track-line"><i style="width:${(pos * 100).toFixed(2)}%"></i></div>
      ${S.MILESTONES.map((m, i) => `<span class="track-m ${total >= m.value ? "got" : ""}" style="left:${(((i + 1) / n) * 100).toFixed(2)}%"><b>${m.tag}</b></span>`).join("")}
      <span class="track-zero">0</span>
    </div>`;
  }
  function paintJourneyCard() {
    const box = document.getElementById("journeyCard");
    if (!box || !journey) return;
    const S = window.MidasStory, p = S.progress(journey.total);
    box.innerHTML = `<section class="card jcard">
      <div class="row"><div class="sp"><span class="jc-k">A Jornada de Midas</span><h2 style="margin:2px 0 0">${p.next ? `${esc(p.next.ch)}: ${esc(p.next.name)}` : "Lenda completa"}</h2></div><a class="btn sm" href="#/jornada">Ver a jornada</a></div>
      ${journeyTrack(journey.total)}
      <p class="jc-msg">${p.next ? (p.pct >= .8 ? `Estás quase lá: faltam só <b>${kz(p.remaining)}</b> para ${esc(p.next.name)}.` : `Já forjaste <b>${kz(journey.total)}</b>. Faltam <b>${kz(p.remaining)}</b> para ${esc(p.next.name)}.`) : "Alcançaste as Areias do Pactolo. O teu ouro corre como um rio."}</p>
    </section>`;
  }

  async function pageJourney() {
    if (!cache.settings) cache.settings = await api("settings");
    await loadJourney(false);
    const S = window.MidasStory, j = journey, p = S.progress(j.total);
    const owner = cache.settings.business_name || "";
    view().innerHTML = top("A Jornada de Midas", "Do primeiro toque às areias de ouro do Pactolo") + `
      <section class="card hero" style="margin-bottom:14px">
        <span class="lab">Ouro forjado desde o início</span>
        <span class="foil">${kz(j.total)}</span>
        <span class="sub"><b>${j.sales}</b> ${j.sales === 1 ? "venda paga" : "vendas pagas"} · melhor dia <b>${kz(j.best_day)}</b> · hoje <b>${kz(j.today)}</b></span>
        <div class="hero-track">${journeyTrack(j.total)}</div>
      </section>
      <div class="chapters">${S.MILESTONES.map((m, i) => {
        const got = j.total >= m.value, isNext = p.next && p.next.id === m.id;
        const prev = i ? S.MILESTONES[i - 1].value : 0;
        const pct = got ? 100 : isNext ? Math.round(p.pct * 100) : 0;
        return `<article class="chapter ${got ? "got" : ""} ${isNext ? "next" : ""}">
          <div class="ch-plaque ${got ? "" : "locked"}">${S.plaque(m, { owner, uid: "j" + i })}${got ? "" : `<span class="lock">${ic("shield")}</span>`}</div>
          <div class="ch-body">
            <span class="ch-k">${esc(m.ch)} · ${m.short} Kz</span>
            <h3>${esc(m.name)}</h3>
            <p>${esc(m.story)}</p>
            <div class="ch-bar"><i style="width:${pct}%"></i></div>
            <p class="ch-st">${got ? "✓ Conquistado" : isNext ? `Faltam <b>${kz(m.value - j.total)}</b> · ${pct}% do caminho desde ${kz(prev)}` : "Bloqueado: conquista primeiro o capítulo anterior"}</p>
            ${got ? `<button class="btn sm" data-dl="${m.id}">${ic("down")} Guardar a placa</button>` : ""}
          </div>
        </article>`;
      }).join("")}</div>`;
  }

  function stat(status, label, x, style, act, extra) {
    return `<a class="stat${act ? " act" : ""}" href="#/vendas" data-filter="${status}" style="${style}"><span class="k">${label}</span><span class="v">${x.n}</span><span class="m">${extra || kz(x.v)}</span></a>`;
  }
  function setupCard(h) {
    const it = (ok, txt) => `<li><span class="${ok ? "ok" : "no"}">${ok ? "✓" : "✕"}</span> ${txt}</li>`;
    return `<section class="card setup" style="margin-bottom:14px"><h2>Falta pouco para ficar tudo pronto</h2><ol style="list-style:none;padding:0">
      ${it(h.db, "Base de dados (Supabase) ligada")}
      ${it(h.resend, "Envio de e-mails (RESEND_API_KEY na Vercel)")}
      ${it(!!h.notify_email, `E-mail para receber as notificações de venda <a href="#/definicoes">definir agora</a>`)}
    </ol></section>`;
  }
  function chart(series) {
    const W = 640, H = 230, pl = 6, pr = 6, pt = 26, pb = 26, n = series.length || 1;
    const max = Math.max(1, ...series.map((d) => d.revenue));
    const ih = H - pt - pb, bw = (W - pl - pr) / n;
    const yv = (v) => pt + ih - (v / max) * ih;
    let ingots = "", hits = "", pts = [];
    series.forEach((d, i) => {
      const cx = pl + i * bw + bw / 2, top = yv(d.revenue), w1 = Math.max(4, bw * .46), w2 = Math.max(5, bw * .66);
      if (d.revenue) {
        ingots += `<path class="ingot" d="M${(cx - w2 / 2).toFixed(1)} ${(pt + ih).toFixed(1)} L${(cx - w1 / 2).toFixed(1)} ${top.toFixed(1)} L${(cx + w1 / 2).toFixed(1)} ${top.toFixed(1)} L${(cx + w2 / 2).toFixed(1)} ${(pt + ih).toFixed(1)}Z"/>
          <rect class="ingot-top" x="${(cx - w1 / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${w1.toFixed(1)}" height="3"/>`;
        pts.push(`${cx.toFixed(1)},${top.toFixed(1)}`);
      } else {
        ingots += `<rect class="ingot-empty" x="${(cx - w1 / 2).toFixed(1)}" y="${(pt + ih - 2).toFixed(1)}" width="${w1.toFixed(1)}" height="2"/>`;
      }
      hits += `<rect class="hit" x="${(pl + i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" data-i="${i}"/>`;
    });
    const grid = [0.25, .5, .75, 1].map((f) => `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${yv(max * f).toFixed(1)}" y2="${yv(max * f).toFixed(1)}"/>`).join("");
    const step = Math.ceil(n / 6);
    const labels = series.map((d, i) => i % step === 0 || i === n - 1 ? `<text class="xl" x="${(pl + i * bw + bw / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle">${d.day.slice(8)}/${d.day.slice(5, 7)}</text>` : "").join("");
    chart._data = series;
    return `<svg class="chart" id="chartSvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Faturação por dia">
      <defs><linearGradient id="ing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8E5F10"/><stop offset=".35" stop-color="#F2D27A"/><stop offset=".6" stop-color="#D9A93F"/><stop offset="1" stop-color="#8E5F10"/></linearGradient>
        <filter id="glw" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      ${grid}<text class="yl" x="${W - pr}" y="${(pt - 8).toFixed(1)}" text-anchor="end">${kz(max)}</text>
      ${ingots}
      ${pts.length > 1 ? `<polyline class="pulse" points="${pts.join(" ")}" filter="url(#glw)"/>` : ""}
      ${pts.map((p) => `<circle class="pdot" cx="${p.split(",")[0]}" cy="${p.split(",")[1]}" r="2.6"/>`).join("")}
      ${labels}<line class="cursor" id="chartCursor" x1="0" x2="0" y1="${pt}" y2="${pt + ih}" visibility="hidden"/>${hits}</svg>`;
  }
  function bindChart() {
    const svg = document.getElementById("chartSvg"), tip = document.getElementById("chartTip");
    if (!svg || !tip) return;
    const showAt = (el) => {
      const d = chart._data[Number(el.dataset.i)];
      const cur = document.getElementById("chartCursor");
      const x = Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2;
      cur.setAttribute("x1", x); cur.setAttribute("x2", x); cur.setAttribute("visibility", "visible");
      tip.hidden = false;
      tip.innerHTML = `<b>${kz(d.revenue)}</b><span>${d.day.split("-").reverse().join("/")} · ${d.orders} ${d.orders === 1 ? "pedido" : "pedidos"}</span>`;
      const r = svg.getBoundingClientRect(), box = svg.parentNode.getBoundingClientRect();
      const px = r.left - box.left + (x / 640) * r.width;
      tip.style.left = Math.max(8, Math.min(box.width - 150, px - 70)) + "px";
    };
    svg.addEventListener("pointermove", (e) => { const el = e.target.closest(".hit"); if (el) showAt(el); });
    svg.addEventListener("pointerdown", (e) => { const el = e.target.closest(".hit"); if (el) showAt(el); });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; document.getElementById("chartCursor").setAttribute("visibility", "hidden"); });
  }
  function orderRow(o) {
    return `<a class="li" href="#/vendas/${esc(o.id)}"><span class="av">${esc(initials(o.customer_name))}</span>
      <span class="t"><b>${esc(o.customer_name)}</b><span>${esc(o.product_name || "Produto")}${(o.items || []).length > 1 ? ` + ${o.items.length - 1}` : ""} · ${when(o.created_at)}</span></span>
      <span class="r"><b>${kz(o.total)}</b>${pill(o.status)}</span></a>`;
  }

  // ---------- Vendas ----------
  let orderFilter = "", orderQuery = "";
  async function pageOrders(openId) {
    const r = await api("orders", undefined, `&status=${orderFilter}&q=${encodeURIComponent(orderQuery)}`);
    reviewCount = r.counts.review || 0; paintNav();
    const all = Object.values(r.counts).reduce((a, b) => a + b, 0);
    const F = [["", "Todas", all], ["review", "Por confirmar", r.counts.review], ["pending", "Aguardam pagamento", r.counts.pending], ["paid", "Pagas", r.counts.paid], ["cancelled", "Canceladas", r.counts.cancelled], ["expired", "Expiradas", r.counts.expired]];
    view().innerHTML = top("Vendas", "Cada comprovativo é um toque à espera de ser confirmado") + `
      <div class="filters">${F.map(([k, l, n]) => `<button data-ofilter="${k}" class="${orderFilter === k ? "on" : ""}">${l}<i>${n || 0}</i></button>`).join("")}</div>
      <div class="search">${ic("search")}<input class="in" id="oq" placeholder="Procurar por nome, telefone, e-mail ou nº do pedido" value="${esc(orderQuery)}"></div>
      <section class="card" style="padding:6px 14px"><div class="list">${r.orders.length ? r.orders.map(orderRow).join("") : `<div class="empty"><b>${orderQuery ? "Nenhum pedido encontrado" : "Sem pedidos aqui"}</b>${orderQuery ? "Experimenta outro nome ou número." : "Quando chegarem pedidos com este estado, aparecem aqui."}</div>`}</div></section>`;
    const q = document.getElementById("oq");
    let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { orderQuery = q.value.trim(); pageOrders().then(() => { const n = document.getElementById("oq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 350); });
    if (openId) openOrder(openId);
  }

  async function openOrder(id) {
    const o = await api("order", undefined, `&id=${encodeURIComponent(id)}`);
    const bg = document.createElement("div");
    bg.className = "drawer-bg";
    const waText = encodeURIComponent(`Olá ${o.customer_name.split(" ")[0]}! Sobre o teu pedido ${o.id} de ${o.product_name || ""}: `);
    const utm = Object.entries(o.utm || {}).map(([k, v]) => `${esc(k)}=${esc(v)}`).join(" · ");
    bg.innerHTML = `<div class="drawer" role="dialog" aria-label="Pedido ${esc(o.id)}">
      <div class="drawer-h"><h3>Pedido ${esc(o.id)}</h3><button data-act="close" aria-label="Fechar">×</button></div>
      <div class="drawer-b">
        <div class="card"><div class="row"><div class="sp"><span class="muted small">Total</span><div style="font-size:28px;font-weight:800">${kz(o.total)}</div></div>${pill(o.status)}</div></div>
        ${o.has_proof ? `<div class="proof" id="proofBox"><div class="loading">A carregar comprovativo…</div></div>` : o.status === "pending" || o.status === "expired" ? `<div class="card muted">O cliente ainda não enviou o comprovativo.</div>` : ""}
        <div class="actions">${orderActions(o)}</div>
        <div class="card"><h2>Cliente</h2><dl class="kv">
          <dt>Nome</dt><dd>${esc(o.customer_name)}</dd>
          <dt>Telefone</dt><dd>+244 ${esc(fmtPhone(o.customer_phone))}</dd>
          <dt>E-mail</dt><dd>${esc(o.customer_email || "—")}</dd></dl>
          <div class="row" style="margin-top:12px"><a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/244${esc(o.customer_phone)}?text=${waText}">${ic("wa")} WhatsApp</a>${o.customer_email ? `<a class="btn sm" href="mailto:${esc(o.customer_email)}">${ic("mail")} E-mail</a>` : ""}</div>
        </div>
        <div class="card items"><h2>Itens</h2>${(o.items || []).map((i) => `<div class="it"><span>${esc(i.name)}${i.bump ? ` <span class="muted small">(order bump)</span>` : ""}</span><b>${kz(i.price)}</b></div>`).join("")}<div class="tot"><span>Total</span><span>${kz(o.total)}</span></div></div>
        <div class="card"><h2>Detalhes</h2><dl class="kv">
          <dt>Criado</dt><dd>${fullDate(o.created_at)}</dd>
          ${o.proof_at ? `<dt>Comprovativo</dt><dd>${fullDate(o.proof_at)}</dd>` : ""}
          ${o.paid_at ? `<dt>Pago</dt><dd>${fullDate(o.paid_at)}</dd>` : ""}
          ${o.cancelled_at ? `<dt>Cancelado</dt><dd>${fullDate(o.cancelled_at)}</dd>` : ""}
          <dt>Referência válida até</dt><dd>${fullDate(o.expires_at)}</dd>
          <dt>Checkout</dt><dd>/c/${esc(o.checkout_slug || "—")}</dd>
          ${o.recovery_count ? `<dt>Contactos de recuperação</dt><dd>${o.recovery_count}</dd>` : ""}
          ${o.affiliate_name ? `<dt>Afiliado</dt><dd>${esc(o.affiliate_name)} · comissão ${kz(o.commission)}</dd>` : ""}
          ${utm ? `<dt>Origem</dt><dd class="small">${utm}</dd>` : ""}
        </dl></div>
        <div class="card"><h2>Notas</h2><textarea class="in" id="notes" placeholder="Notas internas sobre este pedido">${esc(o.notes || "")}</textarea></div>
      </div></div>`;
    document.body.appendChild(bg);
    const close = () => { bg.remove(); if (location.hash.startsWith("#/vendas/")) history.replaceState(null, "", "#/vendas"); };
    bg.addEventListener("click", async (e) => {
      if (e.target === bg || e.target.closest('[data-act="close"]')) return close();
      const b = e.target.closest("[data-status]");
      if (!b) return;
      const to = b.dataset.status;
      const msg = { paid: `Confirmar que recebeste ${kz(o.total)} de ${o.customer_name}? O cliente recebe o acesso por e-mail.`, cancelled: "Cancelar este pedido?", pending: "Voltar a pôr este pedido como 'Aguarda pagamento'?" }[to];
      if (msg && !confirm(msg)) return;
      b.disabled = true;
      try {
        await api("order_status", { id: o.id, status: to });
        if (to === "paid") {
          const r = b.getBoundingClientRect();
          coinBurst(r.left + r.width / 2, r.top + r.height / 2, 22);
          toast(`✨ +${kz(o.total)} transformados em ouro`);
        } else toast("Pedido atualizado");
        close(); route(); loadJourney(true);
      }
      catch (x) { toast(x.message, true); b.disabled = false; }
    });
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
    bg.querySelector("#notes").addEventListener("change", (e) => api("order_note", { id: o.id, notes: e.target.value }).then(() => toast("Nota guardada")).catch((x) => toast(x.message, true)));
    if (o.has_proof) {
      try {
        const r = await fetch(`/api/admin?a=proof&id=${encodeURIComponent(o.id)}`, { credentials: "same-origin" });
        const blob = await r.blob();
        const url = URL.createObjectURL(blob);
        const box = bg.querySelector("#proofBox");
        box.innerHTML = blob.type === "application/pdf"
          ? `<div class="row" style="padding:16px"><b class="sp">Comprovativo em PDF</b><a class="btn sm dark" href="${url}" target="_blank" rel="noopener">${ic("open")} Abrir PDF</a></div>`
          : `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="Comprovativo de pagamento"></a>`;
      } catch (_) { bg.querySelector("#proofBox").innerHTML = `<div class="empty">Não foi possível abrir o comprovativo.</div>`; }
    }
  }
  function orderActions(o) {
    if (o.status === "paid") return `<button class="btn wide" data-status="pending">Desfazer confirmação</button>`;
    if (o.status === "cancelled") return `<button class="btn wide" data-status="pending">Reabrir pedido</button>`;
    return `<button class="btn green wide" data-status="paid">✓ Confirmar pagamento</button><button class="btn red wide" data-status="cancelled">Cancelar pedido</button>`;
  }

  // ---------- Recuperação ----------
  async function pageRecovery() {
    const r = await api("recovery");
    cache.recovery = r;
    const value = r.orders.reduce((t, o) => t + o.total, 0);
    view().innerHTML = top("Recuperação", "Ouro que ficou no rio: traz de volta quem gerou a referência e não pagou") + `
      <div class="grid g3" style="margin-bottom:14px">
        <div class="stat" style="--c:#B7791F"><span class="k">Por recuperar</span><span class="v">${r.orders.length}</span><span class="m">${kz(value)} em pedidos abertos</span></div>
        <div class="stat" style="--c:var(--paid)"><span class="k">Recuperadas</span><span class="v">${r.recovered.n}</span><span class="m">${kz(r.recovered.v)} depois de contactar</span></div>
        <a class="stat" href="#/definicoes" style="--c:var(--gold)"><span class="k">Mensagem</span><span class="v" style="font-size:16px;margin-top:8px">Editar texto</span><span class="m">em Definições</span></a>
      </div>
      <section class="card" style="padding:6px 14px"><div class="list">${r.orders.length ? r.orders.map(recRow).join("") : `<div class="empty"><b>Nada por recuperar</b>Todos os pedidos dos últimos 30 dias foram pagos ou cancelados.</div>`}</div></section>`;
  }
  function recMessage(o) {
    const r = cache.recovery;
    const link = `${r.site}/c/${o.checkout_slug}?o=${o.id}&t=${o.token}`;
    return (r.template || "").replace(/\{nome\}/g, o.customer_name.split(" ")[0]).replace(/\{produto\}/g, o.product_name || "o teu produto")
      .replace(/\{valor\}/g, kz(o.total)).replace(/\{entidade\}/g, r.entity).replace(/\{referencia\}/g, r.reference).replace(/\{link\}/g, link);
  }
  function recRow(o) {
    return `<div class="li" style="cursor:default;flex-wrap:wrap"><span class="av">${esc(initials(o.customer_name))}</span>
      <span class="t"><b>${esc(o.customer_name)} · ${kz(o.total)}</b><span>${esc(o.product_name || "")} · ${when(o.created_at)}${o.recovery_count ? ` · contactado ${o.recovery_count}×` : ""}</span></span>
      <span class="row">${pill(o.status)}
        <a class="btn wa sm" data-rec-wa="${esc(o.id)}" target="_blank" rel="noopener" href="https://wa.me/244${esc(o.customer_phone)}?text=${encodeURIComponent(recMessage(o))}">${ic("wa")} WhatsApp</a>
        ${o.customer_email ? `<button class="btn sm" data-rec-mail="${esc(o.id)}">${ic("mail")} E-mail</button>` : ""}
      </span></div>`;
  }

  // ---------- Produtos ----------
  async function pageProducts() {
    const [prods, cks] = await Promise.all([api("products"), api("checkouts")]);
    cache.products = prods; cache.checkouts = cks;
    view().innerHTML = top("Produtos", "O que as tuas mãos transformam em ouro", `<button class="btn gold" data-act="newProduct">${ic("plus")} Novo produto</button>`) + `
      <div class="grid g2 stack">${prods.length ? prods.map((p) => {
        const ck = cks.find((c) => c.product_id === p.id);
        return `<section class="card"><div class="prod">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : `<span class="av" style="width:64px;height:64px;border-radius:12px">${esc(initials(p.name))}</span>`}
          <div class="t"><b>${esc(p.name)}</b><span class="price">${p.price > 0 ? kz(p.price) : `<span class="no">Sem preço: o checkout está desligado</span>`}</span>${p.active ? "" : ` <span class="pill s-expired">Inativo</span>`}</div>
          <button class="btn sm" data-edit-product="${p.id}">Editar</button></div>
          <div class="kpis"><span><b>${p.sales}</b> vendas pagas</span><span>${p.delivery_url ? "✓ Link de acesso definido" : `<span class="no">Sem link de acesso</span>`}</span></div>
          ${ck ? `<div class="linkbox"><code>${esc(origin)}/c/${esc(ck.slug)}</code><button class="btn sm" data-copy="${esc(origin)}/c/${esc(ck.slug)}">Copiar link</button></div>` : ""}
        </section>`;
      }).join("") : `<div class="card empty"><b>Ainda sem produtos</b>Cria o primeiro produto: o checkout é criado automaticamente.</div>`}</div>`;
  }
  function productModal(p = {}) {
    modal(p.id ? "Editar produto" : "Novo produto", `
      <div class="sect">Produto</div>
      <label class="f"><span>Nome</span><input class="in" name="name" value="${esc(p.name || "")}" required maxlength="120"></label>
      <label class="f"><span>Preço</span><div class="pfx"><input class="in" name="price" type="number" min="0" step="100" inputmode="numeric" value="${p.price || ""}" placeholder="Ex.: 9900"><span>Kz</span></div><small>Com o preço a 0, o checkout fica desligado.</small></label>
      <label class="f"><span>Descrição curta</span><textarea class="in" name="description" maxlength="600">${esc(p.description || "")}</textarea></label>
      <label class="f"><span>Imagem do produto (quadrada)</span>${imgPick("image_url", p.image_url, true)}</label>
      <div class="sect">Entrega ao cliente</div>
      <label class="f"><span>Link de acesso</span><input class="in" name="delivery_url" value="${esc(p.delivery_url || "")}" placeholder="https://…"><small>Enviado por e-mail ao cliente quando confirmas o pagamento.</small></label>
      <label class="f"><span>Instruções no e-mail de acesso</span><textarea class="in" name="delivery_note" maxlength="1500" placeholder="Ex.: A secretária vai ligar-te nas próximas horas para marcar a consulta.">${esc(p.delivery_note || "")}</textarea></label>
      <label class="check"><input type="checkbox" name="active" ${p.active !== false ? "checked" : ""}> Produto ativo</label>
    `, async (f) => {
      const body = { id: p.id, name: f.name.value, price: Number(f.price.value), description: f.description.value, image_url: f.image_url.value, delivery_url: f.delivery_url.value, delivery_note: f.delivery_note.value, active: f.active.checked };
      await api("product_save", body);
      toast(p.id ? "Produto guardado" : "Produto criado, com checkout pronto");
      route();
    }, p.id ? `<button type="button" class="btn red" data-act="delProduct" data-id="${p.id}">Apagar</button>` : "");
  }
  function imgPick(name, val, square) {
    return `<div class="imgpick"><span class="pv${square ? " sq" : ""}" style="background-image:url('${esc(val || "")}')"></span>
      <input class="in" name="${name}" value="${esc(val || "")}" placeholder="https://… ou envia uma imagem">
      <label class="btn sm" style="position:relative;overflow:hidden">Enviar<input type="file" accept="image/*" data-upload="${name}" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>`;
  }

  // ---------- Checkouts ----------
  async function pageCheckouts() {
    const [cks, prods] = await Promise.all([api("checkouts"), api("products")]);
    cache.checkouts = cks; cache.products = prods;
    view().innerHTML = top("Checkouts", "Os portões por onde o ouro entra no teu reino", `<button class="btn gold" data-act="newCheckout">${ic("plus")} Novo checkout</button>`) + `
      <div class="grid g2 stack">${cks.map((c) => {
        const conv = c.visits ? Math.round((c.paid / c.visits) * 1000) / 10 : 0;
        const cfg = c.config || {};
        return `<section class="card">
          ${cfg.banner_url ? `<div style="aspect-ratio:12/5;border-radius:12px;background:#1C1712 url('${esc(cfg.banner_url)}') center/cover;margin-bottom:12px"></div>` : ""}
          <div class="row"><div class="sp"><b style="font-size:16px">${esc(cfg.title || c.product_name)}</b><div class="muted small">${esc(c.product_name)} · ${c.product_price > 0 ? kz(c.product_price) : "sem preço"}${(cfg.bumps || []).length ? ` · ${cfg.bumps.length} order bump${cfg.bumps.length > 1 ? "s" : ""}` : ""}</div></div>
          ${c.active && c.product_price > 0 ? `<span class="pill s-paid">Ativo</span>` : `<span class="pill s-expired">Desligado</span>`}</div>
          <div class="kpis"><span><b>${c.visits}</b> visitas</span><span><b>${c.orders}</b> pedidos</span><span><b>${c.paid}</b> pagos</span><span><b>${conv}%</b> conversão</span></div>
          ${(cfg.bumps || []).length ? `<div class="bumplist">${cfg.bumps.map((b, i) => {
            const p = prods.find((x) => x.id === b.product_id) || {};
            const on = b.active !== false;
            return `<div class="bumprow"><span class="t"><b>${esc(b.title || p.name || "Order bump")}</b><span>+ ${kz(b.price || p.price)}</span></span>
              <button type="button" class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="Ligar ou desligar este order bump" data-bump-toggle="${c.id}:${i}:${on ? 0 : 1}"><i></i></button></div>`;
          }).join("")}</div>` : ""}
          <div class="linkbox"><code>${esc(origin)}/c/${esc(c.slug)}</code><a class="btn sm" href="/c/${esc(c.slug)}" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button class="btn sm" data-copy="${esc(origin)}/c/${esc(c.slug)}">Copiar</button></div>
          <div class="row" style="margin-top:12px"><button class="btn sm dark" data-edit-checkout="${c.id}">Personalizar</button></div>
        </section>`;
      }).join("") || `<div class="card empty"><b>Ainda sem checkouts</b>Cria um produto primeiro.</div>`}</div>`;
  }
  function checkoutModal(c = {}) {
    const prods = cache.products || [];
    const cfg = c.config || { guarantee_days: 7, ask_email: true, bumps: [] };
    const opts = (sel) => prods.map((p) => `<option value="${p.id}" ${Number(sel) === p.id ? "selected" : ""}>${esc(p.name)} (${kz(p.price)})</option>`).join("");
    const bumpBlock = (b, i) => `<div class="bumped" data-bump="${i}">
      <div class="row" style="margin-bottom:10px"><b class="sp">Order bump ${i + 1}</b><label class="check" style="margin:0"><input type="checkbox" name="b_active" ${b.active !== false ? "checked" : ""}> Ativo</label><button type="button" class="btn sm red" data-act="rmBump">Remover</button></div>
      <label class="f"><span>Produto oferecido</span><select class="in" name="b_product">${opts(b.product_id)}</select></label>
      <label class="f"><span>Título no checkout</span><input class="in" name="b_title" value="${esc(b.title || "")}" placeholder="Por defeito, o nome do produto"></label>
      <label class="f"><span>Frase de venda</span><input class="in" name="b_desc" value="${esc(b.description || "")}" placeholder="Ex.: Acelera os teus resultados com…"></label>
      <div class="grid g2 form2"><label class="f"><span>Preço especial</span><div class="pfx"><input class="in" name="b_price" type="number" min="0" step="100" value="${b.price || ""}" placeholder="Preço normal"><span>Kz</span></div></label>
      <label class="f"><span>Imagem</span><input class="in" name="b_image" value="${esc(b.image_url || "")}" placeholder="Por defeito, a do produto"></label></div>
    </div>`;
    modal(c.id ? "Personalizar checkout" : "Novo checkout", `
      <div class="sect">Endereço e produto</div>
      <label class="f"><span>Endereço</span><div class="pfx"><span>/c/</span><input class="in" name="slug" value="${esc(c.slug || "")}" required placeholder="nome-do-produto"></div></label>
      <label class="f"><span>Produto principal</span><select class="in" name="product_id">${opts(c.product_id)}</select></label>
      <div class="sect">Aparência</div>
      <label class="f"><span>Banner (1200 × 500)</span>${imgPick("banner_url", cfg.banner_url)}</label>
      <label class="f"><span>Título</span><input class="in" name="title" value="${esc(cfg.title || "")}" placeholder="Por defeito, o nome do produto"></label>
      <label class="f"><span>Subtítulo</span><input class="in" name="subtitle" value="${esc(cfg.subtitle || "")}" maxlength="220"></label>
      <div class="grid g2 form2">
        <label class="f"><span>Texto do botão</span><input class="in" name="cta_text" value="${esc(cfg.cta_text || "")}" placeholder="Gerar a minha referência"></label>
        <label class="f"><span>Dias de garantia</span><input class="in" name="guarantee_days" type="number" min="0" max="365" value="${cfg.guarantee_days ?? 7}"><small>0 esconde a garantia.</small></label>
      </div>
      <label class="f"><span>Nota no rodapé</span><input class="in" name="footer_note" value="${esc(cfg.footer_note || "")}" maxlength="240" placeholder="Ex.: Este produto não substitui acompanhamento médico."></label>
      <label class="check"><input type="checkbox" name="ask_email" ${cfg.ask_email !== false ? "checked" : ""}> Pedir e-mail ao cliente (necessário para enviar o acesso)</label>
      <div class="sect">Order bumps</div>
      <div id="bumps">${(cfg.bumps || []).map(bumpBlock).join("")}</div>
      <button type="button" class="btn sm" data-act="addBump" ${prods.length < 2 ? "disabled" : ""}>${ic("plus")} Adicionar order bump</button>
      <div class="sect" style="margin-top:16px">Depois do comprovativo</div>
      <label class="f"><span>Enviar o cliente para</span><input class="in" name="redirect_url" value="${esc(cfg.redirect_url || "")}" placeholder="Ex.: /upsell"><small>Página de upsell ou de obrigado. Vazio = fica no checkout.</small></label>
      <label class="check"><input type="checkbox" name="active" ${c.active !== false ? "checked" : ""}> Checkout ativo</label>
    `, async (f) => {
      const bumps = [...f.querySelectorAll("[data-bump]")].map((d) => ({
        product_id: Number(d.querySelector('[name="b_product"]').value), title: d.querySelector('[name="b_title"]').value,
        description: d.querySelector('[name="b_desc"]').value, price: Number(d.querySelector('[name="b_price"]').value) || 0, image_url: d.querySelector('[name="b_image"]').value,
        active: d.querySelector('[name="b_active"]').checked,
      }));
      await api("checkout_save", { id: c.id, slug: f.slug.value, product_id: Number(f.product_id.value), active: f.active.checked, config: {
        banner_url: f.banner_url.value, title: f.title.value, subtitle: f.subtitle.value, cta_text: f.cta_text.value, guarantee_days: Number(f.guarantee_days.value),
        footer_note: f.footer_note.value, ask_email: f.ask_email.checked, redirect_url: f.redirect_url.value, bumps, badges: cfg.badges || [] } });
      toast("Checkout guardado");
      route();
    }, c.id ? `<button type="button" class="btn red" data-act="delCheckout" data-id="${c.id}">Apagar</button>` : "");
    const mb = document.querySelector(".modal");
    mb.addEventListener("click", (e) => {
      if (e.target.closest('[data-act="addBump"]')) {
        const box = mb.querySelector("#bumps");
        if (box.children.length >= 3) return toast("Máximo de 3 order bumps por checkout.", true);
        box.insertAdjacentHTML("beforeend", bumpBlock({ product_id: (prods.find((p) => p.id !== Number(mb.querySelector('[name="product_id"]').value)) || {}).id }, box.children.length));
      }
      if (e.target.closest('[data-act="rmBump"]')) e.target.closest("[data-bump]").remove();
    });
  }

  // ---------- Rastreamento ----------
  const UTM_PATTERN = "utm_source=FB&utm_campaign={{campaign.name}}|{{campaign.id}}&utm_medium={{adset.name}}|{{adset.id}}&utm_content={{ad.name}}|{{ad.id}}&utm_term={{placement}}";
  async function pageTracking() {
    const [prods, st, log] = await Promise.all([api("products"), api("settings"), api("capi_log")]);
    cache.settings = st;
    const cur = st.meta_currency || "";
    view().innerHTML = top("Rastreamento", "Os olhos do reino: cada passo do cliente chega à Meta, sem perder nenhum") + `
      <form class="grid g2 stack" id="metaForm" style="margin-bottom:14px">
        <section class="card"><h2>${ic("track")} Pixel e API de Conversões</h2>
          <label class="f"><span>ID do pixel (conjunto de dados)</span><input class="in" name="meta_pixel_id" inputmode="numeric" value="${esc(st.meta_pixel_id || "")}" placeholder="Ex.: 1234567890123456"><small>Fica ativo em todo o funil: página de vendas, checkout, upsell, downsell e obrigado.</small></label>
          <label class="f"><span>Token da API de Conversões</span><input class="in" name="meta_capi_token" type="password" autocomplete="off" placeholder="${st.meta_capi_token_set ? "•••••••• (já definido; cola um novo para trocar)" : "Cola aqui o token gerado no Gerenciador de Eventos"}"><small>Gerenciador de Eventos → o teu pixel → Definições → API de Conversões → Gerar token de acesso.</small></label>
          <label class="f"><span>Código de teste (opcional)</span><input class="in" name="meta_test_code" value="${esc(st.meta_test_code || "")}" placeholder="Ex.: TEST12345"><small>Só enquanto testas em "Testar eventos". Apaga-o depois, senão as vendas não contam para os anúncios.</small></label>
        </section>
        <section class="card"><h2>${ic("chart")} Gastos dos anúncios (ROAS)</h2>
          <label class="f"><span>ID da conta de anúncios</span><input class="in" name="meta_ad_account" inputmode="numeric" value="${esc(st.meta_ad_account || "")}" placeholder="Ex.: 888529509389389"></label>
          <label class="f"><span>Token de leitura dos anúncios (ads_read)</span><input class="in" name="meta_ads_token" type="password" autocomplete="off" placeholder="${st.meta_ads_token_set ? "•••••••• (já definido; cola um novo para trocar)" : "Token de um utilizador do sistema com acesso à conta"}"><small>Portfólio empresarial → Utilizadores do sistema → Gerar token com a permissão ads_read.</small></label>
          <label class="f"><span>Câmbio ${cur && cur !== "AOA" ? `(1 ${esc(cur)} = ? Kz)` : "(1 unidade da moeda da conta = ? Kz)"}</span><div class="pfx"><input class="in" name="fx_rate" type="number" min="0" step="0.01" value="${esc(st.fx_rate || "")}" placeholder="Ex.: 920"><span>Kz</span></div><small>Converte o gasto e o valor das vendas enviado à Meta. ${cur ? `Moeda da tua conta: <b>${esc(cur)}</b>.` : "A moeda aparece depois de testares a ligação."}</small></label>
        </section>
        <div class="row" style="grid-column:1/-1"><button class="btn gold" type="submit">Guardar</button><button class="btn" type="button" data-act="metaTest">Testar ligação</button><span class="small muted" id="metaTestOut"></span></div>
      </form>
      <section class="card" style="margin-bottom:14px"><h2>Padrão de UTMs para os teus anúncios</h2>
        <p class="small muted" style="margin:0 0 8px">No Gerenciador de Anúncios, em cada anúncio: <b>Rastreamento → Parâmetros de URL</b> → cola isto. A MidasPay liga cada venda à campanha, ao conjunto e ao anúncio certos.</p>
        <div class="linkbox"><code>${esc(UTM_PATTERN)}</code><button class="btn sm" data-copy="${esc(UTM_PATTERN)}">Copiar</button></div>
      </section>
      <section class="card" style="margin-bottom:14px"><h2>Eventos enviados</h2>
        <div class="grid g3 small" style="margin-bottom:12px">
          <div><b>PageView · ViewContent</b><div class="muted">página de vendas, upsell e downsell</div></div>
          <div><b>InitiateCheckout</b><div class="muted">ao abrir o checkout</div></div>
          <div><b>GerouReferencia</b><div class="muted">ao gerar a referência</div></div>
          <div><b>AddPaymentInfo</b><div class="muted">ao enviar o comprovativo</div></div>
          <div><b>Purchase</b><div class="muted">quando confirmas o pagamento (pelo servidor)</div></div>
          <div><b>Deduplicação</b><div class="muted">navegador e servidor com o mesmo ID</div></div>
        </div>
        <div class="list">${log.length ? log.map((l) => `<div class="li" style="cursor:default"><span class="t"><b>${esc(l.event)}${l.order_id ? ` · ${esc(l.order_id)}` : ""}</b><span>${when(l.at)} · ${esc(l.detail)}</span></span><span class="pill ${l.ok ? "s-paid" : "s-cancelled"}">${l.ok ? "Enviado" : "Erro"}</span></div>`).join("") : `<div class="empty"><b>Ainda sem envios</b>Quando configurares o pixel e o token, cada evento aparece aqui.</div>`}</div>
      </section>
      <details class="card"><summary style="cursor:pointer;font-weight:800">Pixels diferentes por produto (avançado)</summary>
      <p class="small muted">Só se quiseres que um produto use outro pixel ou TikTok/Google. Vazio = usa o pixel principal acima.</p>
      <div class="grid g2 stack" style="margin-top:12px">${prods.map((p) => {
        const px = p.pixels || {};
        return `<form class="card" data-pixels="${p.id}" style="background:var(--soft)"><h2>${esc(p.name)}</h2>
          <label class="f"><span>Pixel da Meta deste produto</span><input class="in" name="facebook" value="${esc(px.facebook || "")}" placeholder="Vazio = pixel principal" inputmode="numeric"></label>
          <label class="f"><span>Pixel do TikTok</span><input class="in" name="tiktok" value="${esc(px.tiktok || "")}" placeholder="Ex.: C4ABCDEF12345"></label>
          <div class="grid g2 form2"><label class="f"><span>Google (GA4 / Ads)</span><input class="in" name="google" value="${esc(px.google || "")}" placeholder="G-XXXX ou AW-XXXX"></label>
          <label class="f"><span>Conversão Google Ads</span><input class="in" name="google_conversion" value="${esc(px.google_conversion || "")}" placeholder="AW-XXXX/rótulo"></label></div>
          <label class="f"><span>Código extra no &lt;head&gt;</span><textarea class="in mono" name="custom_head" placeholder="&lt;script&gt;…&lt;/script&gt;">${esc(px.custom_head || "")}</textarea></label>
          <button class="btn dark" type="submit">Guardar</button></form>`;
      }).join("")}</div></details>`;
    document.getElementById("metaForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await api("settings_save", { meta_pixel_id: f.meta_pixel_id.value, meta_capi_token: f.meta_capi_token.value, meta_test_code: f.meta_test_code.value,
          meta_ad_account: f.meta_ad_account.value, meta_ads_token: f.meta_ads_token.value, fx_rate: Number(f.fx_rate.value) || 0 });
        toast("Rastreamento guardado");
        pageTracking();
      } catch (x) { toast(x.message, true); }
    });
  }

  // ---------- Campanhas ----------
  let camp = { level: "campaign", days: 7 };
  const dstr = (d) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 10);
  async function pageCampaigns() {
    const until = new Date(), since = new Date(Date.now() - (camp.days - 1) * 864e5);
    if (camp.days === 0) since.setDate(1);
    const r = await api("campaigns", undefined, `&level=${camp.level}&since=${dstr(since)}&until=${dstr(until)}`);
    const t = r.totals, sp = r.spend;
    const roas = (rev, spd) => spd > 0 ? rev / spd : null;
    const rcls = (x) => x == null ? "" : x >= 2 ? "good" : x >= 1 ? "mid" : "bad";
    const fmtR = (x) => x == null ? "—" : x.toFixed(2).replace(".", ",") + "x";
    const tR = roas(t.revenue, t.spend);
    const LV = [["campaign", "Campanhas"], ["adset", "Conjuntos"], ["ad", "Anúncios"]];
    view().innerHTML = top("Campanhas", "De onde vem o teu ouro: cada anúncio, do clique à venda", `<div class="periods">${[[1, "Hoje"], [7, "7 dias"], [30, "30 dias"], [0, "Este mês"]].map(([d, l]) => `<button data-cdays="${d}" class="${camp.days === d ? "on" : ""}">${l}</button>`).join("")}</div>`) + `
      ${!sp.connected ? `<section class="card setup" style="margin-bottom:14px"><h2>${ic("chart")} Liga a conta de anúncios para veres o gasto e o ROAS</h2><p class="small" style="margin:0">Já vês as vendas por campanha. Para o custo por venda e o retorno, vai a <a href="#/rastreamento">Rastreamento</a> e liga a conta de anúncios.</p></section>` : sp.error ? `<section class="card setup" style="margin-bottom:14px"><p class="small" style="margin:0"><b>Meta:</b> ${esc(sp.error)}</p></section>` : ""}
      <div class="grid g3 kpi6" style="margin-bottom:14px">
        <div class="stat" style="--c:var(--cancel)"><span class="k">Gasto</span><span class="v">${sp.connected ? kz(t.spend) : "—"}</span><span class="m">${t.clicks ? `${t.clicks} cliques no link` : "&nbsp;"}</span></div>
        <div class="stat" style="--c:var(--paid)"><span class="k">Faturação</span><span class="v">${kz(t.revenue)}</span><span class="m">${t.paid} vendas pagas</span></div>
        <div class="stat roas ${rcls(tR)}" style="--c:var(--gold)"><span class="k">ROAS</span><span class="v">${fmtR(tR)}</span><span class="m">${tR == null ? "liga os gastos" : tR >= 1 ? "a pagar-se" : "abaixo do gasto"}</span></div>
        <div class="stat" style="--c:#B7791F"><span class="k">Custo por venda</span><span class="v">${t.spend && t.paid ? kz(t.spend / t.paid) : "—"}</span><span class="m">&nbsp;</span></div>
        <div class="stat" style="--c:#6B7FA8"><span class="k">Visitas à página de vendas</span><span class="v">${t.vsl}</span><span class="m">${t.checkout} ${t.checkout === 1 ? "abriu" : "abriram"} o checkout</span></div>
        <div class="stat" style="--c:var(--gold)"><span class="k">Pedidos</span><span class="v">${t.orders}</span><span class="m">${t.orders ? `${Math.round((t.paid / t.orders) * 100)}% pagos · ${kz(t.pending)} pendentes` : "&nbsp;"}</span></div>
      </div>
      <div class="filters">${LV.map(([k, l]) => `<button data-clevel="${k}" class="${camp.level === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <section class="card ctable-wrap" style="padding:0">
        ${r.rows.length ? `<table class="ctable"><thead><tr><th>${LV.find((x) => x[0] === camp.level)[1].slice(0, -1)}</th><th>Gasto</th><th>Visitas</th><th>Checkout</th><th>Pedidos</th><th>Pagas</th><th>Faturação</th><th>CPA</th><th>ROAS</th></tr></thead><tbody>
        ${r.rows.map((x) => { const R = roas(x.revenue, x.spend); return `<tr>
          <td><b>${esc(x.name)}</b>${x.parent ? `<span>${esc(x.parent)}</span>` : ""}${x.id ? `<span class="cid">ID ${esc(x.id)}</span>` : ""}</td>
          <td data-l="Gasto">${sp.connected ? kz(x.spend) : "—"}</td><td data-l="Visitas">${x.vsl}</td><td data-l="Checkout">${x.checkout}</td><td data-l="Pedidos">${x.orders}</td>
          <td data-l="Pagas">${x.paid}</td><td data-l="Faturação"><b>${kz(x.revenue)}</b></td><td data-l="CPA">${x.spend && x.paid ? kz(x.spend / x.paid) : "—"}</td>
          <td data-l="ROAS"><span class="rpill ${rcls(R)}">${fmtR(R)}</span></td></tr>`; }).join("")}
        </tbody></table>` : `<div class="empty"><b>Ainda sem dados neste período</b>Quando os anúncios com o padrão de UTMs trouxerem visitas e vendas, aparecem aqui.</div>`}
      </section>
      ${Object.keys(r.sources).length ? `<section class="card" style="margin-top:14px"><h2>Origem dos pedidos</h2><div class="list">${Object.entries(r.sources).sort((a, b) => b[1].revenue - a[1].revenue).map(([k, v]) => `<div class="li" style="cursor:default"><span class="t"><b>${esc(k)}</b><span>${v.orders} pedidos · ${v.paid} pagos</span></span><span class="r"><b>${kz(v.revenue)}</b></span></div>`).join("")}</div></section>` : ""}`;
  }

  // ---------- Webhooks ----------
  const EVLABEL = { "order.created": "Pedido criado (referência gerada)", "order.proof_submitted": "Comprovativo enviado", "order.paid": "Pagamento confirmado", "order.cancelled": "Pedido cancelado" };
  async function pageHooks() {
    const r = await api("webhooks");
    cache.hooks = r;
    view().innerHTML = top("Webhooks", "Mensageiros que levam cada notícia a outros reinos (UTMify, n8n, Zapier, CRM)", `<button class="btn gold" data-act="newHook">${ic("plus")} Novo webhook</button>`) + `
      <div class="grid" style="margin-bottom:14px">${r.hooks.length ? r.hooks.map((h) => `<section class="card">
        <div class="row"><b class="sp mono" style="word-break:break-all">${esc(h.url)}</b>${h.active ? `<span class="pill s-paid">Ativo</span>` : `<span class="pill s-expired">Pausado</span>`}</div>
        <div class="muted small" style="margin:8px 0">${(h.events || []).map((e) => EVLABEL[e] || e).join(" · ")}</div>
        <div class="small">Segredo: <code class="mono">${esc(h.secret)}</code></div>
        <div class="small muted" style="margin-top:4px">Último envio: ${h.last_status ? `${esc(h.last_status)} · ${when(h.last_at)}` : "nenhum"}</div>
        <div class="row" style="margin-top:12px"><button class="btn sm" data-test-hook="${h.id}">Enviar teste</button><button class="btn sm" data-edit-hook="${h.id}">Editar</button><button class="btn sm red" data-del-hook="${h.id}">Apagar</button></div>
      </section>`).join("") : `<div class="card empty"><b>Sem webhooks</b>Adiciona um URL para receber os pedidos noutra ferramenta.</div>`}</div>
      <section class="card"><h2>Como é o envio</h2><p class="muted small" style="margin:0 0 10px">POST em JSON. O cabeçalho <code>X-Midas-Signature</code> traz o HMAC-SHA256 do corpo com o segredo do webhook.</p>
<pre class="code">{
  "event": "order.paid",
  "sent_at": "2026-12-17T10:00:00.000Z",
  "data": {
    "id": "MD-7KQ2XP", "status": "paid", "total": 19900, "currency": "AOA",
    "customer": { "name": "Maria João", "phone": "923456789", "email": "maria@exemplo.com" },
    "items": [{ "product_id": 2, "name": "Consulta presencial", "price": 15000, "bump": false }],
    "utm": { "utm_source": "fb", "utm_campaign": "dezembro" }
  }
}</pre></section>`;
  }
  function hookModal(h = {}) {
    const ev = h.events || ["order.paid"];
    modal(h.id ? "Editar webhook" : "Novo webhook", `
      <label class="f"><span>URL de destino</span><input class="in" name="url" value="${esc(h.url || "")}" placeholder="https://…" required></label>
      <div class="sect">Quando enviar</div>
      ${Object.entries(EVLABEL).map(([k, l]) => `<label class="check"><input type="checkbox" name="ev" value="${k}" ${ev.includes(k) ? "checked" : ""}> ${l}</label>`).join("")}
      <label class="check" style="margin-top:14px"><input type="checkbox" name="active" ${h.active !== false ? "checked" : ""}> Ativo</label>
    `, async (f) => {
      await api("webhook_save", { id: h.id, url: f.url.value, events: [...f.querySelectorAll('[name="ev"]:checked')].map((i) => i.value), active: f.active.checked });
      toast("Webhook guardado"); route();
    });
  }

  // ---------- Definições ----------
  async function pageSettings() {
    const [s, h] = await Promise.all([api("settings"), api("health")]);
    view().innerHTML = top("Definições", "As leis do teu reino: pagamento, notificações e segurança") + `
      <form id="settingsForm" class="grid g2 stack">
        <section class="card"><h2>Pagamento por referência</h2>
          <div class="grid g2 form2">
            <label class="f"><span>Entidade</span><input class="in" name="entity" value="${esc(s.entity)}" inputmode="numeric"></label>
            <label class="f"><span>Referência</span><input class="in" name="reference" value="${esc(s.reference)}" inputmode="numeric"></label>
          </div>
          <label class="f"><span>Validade da referência</span><div class="pfx"><input class="in" name="reference_hours" type="number" min="1" max="168" value="${esc(s.reference_hours)}"><span>horas</span></div><small>Depois disto, o pedido sem comprovativo passa a “Expirado” e vai para a Recuperação.</small></label>
          <label class="f"><span>Nome do negócio</span><input class="in" name="business_name" value="${esc(s.business_name)}"></label>
        </section>
        <section class="card"><h2>Notificações de venda</h2>
          <label class="f"><span>O teu e-mail</span><input class="in" name="notify_email" type="email" value="${esc(s.notify_email)}" placeholder="tu@exemplo.com"><small>Recebes um e-mail com o logótipo da Midas, o produto e o valor sempre que um cliente envia o comprovativo.</small></label>
          <dl class="kv small" style="margin:6px 0 14px">
            <dt>Envio de e-mails</dt><dd class="${h.resend ? "ok" : "no"}">${h.resend ? "Ligado" : "Falta o RESEND_API_KEY"}</dd>
            <dt>Remetente</dt><dd>${esc(h.email_from)}</dd>
            <dt>Base de dados</dt><dd class="${h.db ? "ok" : "no"}">${h.db ? "Ligada" : "Sem ligação"}</dd>
          </dl>
          <button type="button" class="btn" data-act="testEmail" ${h.resend ? "" : "disabled"}>${ic("mail")} Enviar e-mail de teste</button>
        </section>
        <section class="card"><h2>${ic("shield")} Segurança</h2>
          <dl class="kv small" style="margin:0 0 14px">
            <dt>Força da palavra-passe</dt><dd class="${h.pw_strength >= 4 ? "ok" : h.pw_strength >= 3 ? "" : "no"}">${["Muito fraca", "Fraca", "Fraca", "Razoável", "Forte", "Muito forte"][h.pw_strength] || "—"}</dd>
            <dt>Tentativas de entrada</dt><dd>bloqueio de 15 min após 8 erros</dd>
            <dt>Sessão</dt><dd>expira ao fim de 14 dias</dd>
          </dl>
          <details class="pwbox"><summary class="btn">Mudar a palavra-passe</summary>
            <label class="f"><span>Palavra-passe atual</span><input class="in" id="pwCur" type="password" autocomplete="current-password"></label>
            <label class="f"><span>Nova palavra-passe</span><input class="in" id="pwNew" type="password" autocomplete="new-password" minlength="10"><small>10 ou mais caracteres, com maiúsculas, números ou símbolos. Termina a sessão nos outros aparelhos.</small></label>
            <button type="button" class="btn dark" data-act="pwChange">Guardar palavra-passe</button>
          </details>
          <button type="button" class="btn red" data-act="logoutAll" style="margin-top:10px">Terminar sessão em todos os dispositivos</button>
          <p class="small muted" style="margin:10px 0 0">Usa isto se perderes um telemóvel ou se alguém souber a tua palavra-passe (e muda-a logo acima).</p>
        </section>
        <section class="card"><h2>${ic("people")} Afiliados e app</h2>
          <label class="f"><span>Comissão padrão para novos afiliados</span><div class="pfx"><input class="in" name="affiliate_pct" type="number" min="0" max="90" value="${esc(s.affiliate_pct ?? 30)}"><span>%</span></div></label>
          <button type="button" class="btn dark" data-act="install">${ic("down")} Instalar a app MidasPay neste dispositivo</button>
          <p class="small muted" style="margin:10px 0 0">No iPhone: botão Partilhar do Safari → "Adicionar ao ecrã principal".</p>
        </section>
        <section class="card" style="grid-column:1/-1"><h2>Mensagem de recuperação (WhatsApp)</h2>
          <label class="f"><textarea class="in" name="recovery_message" rows="4">${esc(s.recovery_message)}</textarea>
          <small>Variáveis: {nome} {produto} {valor} {entidade} {referencia} {link}. O {link} abre o pedido do cliente já com a referência.</small></label>
        </section>
        <div><button class="btn gold" type="submit">Guardar definições</button></div>
      </form>`;
    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await api("settings_save", { entity: f.entity.value, reference: f.reference.value, reference_hours: Number(f.reference_hours.value), business_name: f.business_name.value, notify_email: f.notify_email.value.trim(), recovery_message: f.recovery_message.value, affiliate_pct: Number(f.affiliate_pct.value) });
        cache.settings = null;
        toast("Definições guardadas");
      } catch (x) { toast(x.message, true); }
    });
  }

  // ---------- Afiliados ----------
  const AFSTATUS = { pending: ["Por aprovar", "s-review"], active: ["Ativo", "s-paid"], blocked: ["Bloqueado", "s-cancelled"] };
  async function pageAffiliates() {
    const r = await api("affiliates");
    cache.affiliates = r;
    const pend = r.affiliates.filter((a) => a.status === "pending").length;
    const due = r.affiliates.reduce((t, a) => t + a.due, 0);
    view().innerHTML = top("Afiliados", "Os aliados que espalham o teu toque e ganham com ele") + `
      <div class="grid g3" style="margin-bottom:14px">
        <div class="stat" style="--c:var(--gold)"><span class="k">Por aprovar</span><span class="v">${pend}</span><span class="m">pedidos novos</span></div>
        <div class="stat" style="--c:var(--paid)"><span class="k">Afiliados ativos</span><span class="v">${r.affiliates.filter((a) => a.status === "active").length}</span><span class="m">comissão padrão ${r.default_pct}%</span></div>
        <div class="stat" style="--c:#B7791F"><span class="k">Comissões a pagar</span><span class="v" style="font-size:22px">${kz(due)}</span><span class="m">de vendas já confirmadas</span></div>
      </div>
      <section class="card" style="margin-bottom:14px"><h2>Página de inscrição</h2>
        <p class="small muted" style="margin:0 0 6px">Partilha este link com quem quer vender o teu produto. Os pedidos aparecem aqui para aprovares.</p>
        <div class="linkbox"><code>${esc(r.site)}/afiliados</code><a class="btn sm" href="/afiliados" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button class="btn sm" data-copy="${esc(r.site)}/afiliados">Copiar</button></div></section>
      <section class="card" style="padding:6px 14px"><div class="list">${r.affiliates.length ? r.affiliates.map((a) => `
        <div class="li" style="cursor:default;flex-wrap:wrap"><span class="av">${esc(initials(a.name))}</span>
          <span class="t"><b>${esc(a.name)} <span class="muted small">· ${esc(a.code)}</span></b><span>+244 ${esc(fmtPhone(a.phone))} · ${a.commission_pct}% · ${a.sales} vendas · ${kz(a.revenue)}</span>${a.channel ? `<span>${esc(a.channel)}</span>` : ""}</span>
          <span class="row">${(() => { const st = AFSTATUS[a.status] || [a.status, ""]; return `<span class="pill ${st[1]}">${st[0]}</span>`; })()}
            ${a.status === "pending" ? `<button class="btn sm green" data-aff-approve="${a.id}">Aprovar</button>` : ""}
            ${a.status === "active" ? `<a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/244${esc(a.phone)}?text=${encodeURIComponent(`Olá ${a.name.split(" ")[0]}! O teu acesso de afiliado foi aprovado. O teu painel com os teus links e comissões: ${r.site}/afiliado?k=${a.token}`)}">${ic("wa")} Enviar painel</a>` : ""}
            ${a.due > 0 ? `<button class="btn sm" data-aff-pay="${a.id}">Marcar ${kz(a.due)} como pago</button>` : ""}
            <button class="btn sm" data-aff-edit="${a.id}">Editar</button>
          </span></div>`).join("") : `<div class="empty"><b>Ainda sem aliados</b>Partilha a página de inscrição para começares a receber pedidos.</div>`}</div></section>`;
  }
  function affiliateModal(a) {
    modal("Editar afiliado", `
      <label class="f"><span>Nome</span><input class="in" name="name" value="${esc(a.name)}"></label>
      <div class="grid g2 form2"><label class="f"><span>Telefone</span><input class="in" name="phone" value="${esc(a.phone)}" inputmode="numeric"></label>
      <label class="f"><span>Comissão</span><div class="pfx"><input class="in" name="commission_pct" type="number" min="0" max="90" value="${a.commission_pct}"><span>%</span></div></label></div>
      <label class="f"><span>E-mail</span><input class="in" name="email" value="${esc(a.email)}"></label>
      <label class="f"><span>Estado</span><select class="in" name="status">${Object.entries(AFSTATUS).map(([k, v]) => `<option value="${k}" ${a.status === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>
      <div class="linkbox"><code>${esc(cache.affiliates.site)}/afiliado?k=${esc(a.token)}</code><button type="button" class="btn sm" data-copy="${esc(cache.affiliates.site)}/afiliado?k=${esc(a.token)}">Copiar painel</button></div>
      <p class="small muted">O link do painel é privado: dá acesso às comissões deste afiliado.</p>
    `, async (f) => {
      await api("affiliate_save", { id: a.id, name: f.name.value, phone: f.phone.value, email: f.email.value, commission_pct: Number(f.commission_pct.value), status: f.status.value });
      toast("Afiliado guardado"); route();
    }, `<button type="button" class="btn red" data-aff-del="${a.id}">Apagar</button>`);
  }

  // ---------- Modal genérico ----------
  function modal(title, body, onSave, extraBtn = "") {
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<form class="modal" novalidate><div class="modal-h"><h3>${title}</h3><button type="button" data-act="x" aria-label="Fechar">×</button></div>
      <div class="modal-b">${body}</div><div class="modal-f">${extraBtn}<span class="sp"></span><button type="button" class="btn" data-act="x">Cancelar</button><button class="btn gold" type="submit">Guardar</button></div></form>`;
    document.body.appendChild(bg);
    const f = bg.querySelector("form");
    const close = () => bg.remove();
    bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest('[data-act="x"]')) close(); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = f.querySelector('button[type="submit"]'); b.disabled = true;
      try { await onSave(f); close(); } catch (x) { toast(x.message, true); b.disabled = false; }
    });
    f.addEventListener("input", (e) => {
      if (e.target.name === "image_url" || e.target.name === "banner_url") e.target.parentNode.querySelector(".pv").style.backgroundImage = `url('${e.target.value}')`;
    });
    f.addEventListener("change", async (e) => {
      const up = e.target.dataset.upload;
      if (!up || !e.target.files[0]) return;
      const lab = e.target.parentNode; lab.firstChild.textContent = "A enviar…";
      try {
        const url = await uploadImage(e.target.files[0]);
        const inp = f.querySelector(`[name="${up}"]`); inp.value = url;
        inp.parentNode.querySelector(".pv").style.backgroundImage = `url('${url}')`;
        toast("Imagem enviada");
      } catch (x) { toast(x.message, true); }
      lab.firstChild.textContent = "Enviar";
    });
    const first = f.querySelector(".modal-b input:not([type=checkbox]):not([type=file])"); if (first && innerWidth > 700) first.focus();
    return bg;
  }

  // ---------- Ações globais ----------
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-cdays],[data-clevel],[data-dl],[data-aff-approve],[data-aff-pay],[data-aff-edit],[data-aff-del],[data-bump-toggle],[data-act],[data-period],[data-filter],[data-ofilter],[data-copy],[data-edit-product],[data-edit-checkout],[data-edit-hook],[data-del-hook],[data-test-hook],[data-rec-wa],[data-rec-mail]");
    if (!t) return;
    const d = t.dataset;
    try {
      if (d.act === "logout") { await api("logout", {}); showLogin(); }
      else if (d.act === "more") {
        const bg = document.createElement("div"); bg.className = "sheet-bg";
        bg.innerHTML = `<div class="sheet"><div class="grab"></div>${NAV.filter((n) => !TABS.includes(n[0])).map(([k, l, i]) => `<a href="#/${k}">${ic(i)}${l}</a>`).join("")}<button class="item" data-act="logout">${ic("out")}Sair</button></div>`;
        bg.addEventListener("click", (ev) => { if (ev.target === bg || ev.target.closest("a")) bg.remove(); });
        document.body.appendChild(bg);
      }
      else if (d.period) { period = Number(d.period); pageDash(); }
      else if (d.filter !== undefined && t.classList.contains("stat")) { e.preventDefault(); orderFilter = d.filter; location.hash = "#/vendas"; }
      else if (d.ofilter !== undefined) { orderFilter = d.ofilter; pageOrders(); }
      else if (d.copy) copy(d.copy);
      else if (d.act === "newProduct") productModal();
      else if (d.editProduct) productModal((cache.products || []).find((p) => p.id === Number(d.editProduct)));
      else if (d.act === "delProduct") { if (confirm("Apagar este produto? Se já tiver vendas, fica apenas inativo.")) { document.querySelector(".modal-bg").remove(); const r = await api("product_delete", { id: Number(d.id) }); toast(r.archived ? "Produto desativado (tem vendas)" : "Produto apagado"); route(); } }
      else if (d.act === "newCheckout") { if (!(cache.products || []).length) return toast("Cria um produto primeiro.", true); checkoutModal(); }
      else if (d.editCheckout) checkoutModal((cache.checkouts || []).find((c) => c.id === Number(d.editCheckout)));
      else if (d.act === "delCheckout") { if (confirm("Apagar este checkout? O link deixa de funcionar.")) { document.querySelector(".modal-bg").remove(); await api("checkout_delete", { id: Number(d.id) }); toast("Checkout apagado"); route(); } }
      else if (d.act === "newHook") hookModal();
      else if (d.editHook) hookModal(cache.hooks.hooks.find((h) => h.id === Number(d.editHook)));
      else if (d.delHook) { if (confirm("Apagar este webhook?")) { await api("webhook_delete", { id: Number(d.delHook) }); toast("Webhook apagado"); route(); } }
      else if (d.testHook) { t.disabled = true; const r = await api("webhook_test", { id: Number(d.testHook) }); toast("Resposta: " + r.status); route(); }
      else if (d.cdays !== undefined) { camp.days = Number(d.cdays); pageCampaigns(); }
      else if (d.clevel) { camp.level = d.clevel; pageCampaigns(); }
      else if (d.act === "metaTest") { t.disabled = true; const out = document.getElementById("metaTestOut"); out.textContent = "A testar…"; const r = await api("meta_test", {}); out.innerHTML = `${esc(r.capi)}<br>${esc(r.ads)}`; t.disabled = false; }
      else if (d.dl) { await downloadPlaque(d.dl); }
      else if (d.act === "install") { await installApp(); }
      else if (d.act === "pwChange") {
        try { await api("password_change", { current: document.getElementById("pwCur").value, password: document.getElementById("pwNew").value }); toast("Palavra-passe alterada"); pageSettings(); }
        catch (x) { toast(x.message, true); }
      }
      else if (d.act === "logoutAll") { if (confirm("Terminar a sessão em todos os dispositivos? Continuas com a sessão aberta neste.")) { await api("logout_all", {}); toast("Sessões terminadas nos outros dispositivos"); } }
      else if (d.affApprove) { const a = cache.affiliates.affiliates.find((x) => x.id === Number(d.affApprove)); await api("affiliate_save", { ...a, status: "active" }); toast("Afiliado aprovado. Envia-lhe o painel pelo WhatsApp."); pageAffiliates(); }
      else if (d.affPay) { if (confirm("Confirmas que já pagaste estas comissões ao afiliado?")) { const r = await api("affiliate_payout", { id: Number(d.affPay) }); toast(`${kz(r.total)} marcados como pagos`); pageAffiliates(); } }
      else if (d.affEdit) affiliateModal(cache.affiliates.affiliates.find((x) => x.id === Number(d.affEdit)));
      else if (d.affDel) { if (confirm("Apagar este afiliado? As vendas dele ficam sem afiliado.")) { document.querySelector(".modal-bg").remove(); await api("affiliate_delete", { id: Number(d.affDel) }); toast("Afiliado apagado"); pageAffiliates(); } }
      else if (d.bumpToggle) {
        const [cid, idx, to] = d.bumpToggle.split(":").map(Number);
        t.disabled = true;
        await api("bump_toggle", { checkout_id: cid, index: idx, active: !!to });
        toast(to ? "Order bump ligado" : "Order bump desligado");
        pageCheckouts();
      }
      else if (d.recWa) { api("recovery_touch", { id: d.recWa }).catch(() => {}); }
      else if (d.recMail) { t.disabled = true; await api("recovery_email", { id: d.recMail }); toast("E-mail de recuperação enviado"); pageRecovery(); }
      else if (d.act === "testEmail") { t.disabled = true; await api("test_email", {}); toast("E-mail de teste enviado. Vê a tua caixa de entrada."); t.disabled = false; }
    } catch (x) { toast(x.message, true); if (t.disabled !== undefined) t.disabled = false; }
  });
  document.addEventListener("submit", async (e) => {
    const f = e.target.closest("[data-pixels]");
    if (!f) return;
    e.preventDefault();
    try {
      await api("pixels_save", { id: Number(f.dataset.pixels), pixels: { facebook: f.facebook.value, tiktok: f.tiktok.value, google: f.google.value, google_conversion: f.google_conversion.value, custom_head: f.custom_head.value } });
      toast("Pixels guardados");
    } catch (x) { toast(x.message, true); }
  });
  window.addEventListener("hashchange", () => { if (document.getElementById("view")) route(); });

  // ---------- App instalável (PWA) ----------
  let deferredInstall = null;
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
  function updateInstallButtons() {
    document.querySelectorAll('[data-act="install"]').forEach((b) => { b.hidden = isStandalone() || !(deferredInstall || isIOS()); });
  }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; updateInstallButtons(); });
  window.addEventListener("appinstalled", () => { deferredInstall = null; updateInstallButtons(); toast("MidasPay instalada ✓"); });
  async function installApp() {
    if (isStandalone()) return toast("A MidasPay já está instalada neste dispositivo.");
    if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; updateInstallButtons(); return; }
    if (isIOS()) return toast("No Safari: botão Partilhar → Adicionar ao ecrã principal");
    toast("Abre o menu do navegador e escolhe “Instalar app” ou “Adicionar ao ecrã principal”.");
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/midas-sw.js", { scope: "/midas" }).catch(() => {});

  // ---------- Arranque ----------
  (async () => {
    try { await api("me"); shell(); route(); setInterval(refreshBadge, 60000); }
    catch (_) { showLogin(); }
  })();
})();
