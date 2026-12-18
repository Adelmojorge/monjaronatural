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
    refunded: ["Reembolsada", "s-cancelled"],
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
    if (r.status === 401 && !["login", "register", "reset_confirm", "reset_request"].includes(action)) { showLogin(); throw new Error(j.error || "Sessão terminada."); }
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
    play: "M21 3H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5v2h8v-2h5a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 14H3V5h18v12zM10 7.5v7l6-3.5-6-3.5z",
    tag: "M21.4 11.6 12.4 2.6A2 2 0 0 0 11 2H4a2 2 0 0 0-2 2v7c0 .6.2 1.1.6 1.4l9 9c.4.4.9.6 1.4.6s1-.2 1.4-.6l7-7c.4-.4.6-.9.6-1.4s-.2-1-.6-1.4zM5.5 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z",
    wallet: "M21 7.3V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2.3A2 2 0 0 0 22 15V9a2 2 0 0 0-1-1.7zM20 9v6h-7V9h7zM5 19V5h14v2h-6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h6v2H5zm11-5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
    bank: "M4 10h3v7H4v-7zm6.5 0h3v7h-3v-7zM2 19h20v3H2v-3zm15-9h3v7h-3v-7zM12 1 2 6v2h20V6L12 1z",
    globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.9a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.4 1.1-2.8 1.9-4zM4.3 14a8.2 8.2 0 0 1 0-4h3.4c-.1.7-.1 1.3-.1 2s0 1.3.1 2H4.3zm.8 2h3c.3 1.3.8 2.5 1.4 3.6A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.3-3.6C8.9 5.5 8.4 6.7 8.1 8zM12 20c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.4-1.1 2.8-1.9 4zm2.3-6H9.7c-.1-.7-.2-1.3-.2-2s.1-1.3.2-2h4.6c.1.7.2 1.3.2 2s-.1 1.3-.2 2zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h3a8 8 0 0 1-4.4 3.6zm1.8-5.6c.1-.7.1-1.3.1-2s0-1.3-.1-2h3.4a8.2 8.2 0 0 1 0 4h-3.4z",
    check: "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z",
    up: "M7.4 15.4 12 10.8l4.6 4.6L18 14l-6-6-6 6z",
    dn: "M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z",
    store: "M20 4H4v2h16V4zm1 10v-2l-1-5H4l-1 5v2h1v6h10v-6h4v6h2v-6h1zm-9 4H6v-4h6v4z",
    bell: "M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z",
    cam: "M12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8-3h-3.2L15 4H9L7.2 6H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2z",
    arrow: "M12 4l-1.4 1.4 5.6 5.6H4v2h12.2l-5.6 5.6L12 20l8-8-8-8z",
    trend: "M16 6l2.3 2.3-4.9 4.9-4-4L2 16.6 3.4 18l6-6 4 4 6.3-6.3L22 12V6h-6z",
  };
  const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;

  // [rota, nome, ícone, grupo]
  const NAV_ALL = [
    ["painel", "Painel", "dash", "Vender"], ["vendas", "Vendas", "sales", "Vender"], ["recuperacao", "Recuperação", "rec", "Vender"], ["financeiro", "Financeiro", "wallet", "Vender"],
    ["produtos", "Produtos", "prod", "Produtos"], ["conteudo", "Área de membros", "play", "Produtos"], ["checkouts", "Checkouts", "cart", "Produtos"], ["cupoes", "Cupões", "tag", "Produtos"],
    ["afiliados", "Afiliados", "people", "Crescer"], ["campanhas", "Campanhas", "chart", "Crescer"], ["rastreamento", "Rastreamento", "track", "Crescer"], ["webhooks", "Webhooks", "hook", "Crescer"], ["jornada", "Jornada", "crown", "Crescer"],
    ["definicoes", "Definições", "gear", "Conta"], ["plataforma", "Plataforma", "globe", "Conta"],
  ];
  let NAV = NAV_ALL.filter((n) => n[0] !== "plataforma");
  const TABS = ["painel", "vendas", "produtos", "financeiro"];
  let reviewCount = 0, platReview = 0;
  let cache = {};
  let ME = null; // { producer, onboarding, platform }
  const firstName = () => ((ME && ME.producer && ME.producer.name) || "").split(" ")[0];
  // Fotografia de perfil (ou iniciais, se não houver)
  const avatar = (p, cls = "") => p && p.avatar_url
    ? `<span class="av ${cls}"><img class="avimg" src="${esc(p.avatar_url)}" alt=""></span>`
    : `<span class="av ${cls}">${esc(initials((p && p.name) || "?"))}</span>`;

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
          <input type="email" name="email" placeholder="E-mail" autocomplete="username" aria-label="E-mail" inputmode="email" style="margin-bottom:10px">
          <input type="password" name="password" placeholder="Palavra-passe" autocomplete="current-password" required aria-label="Palavra-passe">
          <button class="btn gold" type="submit">Entrar no reino</button>
          <div class="err" id="loginErr" role="alert"></div>
          <div class="login-links"><button type="button" class="forgot" id="forgotBtn">Esqueci a palavra-passe</button><button type="button" class="forgot strong" id="signupBtn">Criar conta grátis</button></div>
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
    const lift = () => { if (innerWidth < 900) story.querySelector(".story-text").style.bottom = (lf.offsetHeight + 34) + "px"; };
    const signupView = () => {
      lf.classList.add("tall");
      lf.innerHTML = `${brand}
        <p class="note">Cria a tua conta de produtor e começa a vender cursos, e-books e mentorias. Sem mensalidade: só pagas quando vendes.</p>
        <input name="name" placeholder="Nome e apelido" autocomplete="name" required aria-label="Nome e apelido">
        <input name="business_name" placeholder="Nome da marca ou negócio (opcional)" aria-label="Nome da marca" style="margin-top:10px">
        <input name="email" type="email" placeholder="E-mail" autocomplete="email" inputmode="email" required aria-label="E-mail" style="margin-top:10px">
        <input name="phone" type="tel" placeholder="WhatsApp (923 000 000)" autocomplete="tel-national" inputmode="numeric" aria-label="WhatsApp" style="margin-top:10px">
        <input name="password" type="password" placeholder="Palavra-passe (8 ou mais caracteres)" autocomplete="new-password" minlength="8" required aria-label="Palavra-passe" style="margin-top:10px">
        <button class="btn gold" type="submit">Criar a minha conta</button>
        <div class="err" id="loginErr" role="alert"></div>
        <p class="tos">Ao criar conta aceitas vender apenas produtos legítimos e cumprir a garantia que prometes.</p>
        <button type="button" class="forgot" id="backLogin">Já tenho conta · Entrar</button>`;
      lf.querySelector("#backLogin").onclick = () => { clearTimeout(storyTimer); history.replaceState(null, "", "/midas"); showLogin(); };
      lf.phone.addEventListener("input", (e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 9); e.target.value = d.replace(/^(\d{3})(\d{0,3})(\d{0,3}).*/, (m, a, b, c) => [a, b, c].filter(Boolean).join(" ")); });
      lf.onsubmit = async (e) => {
        e.preventDefault();
        const err = lf.querySelector("#loginErr"), btn = lf.querySelector('button[type="submit"]');
        err.textContent = ""; btn.disabled = true; btn.textContent = "A criar a conta…";
        try {
          await api("register", { name: lf.name.value, business_name: lf.business_name.value, email: lf.email.value, phone: lf.phone.value, password: lf.password.value });
          history.replaceState(null, "", "/midas#/painel"); clearTimeout(storyTimer); await boot(); toast("Conta criada. Bem-vindo à MidasPay ✨");
        } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = "Criar a minha conta"; }
      };
      lift();
      lf.name.focus();
    };
    const forgotView = () => {
      lf.innerHTML = `${brand}
        <p class="note">Escreve o e-mail da tua conta: enviamos-te um link para criares uma palavra-passe nova.</p>
        <input name="email" type="email" placeholder="E-mail da conta" autocomplete="email" inputmode="email" aria-label="E-mail" value="${esc((lf.email && lf.email.value) || "")}">
        <button class="btn gold" type="button" id="sendReset">Enviar link de recuperação</button>
        <div class="err" id="loginErr" role="alert"></div>
        <button type="button" class="forgot" id="backLogin">Voltar a entrar</button>`;
      lf.querySelector("#backLogin").onclick = () => { clearTimeout(storyTimer); showLogin(); };
      lf.querySelector("#sendReset").onclick = async (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = "A enviar…";
        try {
          const r = await api("reset_request", { email: lf.email ? lf.email.value.trim() : "" });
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
          history.replaceState(null, "", "/midas"); clearTimeout(storyTimer); await boot(); toast("Palavra-passe nova guardada");
        } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = "Guardar e entrar"; }
      };
      if (innerWidth < 900) story.querySelector(".story-text").style.bottom = (lf.offsetHeight + 34) + "px";
    };
    document.getElementById("forgotBtn").onclick = forgotView;
    document.getElementById("signupBtn").onclick = signupView;
    if (resetToken) { resetView(); return; }
    if (new URLSearchParams(location.search).has("criar") || location.hash === "#criar") { signupView(); return; }
    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "A abrir os portões…";
      try { await api("login", { email: e.target.email.value.trim(), password: e.target.password.value }); clearTimeout(storyTimer); await boot(); }
      catch (x) { document.getElementById("loginErr").textContent = x.message; btn.disabled = false; btn.textContent = "Entrar no reino"; }
    });
  }

  // ---------- Estrutura ----------
  function shell() {
    root.innerHTML = `
      <aside class="side">
        <div class="brand"><img src="/midas/logo-dark.svg" alt="MidasPay"></div>
        <a class="who" href="#/definicoes" id="who"></a>
        <nav class="nav" id="nav"></nav>
        <a class="jmini" href="#/jornada" id="jminiSide"></a>
        <button class="out" data-act="logout">Sair</button>
      </aside>
      <main class="main">
        <header class="tbar">
          <label class="tb-search">${ic("search")}<input id="gsearch" type="search" placeholder="Procurar vendas por cliente, telefone ou n.º do pedido…" aria-label="Procurar vendas" autocomplete="off"><kbd>/</kbd></label>
          <div class="tb-r">
            <a class="tb-ic" href="#/vendas" id="tbBell" title="Vendas por confirmar" aria-label="Vendas por confirmar">${ic("bell")}</a>
            <button class="btn sm gold" data-act="newProduct">${ic("plus")} Novo produto</button>
            <button class="tb-me" data-act="meMenu" id="tbMe" aria-haspopup="menu" aria-label="A minha conta"></button>
          </div>
        </header>
        <div class="mtop"><img src="/midas/logo-dark.svg" alt="MidasPay"><button data-act="meMenu" id="mtopMe" aria-label="A minha conta" style="padding:0"></button></div>
        <div id="view"></div>
      </main>
      <a class="jstrip" href="#/jornada" id="jminiMob" aria-label="A tua jornada"></a>
      <nav class="tabbar" id="tabbar"></nav>`;
    paintNav();
    loadJourney();
    const gs = document.getElementById("gsearch");
    gs.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { orderQuery = gs.value.trim(); orderFilter = ""; if (location.hash.startsWith("#/vendas")) route(); else location.hash = "#/vendas"; }
      if (e.key === "Escape") gs.blur();
    });
    if (!shell._keys) {
      shell._keys = true;
      document.addEventListener("keydown", (e) => {
        if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector(".modal-bg")) { const g = document.getElementById("gsearch"); if (g) { e.preventDefault(); g.focus(); } }
      });
    }
  }

  // Menu da conta (foto, definições, sair)
  function meMenu(anchor) {
    document.querySelectorAll(".menu").forEach((m) => m.remove());
    const p = ME.producer;
    const m = document.createElement("div");
    m.className = "menu"; m.setAttribute("role", "menu");
    m.innerHTML = `<div class="mh">${avatar(p)}<div style="min-width:0"><b>${esc(p.name)}</b><span>${esc(p.email)}</span></div></div>
      <button data-act="avatarPick" role="menuitem">${ic("cam")} ${p.avatar_url ? "Mudar foto de perfil" : "Pôr foto de perfil"}</button>
      <a href="#/definicoes" role="menuitem">${ic("gear")} Definições da conta</a>
      <a href="#/financeiro" role="menuitem">${ic("wallet")} Financeiro</a>
      <a href="/pay" target="_blank" rel="noopener" role="menuitem">${ic("open")} Página da MidasPay</a>
      <hr><button data-act="logout" role="menuitem">${ic("out")} Terminar sessão</button>`;
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    m.style.top = (r.bottom + 8) + "px";
    m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + "px";
    setTimeout(() => {
      const off = (e) => { if (!m.contains(e.target) || e.target.closest("a,button")) { setTimeout(() => m.remove(), 0); document.removeEventListener("click", off, true); } };
      document.addEventListener("click", off, true);
    });
  }

  // Foto de perfil: recorta ao centro, reduz para 400×400 e envia
  function pickAvatar() {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      if (f.size > 15e6) return toast("A imagem é demasiado grande (máx. 15 MB).", true);
      try {
        const url = URL.createObjectURL(f);
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
        const side = Math.min(img.naturalWidth, img.naturalHeight), sz = 400;
        const cv = document.createElement("canvas"); cv.width = cv.height = sz;
        cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, sz, sz);
        URL.revokeObjectURL(url);
        const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.88));
        toast("A carregar a foto…");
        const r = await fetch("/api/admin?a=upload", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob, credentials: "same-origin" });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || "Falhou o envio.");
        ME.producer = await api("avatar_save", { avatar_url: j.url });
        paintNav(); toast("Foto de perfil atualizada ✓");
        if ((location.hash || "").startsWith("#/definicoes") || (location.hash || "#/painel").startsWith("#/painel") || !location.hash) route();
      } catch (x) { toast(x.message || "Não foi possível ler a imagem.", true); }
    };
    inp.click();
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
    let lastG = "";
    nav.innerHTML = NAV.map(([k, l, i, g]) => {
      const head = g !== lastG ? `<span class="grp">${g}</span>` : ""; lastG = g;
      const badge = k === "vendas" && reviewCount ? reviewCount : k === "plataforma" && platReview ? platReview : 0;
      return `${head}<a href="#/${k}" class="${cur === k ? "on" : ""}">${ic(i)}${l}${badge ? `<span class="badge">${badge}</span>` : ""}</a>`;
    }).join("");
    const who = document.getElementById("who");
    if (who && ME) who.innerHTML = `${avatar(ME.producer, "sm")}<span><b>${esc(ME.producer.business_name || ME.producer.name)}</b><small>${ME.producer.owner ? "Administração MidasPay" : esc(ME.producer.email)}</small></span>`;
    const tm = document.getElementById("tbMe"), mm = document.getElementById("mtopMe"), bell = document.getElementById("tbBell");
    if (tm && ME) tm.innerHTML = `${avatar(ME.producer)}<b>${esc(firstName())}</b>`;
    if (mm && ME) mm.innerHTML = avatar(ME.producer, "sm");
    if (bell) { const n = reviewCount + platReview; bell.innerHTML = ic("bell") + (n ? `<i>${n}</i>` : ""); bell.href = platReview && !reviewCount ? "#/plataforma/confirmar" : "#/vendas"; }
    document.getElementById("tabbar").innerHTML = TABS.map((k) => {
      const [, l, i] = NAV.find((n) => n[0] === k);
      return `<a href="#/${k}" class="${cur === k ? "on" : ""}">${ic(i)}${l}${k === "vendas" && reviewCount ? `<span class="dot">${reviewCount}</span>` : ""}</a>`;
    }).join("") + `<button data-act="more" class="${TABS.includes(cur) ? "" : "on"}">${ic("more")}Mais</button>`;
  }
  const view = () => document.getElementById("view");
  const top = (title, sub, right = "") => `<div class="top"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${right}</div>`;

  async function refreshBadge() {
    try {
      const s = await api("orders", undefined, "&status=review"); reviewCount = (s.counts && s.counts.review) || 0;
      if (ME && ME.producer.owner) { const a = await api("orders", undefined, "&status=review&scope=all"); platReview = Math.max(0, ((a.counts && a.counts.review) || 0) - reviewCount); }
      paintNav();
    } catch (_) {}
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
        case "conteudo": await pageContent(arg); break;
        case "cupoes": await pageCoupons(); break;
        case "financeiro": await pageFinance(); break;
        case "plataforma": if (ME && ME.producer.owner) { await pagePlatform(arg); break; } location.hash = "#/painel"; break;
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
    const n = firstName() || "Midas";
    return h < 5 ? `Ainda acordado, ${n}?` : h < 12 ? `Bom dia, ${n}.` : h < 19 ? `Boa tarde, ${n}.` : `Boa noite, ${n}.`;
  }
  let dashMetric = "revenue";
  function delta(cur, prev) {
    if (!prev && !cur) return `<span class="delta flat">—</span>`;
    if (!prev) return `<span class="delta up">Novo</span>`;
    const d = Math.round(((cur - prev) / prev) * 100);
    return d === 0 ? `<span class="delta flat">0%</span>` : `<span class="delta ${d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d)}%</span>`;
  }
  // Curva suave (Catmull-Rom → Bézier)
  function smooth(pts, lo = -Infinity, hi = Infinity) {
    const cl = (v) => Math.max(lo, Math.min(hi, v));
    if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      // Pontos de controlo presos à altura dos vizinhos: a curva nunca passa abaixo do zero nem acima do pico
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, cl(Math.max(Math.min(p1[1], p2[1]), Math.min(Math.max(p1[1], p2[1]), p1[1] + (p2[1] - p0[1]) / 6)))];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, cl(Math.max(Math.min(p1[1], p2[1]), Math.min(Math.max(p1[1], p2[1]), p2[1] - (p3[1] - p1[1]) / 6)))];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  }
  function spark(vals) {
    const W = 200, H = 36, max = Math.max(1, ...vals), n = Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => [(i / n) * W, H - 3 - (v / max) * (H - 6)]);
    const line = smooth(pts);
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${line} L${W},${H} L0,${H}Z"/><path class="l" d="${line}"/></svg>`;
  }
  const METRICS = { revenue: ["Faturação", (d) => d.revenue, (d) => d.prev_revenue, kz], paid: ["Vendas", (d) => d.paid, null, (n) => String(n)], visits: ["Visitas ao checkout", (d) => d.visits, null, (n) => String(n)] };
  function areaChart(series) {
    const [, get, getPrev, fmt] = METRICS[dashMetric];
    const W = 760, H = 240, pl = 0, pr = 0, pt = 14, pb = 26, n = series.length;
    const vals = series.map(get), prevs = getPrev ? series.map(getPrev) : [];
    const max = Math.max(1, ...vals, ...prevs) * 1.12;
    const x = (i) => pl + (n <= 1 ? (W - pl - pr) / 2 : (i / (n - 1)) * (W - pl - pr));
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const pts = vals.map((v, i) => [x(i), y(v)]);
    const line = smooth(pts);
    const prevLine = prevs.length && prevs.some(Boolean) ? smooth(prevs.map((v, i) => [x(i), y(v)])) : "";
    const grid = [0, .25, .5, .75, 1].map((f) => `<line class="gl" x1="0" x2="${W}" y1="${y(max * f / 1.12).toFixed(1)}" y2="${y(max * f / 1.12).toFixed(1)}"/>`).join("");
    const ylab = !vals.some(Boolean) && !prevs.some(Boolean) ? `<text class="ax" x="2" y="${(H - pb - 8).toFixed(1)}">Sem dados neste período</text>` : [.5, 1].map((f) => `<text class="ax" x="2" y="${(y(max * f / 1.12) - 6).toFixed(1)}" text-anchor="start">${fmt(Math.round(max * f / 1.12))}</text>`).join("");
    const step = Math.max(1, Math.ceil(n / 7));
    const xl = series.map((d, i) => (i % step === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < step / 2) ? `<text class="ax" x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${new Date(d.day + "T12:00").toLocaleDateString("pt-PT", { day: "numeric", month: "short" }).replace(".", "")}</text>` : "").join("");
    areaChart._s = { series, x, y, get, getPrev, fmt, W };
    return `<svg id="ach" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${METRICS[dashMetric][0]} por dia">
      <defs><linearGradient id="agr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2B54F" stop-opacity=".34"/><stop offset="1" stop-color="#E2B54F" stop-opacity="0"/></linearGradient>
      <linearGradient id="spk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2B54F" stop-opacity=".28"/><stop offset="1" stop-color="#E2B54F" stop-opacity="0"/></linearGradient></defs>
      ${grid}${ylab}
      ${prevLine ? `<path class="pv" d="${prevLine}" vector-effect="non-scaling-stroke"/>` : ""}
      <path d="${line} L${x(n - 1)},${H - pb} L${x(0)},${H - pb}Z" fill="url(#agr)"/>
      <path class="ln" d="${line}" vector-effect="non-scaling-stroke"/>
      ${xl}
      <line class="cur" id="achCur" x1="0" x2="0" y1="${pt}" y2="${H - pb}" visibility="hidden" vector-effect="non-scaling-stroke"/>
      <circle class="dot" id="achDot" r="4.5" visibility="hidden" vector-effect="non-scaling-stroke"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="transparent" id="achHit"/></svg>`;
  }
  function bindArea() {
    const svg = document.getElementById("ach"), tip = document.getElementById("achTip");
    if (!svg) return;
    const S = areaChart._s, n = S.series.length;
    const show = (clientX) => {
      const r = svg.getBoundingClientRect();
      const rel = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      const i = Math.round(rel * (n - 1));
      const d = S.series[i], cx = S.x(i), cy = S.y(S.get(d));
      const cur = document.getElementById("achCur"), dot = document.getElementById("achDot");
      cur.setAttribute("x1", cx); cur.setAttribute("x2", cx); cur.setAttribute("visibility", "visible");
      dot.setAttribute("cx", cx); dot.setAttribute("cy", cy); dot.setAttribute("visibility", "visible");
      tip.hidden = false;
      tip.innerHTML = `<b>${S.fmt(S.get(d))}</b><span>${new Date(d.day + "T12:00").toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" })} · ${d.paid} ${d.paid === 1 ? "venda" : "vendas"}${S.getPrev && S.getPrev(d) ? ` · antes ${S.fmt(S.getPrev(d))}` : ""}</span>`;
      const px = (cx / S.W) * r.width;
      tip.style.left = Math.max(70, Math.min(r.width - 70, px)) + "px";
      tip.style.top = Math.max(-6, (cy / 240) * r.height - 62) + "px";
    };
    svg.addEventListener("pointermove", (e) => show(e.clientX));
    svg.addEventListener("pointerdown", (e) => show(e.clientX));
    svg.addEventListener("pointerleave", () => { tip.hidden = true; ["achCur", "achDot"].forEach((id) => document.getElementById(id).setAttribute("visibility", "hidden")); });
  }
  async function pageDash() {
    const [s, h, st] = await Promise.all([api("stats", undefined, `&days=${period}`), api("health"), cache.settings ? Promise.resolve(cache.settings) : api("settings")]);
    cache.settings = st; cache.dash = s;
    const by = s.by;
    const totalOrders = Object.values(by).reduce((t, x) => t + x.n, 0);
    const ticket = by.paid.n ? by.paid.v / by.paid.n : 0;
    const prevTicket = s.prev.paid ? s.prev.revenue / s.prev.paid : 0;
    const conv = s.funnel.visits ? (by.paid.n / s.funnel.visits) * 100 : totalOrders ? (by.paid.n / totalOrders) * 100 : 0;
    reviewCount = by.review.n; paintNav();
    const needsSetup = h.owner && (!h.db || !h.resend || !h.notify_email);
    try { ME = await api("me"); paintNav(); } catch (_) {}
    const oracle = ORACLE[new Date().getDate() % ORACLE.length];
    const P = ME.producer;
    const per = period === 1 ? "hoje" : `nos últimos ${period} dias`;
    const vsTxt = period === 1 ? "vs. ontem" : `vs. ${period} dias anteriores`;
    const f = s.funnel, fmax = Math.max(1, f.visits, f.orders);
    const topMax = Math.max(1, ...s.top.map((t) => t.v));
    view().innerHTML = `<div class="top"><div class="hello">${avatar(P)}<div><h1>${greeting()}</h1><p>${esc(oracle)}</p></div></div>
        <div class="periods">${[[1, "Hoje"], [7, "7 dias"], [30, "30 dias"], [90, "90 dias"]].map(([d, l]) => `<button data-period="${d}" class="${period === d ? "on" : ""}">${l}</button>`).join("")}</div></div>
      ${onboardingCard()}
      ${P.status === "pending" ? `<section class="card setup" style="margin-bottom:16px"><h2>${ic("shield")} Conta em análise</h2><p class="small" style="margin:0">Já podes criar produtos e conteúdo. Os teus checkouts ficam ativos assim que a MidasPay aprovar a conta (normalmente no mesmo dia).</p></section>` : ""}
      ${needsSetup ? setupCard(h) : ""}
      ${h.pw_strength < 3 ? `<section class="card setup" style="margin-bottom:16px"><h2>${ic("shield")} Protege a tua conta</h2><p class="small" style="margin:0">A palavra-passe do painel é fraca. Em Definições → Segurança, muda-a para uma com 14 ou mais caracteres, com maiúsculas, números e símbolos.</p></section>` : ""}
      <div class="dash">
        <section class="card chartcard">
          <div class="cc-h">
            <div><span class="cc-k">${METRICS[dashMetric][0]} ${per}</span>
              <div class="cc-v"><strong>${dashMetric === "revenue" ? kz(by.paid.v) : dashMetric === "paid" ? by.paid.n : f.visits}</strong>
              ${dashMetric === "revenue" ? delta(by.paid.v, s.prev.revenue) : dashMetric === "paid" ? delta(by.paid.n, s.prev.paid) : ""}<small>${dashMetric !== "visits" ? vsTxt : "pessoas que abriram os teus checkouts"}</small></div></div>
            <div class="cc-tabs" role="tablist">${Object.entries(METRICS).map(([k, [l]]) => `<button data-metric="${k}" class="${dashMetric === k ? "on" : ""}" role="tab" aria-selected="${dashMetric === k}">${l.split(" ")[0]}</button>`).join("")}</div>
          </div>
          ${dashMetric === "revenue" ? `<div class="legend"><span><i></i>Este período</span><span><i class="prev"></i>Período anterior</span></div>` : ""}
          <div class="ach">${areaChart(s.series)}<div class="ach-tip" id="achTip" hidden></div></div>
        </section>
        <div class="sidecol">
          <section class="card balcard">
            ${P.owner ? `<span class="k">FATURAÇÃO TOTAL ${per.toUpperCase()}</span><span class="v">${kz(by.paid.v)}</span>
              <div class="rows"><div><span>Por confirmar</span><b>${kz(by.review.v)}</b></div><div><span>Aguardam pagamento</span><b>${kz(by.pending.v)}</b></div></div>
              <a class="btn gold" href="#/plataforma">${ic("globe")} Abrir a Plataforma</a>`
            : `<span class="k">SALDO DISPONÍVEL</span><span class="v">${kz(s.balance.available)}</span>
              <div class="rows"><div><span>A libertar</span><b>${kz(s.balance.pending)}</b></div><div><span>Faturação ${per}</span><b>${kz(by.paid.v)}</b></div></div>
              <a class="btn gold" href="#/financeiro">${ic("bank")} ${s.balance.available ? "Levantar dinheiro" : "Ver financeiro"}</a>`}
          </section>
          <a class="card todo ${by.review.n ? "hot" : ""}" href="#/vendas" data-filter="review"><span class="ti">${ic("sales")}</span><span><b>${by.review.n ? "Comprovativos por confirmar" : "Tudo em dia"}</b><span>${by.review.n ? (P.owner ? "Confirma para libertar o acesso" : "A MidasPay está a confirmar") : "Sem comprovativos à espera"}</span></span><em>${by.review.n || "✓"}</em></a>
          <a class="card todo" href="#/recuperacao"><span class="ti">${ic("rec")}</span><span><b>Recuperar vendas</b><span>${by.pending.n + by.expired.n} ${by.pending.n + by.expired.n === 1 ? "pedido ficou" : "pedidos ficaram"} a meio · ${kz(by.pending.v + by.expired.v)}</span></span><em>${ic("arrow")}</em></a>
        </div>
      </div>
      <div class="kpi4">
        <section class="card kpi"><span class="kh">Vendas pagas ${delta(by.paid.n, s.prev.paid)}</span><strong>${by.paid.n}</strong><small>${totalOrders} ${totalOrders === 1 ? "pedido" : "pedidos"} no total</small>${spark(s.series.map((d) => d.paid))}</section>
        <section class="card kpi"><span class="kh">Ticket médio ${delta(ticket, prevTicket)}</span><strong>${kz(ticket)}</strong><small>por venda paga</small>${spark(s.series.map((d) => (d.paid ? d.revenue / d.paid : 0)))}</section>
        <section class="card kpi"><span class="kh">Conversão</span><strong>${conv.toFixed(conv < 10 && conv > 0 ? 1 : 0).replace(".", ",")}%</strong><small>${s.funnel.visits ? "das visitas ao checkout" : "dos pedidos criados"}</small>${spark(s.series.map((d) => (d.visits ? d.paid / d.visits : 0)))}</section>
        <section class="card kpi"><span class="kh">Visitas ao checkout</span><strong>${f.visits}</strong><small>pessoas que abriram ${per}</small>${spark(s.series.map((d) => d.visits))}</section>
      </div>
      <div class="row3">
        <section class="card"><div class="cardh"><h2>Funil de vendas</h2><span class="small muted">${per}</span></div>
          <div class="funnel">
            ${[["Visitas ao checkout", f.visits, ""], ["Pedidos criados", f.orders, f.visits ? `${Math.round((f.orders / f.visits) * 100)}% das visitas` : ""], ["Vendas pagas", f.paid, f.orders ? `${Math.round((f.paid / f.orders) * 100)}% dos pedidos` : ""]]
              .map(([l, v, r]) => `<div class="fstep"><div class="fl"><span>${l}</span><b>${v}</b></div><div class="fbar"><i style="width:${Math.max(v ? 3 : 0, (v / fmax) * 100)}%"></i></div>${r ? `<div class="rate">${r}</div>` : ""}</div>`).join("")}
          </div></section>
        <section class="card"><div class="cardh"><h2>Produtos que mais faturam</h2></div>
          ${s.top.length ? `<div class="tprod">${s.top.map((t) => `<div class="tp"><div class="tl"><span>${esc(t.name)}</span><b>${kz(t.v)}</b></div><div class="tb"><i style="width:${(t.v / topMax) * 100}%"></i></div></div>`).join("")}</div>`
            : `<div class="empty" style="padding:20px 0"><b>Sem vendas ${per}</b>Os produtos aparecem aqui à medida que vendes.</div>`}
          <a class="more" href="#/produtos">Gerir produtos →</a></section>
        <section class="card"><div class="cardh"><h2>Últimas vendas</h2><a class="more" style="margin:0" href="#/vendas">Ver todas</a></div>
          <div class="list">${s.recent.length ? s.recent.slice(0, 5).map(orderRow).join("") : `<div class="empty" style="padding:20px 0"><b>Ainda sem pedidos</b>Partilha o link de um checkout para começar.</div>`}</div></section>
      </div>
      <div id="journeyCard" style="margin-top:16px"></div>`;
    bindArea();
    await loadJourney(true);
    paintJourneyCard();
  }

  function onboardingCard() {
    if (!ME || ME.producer.owner) return "";
    const o = ME.onboarding;
    const steps = [
      [o.product, "Cria o teu primeiro produto", "Nome, preço e tipo (curso, e-book, mentoria…). O checkout fica pronto sozinho.", "#/produtos", "Criar produto"],
      [o.content, "Adiciona o conteúdo", "Módulos e aulas na área de membros MidasPay, ou o link de entrega.", "#/conteudo", "Adicionar aulas"],
      [o.checkout, "Partilha o link do checkout", "Copia o link e põe-no na tua bio, no WhatsApp ou nos anúncios.", "#/checkouts", "Ver checkouts"],
      [o.bank, "Indica onde queres receber", "O teu IBAN para levantares o saldo das vendas.", "#/financeiro", "Pôr IBAN"],
    ];
    const done = steps.filter((x) => x[0]).length;
    if (done === steps.length) return "";
    const next = steps.findIndex((x) => !x[0]);
    return `<section class="card onboard" style="margin-bottom:14px">
      <div class="row"><div class="sp"><span class="jc-k">Primeiros passos</span><h2 style="margin:2px 0 0">Começa a vender em 4 passos</h2></div><span class="ob-count">${done}/4</span></div>
      <div class="ob-bar"><i style="width:${done * 25}%"></i></div>
      <ol class="steps">${steps.map(([ok, t, d, href, cta], i) => `<li class="${ok ? "ok" : i === next ? "now" : ""}">
        <span class="st-n">${ok ? ic("check") : i + 1}</span>
        <span class="st-t"><b>${t}</b><span>${d}</span></span>
        ${ok ? "" : `<a class="btn sm ${i === next ? "gold" : ""}" href="${href}">${cta}</a>`}</li>`).join("")}</ol>
    </section>`;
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
    view().innerHTML = top("Vendas", r.can_confirm ? "Cada comprovativo é um toque à espera de ser confirmado" : "Todas as tuas vendas. A MidasPay confirma os pagamentos e liberta o acesso ao cliente.",
      `<a class="btn sm" href="/api/admin?a=orders_csv" download>${ic("down")} Exportar CSV</a>`) + `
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
        <div class="card items"><h2>Itens</h2>${(o.items || []).map((i) => `<div class="it"><span>${esc(i.name)}${i.bump ? ` <span class="muted small">(order bump)</span>` : ""}</span><b>${kz(i.price)}</b></div>`).join("")}
          ${o.discount ? `<div class="it"><span>Cupão <b>${esc(o.coupon)}</b></span><b>− ${kz(o.discount)}</b></div>` : ""}
          <div class="tot"><span>Total</span><span>${kz(o.total)}</span></div>
          ${o.fee || o.commission ? `<div class="split">${o.fee ? `<span>Taxa MidasPay <b>− ${kz(o.fee)}</b></span>` : ""}${o.commission ? `<span>Comissão do afiliado <b>− ${kz(o.commission)}</b></span>` : ""}<span class="net">Líquido para o produtor <b>${kz(o.total - o.fee - o.commission)}</b></span></div>` : ""}</div>
        <div class="card"><h2>Detalhes</h2><dl class="kv">
          <dt>Criado</dt><dd>${fullDate(o.created_at)}</dd>
          ${o.proof_at ? `<dt>Comprovativo</dt><dd>${fullDate(o.proof_at)}</dd>` : ""}
          ${o.paid_at ? `<dt>Pago</dt><dd>${fullDate(o.paid_at)}</dd>` : ""}
          ${o.cancelled_at ? `<dt>Cancelado</dt><dd>${fullDate(o.cancelled_at)}</dd>` : ""}
          <dt>Referência válida até</dt><dd>${fullDate(o.expires_at)}</dd>
          <dt>Pagamento</dt><dd>${o.pay_method === "proxypay" ? `Automático · Ent. ${esc(o.pay_entity)} · Ref. ${esc(o.pay_ref)}` : "Referência + comprovativo"}</dd>
          ${o.mine ? "" : `<dt>Produtor</dt><dd>${esc(o.producer_name || "—")}</dd>`}
          <dt>Checkout</dt><dd>/c/${esc(o.checkout_slug || "—")}</dd>
          ${o.recovery_count ? `<dt>Contactos de recuperação</dt><dd>${o.recovery_count}</dd>` : ""}
          ${o.affiliate_name ? `<dt>Afiliado</dt><dd>${esc(o.affiliate_name)} · comissão ${kz(o.commission)}</dd>` : ""}
          ${utm ? `<dt>Origem</dt><dd class="small">${utm}</dd>` : ""}
        </dl></div>
        <div class="card"><h2>Notas</h2><textarea class="in" id="notes" placeholder="Notas internas sobre este pedido">${esc(o.notes || "")}</textarea></div>
      </div></div>`;
    document.body.appendChild(bg);
    const close = () => { bg.remove(); if (location.hash.startsWith("#/vendas/")) history.replaceState(null, "", "#/vendas"); };
    bg.querySelector('[data-act="resend"]') && bg.querySelector('[data-act="resend"]').addEventListener("click", async (e) => {
      e.target.disabled = true;
      try { await api("order_resend", { id: o.id }); toast("Acesso reenviado para " + o.customer_email); } catch (x) { toast(x.message, true); }
      e.target.disabled = false;
    });
    bg.addEventListener("click", async (e) => {
      if (e.target === bg || e.target.closest('[data-act="close"]')) return close();
      const b = e.target.closest("[data-status]");
      if (!b) return;
      const to = b.dataset.status;
      const msg = { paid: `Confirmar que recebeste ${kz(o.total)} de ${o.customer_name}? O cliente recebe o acesso por e-mail.`, cancelled: "Cancelar este pedido?", pending: "Voltar a pôr este pedido como 'Aguarda pagamento'?", refunded: `Marcar como reembolsada? Os ${kz(o.total - o.fee - o.commission)} saem do saldo do produtor.` }[to];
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
    const resend = o.status === "paid" && o.customer_email ? `<button class="btn wide" data-act="resend">${ic("mail")} Reenviar acesso ao cliente</button>` : "";
    if (!o.can_confirm) {
      if (o.status === "review") return `<div class="card info wide">${ic("shield")}<span><b>Em análise pela MidasPay.</b> O cliente enviou o comprovativo. Assim que o pagamento for confirmado, o acesso é enviado e recebes um e-mail.</span></div>`;
      if (o.status === "pending" || o.status === "expired") return `<button class="btn red wide" data-status="cancelled">Cancelar pedido</button>`;
      return resend;
    }
    if (o.status === "paid") return `${resend}<button class="btn" data-status="pending">Desfazer confirmação</button><button class="btn red" data-status="refunded">Reembolsar</button>`;
    if (o.status === "cancelled" || o.status === "refunded") return `<button class="btn wide" data-status="pending">Reabrir pedido</button>`;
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
      .replace(/\{valor\}/g, kz(o.total)).replace(/\{entidade\}/g, o.pay_entity || r.entity).replace(/\{referencia\}/g, o.pay_ref || r.reference).replace(/\{link\}/g, link);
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
  const PTYPES = { curso: ["Curso online", "play"], ebook: ["E-book", "prod"], mentoria: ["Mentoria", "people"], comunidade: ["Comunidade", "people"], evento: ["Evento / presencial", "crown"], servico: ["Serviço / consulta", "user"], assinatura: ["Assinatura", "rec"], outro: ["Outro", "prod"] };
  const PDELIV = { area: ["Área de membros MidasPay", "O cliente entra em /aluno e vê as aulas que criares. Ideal para cursos."], link: ["Link externo", "Enviamos um link (Drive, Notion, Telegram, outra plataforma) por e-mail."], manual: ["Entrega manual", "Só enviamos as tuas instruções (ex.: vamos ligar-te para marcar)."] };
  async function pageProducts() {
    const [prods, cks] = await Promise.all([api("products"), api("checkouts")]);
    cache.products = prods; cache.checkouts = cks;
    view().innerHTML = top("Produtos", "O que as tuas mãos transformam em ouro", `<button class="btn gold" data-act="newProduct">${ic("plus")} Novo produto</button>`) + `
      <div class="grid g2 stack">${prods.length ? prods.map((p) => {
        const ck = cks.find((c) => c.product_id === p.id);
        const t = PTYPES[p.type] || PTYPES.outro;
        const deliv = p.delivery === "area" ? (p.lessons ? `✓ ${p.lessons} ${p.lessons === 1 ? "aula" : "aulas"} na área de membros` : `<span class="no">Área de membros sem aulas</span>`)
          : p.delivery === "link" ? (p.delivery_url ? "✓ Link de acesso definido" : `<span class="no">Sem link de acesso</span>`) : (p.delivery_note ? "✓ Instruções de entrega" : `<span class="no">Sem instruções de entrega</span>`);
        return `<section class="card pcard"><div class="prod">${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : `<span class="av" style="width:64px;height:64px;border-radius:12px">${esc(initials(p.name))}</span>`}
          <div class="t"><span class="ptype">${ic(t[1])}${t[0]}</span><b>${esc(p.name)}</b><span class="price">${p.price > 0 ? kz(p.price) : `<span class="no">Sem preço: o checkout está desligado</span>`}</span>${p.active ? "" : ` <span class="pill s-expired">Inativo</span>`}${p.marketplace ? ` <span class="pill s-paid">No mercado · ${p.aff_pct || "—"}%</span>` : ""}</div>
          <button class="btn sm" data-edit-product="${p.id}">Editar</button></div>
          <div class="kpis"><span><b>${p.sales}</b> vendas</span><span><b>${kz(p.revenue)}</b> faturados</span></div>
          <div class="kpis" style="margin-top:6px"><span>${deliv}</span></div>
          ${ck ? `<div class="linkbox"><code>${esc(origin)}/c/${esc(ck.slug)}</code><a class="btn sm" href="/c/${esc(ck.slug)}" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button class="btn sm" data-copy="${esc(origin)}/c/${esc(ck.slug)}">Copiar link</button></div>` : ""}
          ${p.delivery === "area" ? `<a class="btn sm dark" href="#/conteudo/${p.id}" style="margin-top:10px">${ic("play")} Gerir aulas</a>` : ""}
        </section>`;
      }).join("") : `<div class="card empty big"><span class="empty-ic">${ic("prod")}</span><b>Ainda sem produtos</b>Cria o primeiro produto: o checkout e a área de membros ficam prontos automaticamente.<button class="btn gold" data-act="newProduct" style="margin-top:14px">${ic("plus")} Criar o meu primeiro produto</button></div>`}</div>`;
  }
  function productModal(p = {}) {
    const type = p.type || "curso", delivery = p.delivery || (p.id ? "link" : "area");
    modal(p.id ? "Editar produto" : "Novo produto", `
      <div class="sect">O que vais vender?</div>
      <div class="chips" data-chips="type">${Object.entries(PTYPES).map(([k, [l, i]]) => `<label class="chip"><input type="radio" name="type" value="${k}" ${type === k ? "checked" : ""}>${ic(i)}<span>${l}</span></label>`).join("")}</div>
      <label class="f"><span>Nome</span><input class="in" name="name" value="${esc(p.name || "")}" required maxlength="120" placeholder="Ex.: Curso de Excel do Zero ao Avançado"></label>
      <div class="grid g2 form2">
        <label class="f"><span>Preço</span><div class="pfx"><input class="in" name="price" type="number" min="0" step="100" inputmode="numeric" value="${p.price || ""}" placeholder="Ex.: 9900"><span>Kz</span></div><small id="netHint">&nbsp;</small></label>
        <label class="f"><span>Garantia</span><div class="pfx"><input class="in" name="guarantee_days" type="number" min="0" max="365" value="${p.guarantee_days ?? 7}"><span>dias</span></div><small>Aparece no checkout. 0 esconde.</small></label>
      </div>
      <label class="f"><span>Descrição curta</span><textarea class="in" name="description" maxlength="600" placeholder="Para quem é e o que a pessoa vai conseguir.">${esc(p.description || "")}</textarea></label>
      <label class="f"><span>Imagem do produto (quadrada)</span>${imgPick("image_url", p.image_url, true)}</label>
      <div class="sect">Como o cliente recebe</div>
      <div class="radios">${Object.entries(PDELIV).map(([k, [l, d]]) => `<label class="radio"><input type="radio" name="delivery" value="${k}" ${delivery === k ? "checked" : ""}><span><b>${l}</b><small>${d}</small></span></label>`).join("")}</div>
      <div data-show="link"><label class="f"><span>Link de acesso</span><input class="in" name="delivery_url" value="${esc(p.delivery_url || "")}" placeholder="https://…"><small>Enviado por e-mail ao cliente quando o pagamento é confirmado.</small></label></div>
      <label class="f"><span>Instruções no e-mail de acesso <em class="muted">(opcional)</em></span><textarea class="in" name="delivery_note" maxlength="1500" placeholder="Ex.: Entra no grupo do Telegram com este link… / A secretária vai ligar-te para marcar.">${esc(p.delivery_note || "")}</textarea></label>
      <div class="sect">Afiliados</div>
      <label class="check"><input type="checkbox" name="marketplace" ${p.marketplace ? "checked" : ""}> Mostrar no Mercado MidasPay para afiliados venderem</label>
      <label class="f" data-show="mk"><span>Comissão dos afiliados neste produto</span><div class="pfx"><input class="in" name="aff_pct" type="number" min="0" max="90" value="${p.aff_pct || ""}" placeholder="Ex.: 40"><span>%</span></div><small>Vazio = a comissão padrão das Definições.</small></label>
      <label class="check"><input type="checkbox" name="active" ${p.active !== false ? "checked" : ""}> Produto ativo (à venda)</label>
    `, async (f) => {
      const body = { id: p.id, name: f.name.value, price: Number(f.price.value), description: f.description.value, image_url: f.image_url.value, delivery_url: f.delivery_url.value, delivery_note: f.delivery_note.value,
        active: f.active.checked, type: f.type.value, delivery: f.delivery.value, marketplace: f.marketplace.checked, aff_pct: Number(f.aff_pct.value) || 0, guarantee_days: Number(f.guarantee_days.value) };
      const row = await api("product_save", body);
      toast(p.id ? "Produto guardado" : "Produto criado, com checkout pronto ✨");
      refreshMe();
      if (!p.id && row.delivery === "area") location.hash = "#/conteudo/" + row.id; else route();
    }, p.id ? `<button type="button" class="btn red" data-act="delProduct" data-id="${p.id}">Apagar</button>` : "");
    const f = document.querySelector(".modal");
    const fee = ME ? ME.platform : { fee_pct: 0, fee_fixed: 0 };
    const sync = () => {
      const d = f.querySelector('[name="delivery"]:checked').value;
      f.querySelector('[data-show="link"]').hidden = d !== "link";
      f.querySelector('[data-show="mk"]').hidden = !f.marketplace.checked;
      const price = Number(f.price.value) || 0;
      f.querySelector("#netHint").innerHTML = price > 0 && (fee.fee_pct || fee.fee_fixed) ? `Recebes cerca de <b>${kz(price - Math.round(price * fee.fee_pct / 100) - fee.fee_fixed)}</b> por venda (taxa ${String(fee.fee_pct).replace(".", ",")}%${fee.fee_fixed ? ` + ${kz(fee.fee_fixed)}` : ""}).` : price > 0 ? "Sem taxa na tua conta." : "Com o preço a 0, o checkout fica desligado.";
    };
    f.addEventListener("change", sync); f.addEventListener("input", sync); sync();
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
    const me = s.producer;
    view().innerHTML = top("Definições", "A tua conta, a tua marca, as notificações e a segurança") + `
      <form id="settingsForm" class="grid g2 stack">
        <section class="card"><h2>${ic("user")} Perfil</h2>
          <div class="avup">${avatar(me)}<div><div class="row"><button type="button" class="btn sm dark" data-act="avatarPick">${ic("cam")} ${me.avatar_url ? "Mudar foto" : "Carregar foto"}</button>${me.avatar_url ? `<button type="button" class="btn sm" data-act="avatarDel">Remover</button>` : ""}</div><small>JPG ou PNG. Cortamos ao centro em formato quadrado.</small></div></div>
          <label class="f"><span>O teu nome</span><input class="in" name="p_name" value="${esc(me.name)}" autocomplete="name"></label>
          <div class="grid g2 form2">
            <label class="f"><span>E-mail de acesso</span><input class="in" name="p_email" type="email" value="${esc(me.email)}" ${me.owner ? "" : ""}></label>
            <label class="f"><span>WhatsApp</span><input class="in" name="p_phone" value="${esc(me.phone || "")}" inputmode="numeric" placeholder="923 000 000"></label>
          </div>
          <label class="f"><span>Nome da marca (aparece no checkout)</span><input class="in" name="business_name" value="${esc(s.business_name || "")}"></label>
        </section>
        <section class="card"><h2>Suporte ao cliente</h2>
          <label class="f"><span>WhatsApp de suporte</span><input class="in" name="support_whatsapp" value="${esc(s.support_whatsapp || "")}" inputmode="numeric" placeholder="923 000 000"><small>Aparece no checkout e na área de membros para os clientes te contactarem.</small></label>
          <label class="f"><span>E-mail de suporte</span><input class="in" name="support_email" type="email" value="${esc(s.support_email || "")}" placeholder="suporte@exemplo.com"></label>
        </section>
        <section class="card"><h2>${ic("mail")} Notificações de venda</h2>
          <label class="f"><span>E-mail para avisos</span><input class="in" name="notify_email" type="email" value="${esc(s.notify_email)}" placeholder="tu@exemplo.com"><small>${me.owner ? "Recebes um e-mail sempre que um cliente envia o comprovativo (de qualquer produtor)." : "Recebes um e-mail quando chega um comprovativo e quando a venda é aprovada."}</small></label>
          ${me.owner ? `<dl class="kv small" style="margin:6px 0 14px">
            <dt>Envio de e-mails</dt><dd class="${h.resend ? "ok" : "no"}">${h.resend ? "Ligado" : "Falta o RESEND_API_KEY"}</dd>
            <dt>Remetente</dt><dd>${esc(h.email_from)}</dd>
            <dt>Base de dados</dt><dd class="${h.db ? "ok" : "no"}">${h.db ? "Ligada" : "Sem ligação"}</dd>
          </dl>` : ""}
          <button type="button" class="btn" data-act="testEmail" ${h.resend ? "" : "disabled"}>${ic("mail")} Enviar e-mail de teste</button>
        </section>
        <section class="card"><h2>${ic("shield")} Segurança</h2>
          <dl class="kv small" style="margin:0 0 14px">
            ${me.owner ? `<dt>Força da palavra-passe</dt><dd class="${h.pw_strength >= 4 ? "ok" : h.pw_strength >= 3 ? "" : "no"}">${["Muito fraca", "Fraca", "Fraca", "Razoável", "Forte", "Muito forte"][h.pw_strength] || "—"}</dd>` : ""}
            <dt>Tentativas de entrada</dt><dd>bloqueio de 15 min após 8 erros</dd>
            <dt>Sessão</dt><dd>expira ao fim de 14 dias</dd>
          </dl>
          <details class="pwbox"><summary class="btn">Mudar a palavra-passe</summary>
            <label class="f"><span>Palavra-passe atual</span><input class="in" id="pwCur" type="password" autocomplete="current-password"></label>
            <label class="f"><span>Nova palavra-passe</span><input class="in" id="pwNew" type="password" autocomplete="new-password" minlength="10"><small>10 ou mais caracteres, com maiúsculas, números ou símbolos. Termina a sessão nos outros aparelhos.</small></label>
            <button type="button" class="btn dark" data-act="pwChange">Guardar palavra-passe</button>
          </details>
          <button type="button" class="btn red" data-act="logoutAll" style="margin-top:10px">Terminar sessão em todos os dispositivos</button>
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
        <div class="savebar"><button class="btn gold" type="submit">Guardar definições</button></div>
      </form>`;
    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await api("profile_save", { name: f.p_name.value, email: f.p_email.value, phone: f.p_phone.value });
        await api("settings_save", { business_name: f.business_name.value, notify_email: f.notify_email.value.trim(), support_whatsapp: f.support_whatsapp.value, support_email: f.support_email.value.trim(), recovery_message: f.recovery_message.value, affiliate_pct: Number(f.affiliate_pct.value) });
        cache.settings = null;
        await refreshMe();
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
        <div class="stat" style="--c:#B7791F"><span class="k">Comissões ${r.can_payout ? "a pagar" : "em aberto"}</span><span class="v" style="font-size:22px">${kz(due)}</span><span class="m">de vendas já confirmadas</span></div>
      </div>
      <section class="card" style="margin-bottom:14px"><h2>Página de inscrição</h2>
        <p class="small muted" style="margin:0 0 6px">Partilha este link com quem quer vender o teu produto. Os pedidos aparecem aqui para aprovares. Os produtos marcados “No mercado” aparecem também no <a href="/mercado" target="_blank" rel="noopener">Mercado MidasPay</a>.</p>
        <div class="linkbox"><code>${esc(r.signup_url)}</code><a class="btn sm" href="${esc(r.signup_url)}" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button class="btn sm" data-copy="${esc(r.signup_url)}">Copiar</button></div>
        ${r.can_payout ? "" : `<p class="small muted" style="margin:10px 0 0">As comissões são descontadas de cada venda e pagas pela MidasPay diretamente ao afiliado, que pede o levantamento no painel dele.</p>`}</section>
      <section class="card" style="padding:6px 14px"><div class="list">${r.affiliates.length ? r.affiliates.map((a) => `
        <div class="li" style="cursor:default;flex-wrap:wrap"><span class="av">${esc(initials(a.name))}</span>
          <span class="t"><b>${esc(a.name)} <span class="muted small">· ${esc(a.code)}</span></b><span>+244 ${esc(fmtPhone(a.phone))} · ${a.commission_pct}% · ${a.sales} vendas · ${kz(a.revenue)}</span>${a.channel ? `<span>${esc(a.channel)}</span>` : ""}</span>
          <span class="row">${(() => { const st = AFSTATUS[a.status] || [a.status, ""]; return `<span class="pill ${st[1]}">${st[0]}</span>`; })()}
            ${a.status === "pending" ? `<button class="btn sm green" data-aff-approve="${a.id}">Aprovar</button>` : ""}
            ${a.status === "active" ? `<a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/244${esc(a.phone)}?text=${encodeURIComponent(`Olá ${a.name.split(" ")[0]}! O teu acesso de afiliado foi aprovado. O teu painel com os teus links e comissões: ${r.site}/afiliado?k=${a.token}`)}">${ic("wa")} Enviar painel</a>` : ""}
            ${a.due > 0 && r.can_payout ? `<button class="btn sm" data-aff-pay="${a.id}">Marcar ${kz(a.due)} como pago</button>` : a.due > 0 ? `<span class="small muted">${kz(a.due)} por pagar</span>` : ""}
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


  // ---------- Área de membros (conteúdo) ----------
  async function pageContent(pid) {
    if (!pid) {
      const [prods, courses] = await Promise.all([api("products"), api("my_courses")]);
      cache.products = prods;
      const own = courses.filter((c) => c.own_area);
      const ownIds = new Set(own.map((c) => c.product_id));
      const area = prods.filter((p) => p.delivery === "area" && !ownIds.has(p.id));
      const ownHtml = own.map((c) => `<section class="card owncourse">
        <div class="oc-img" style="${(c.config && c.config.hero_url) || c.image_url ? `background-image:url('${esc((c.config && c.config.hero_url) || c.image_url)}')` : ""}"><span>Área própria · só na tua conta</span></div>
        <div class="oc-b"><h3>${esc(c.title)}</h3><p class="small muted" style="margin:0">Área de membros com domínio próprio: <b>${esc(c.own_url.replace(/^https?:\/\//, ""))}</b>. Abre já como administrador, sem nova palavra-passe.</p>
          <div class="kpis"><span><b>${c.modules}</b> módulos</span><span><b>${c.lessons}</b> aulas</span><span><b>${c.students}</b> alunos</span></div>
          <div class="row"><button class="btn gold" data-sso="1">${ic("play")} Abrir e editar a área de membros</button><a class="btn" href="${esc(c.own_url)}" target="_blank" rel="noopener">${ic("open")} Ver como aluno</a>${c.product_id ? `<button class="btn" data-act="students" data-pid="${c.product_id}">${ic("people")} Alunos</button>` : ""}</div></div>
      </section>`).join("");
      view().innerHTML = top("Área de membros", "Onde os teus alunos assistem às aulas, ao estilo Netflix", `<a class="btn" href="/aluno" target="_blank" rel="noopener">${ic("open")} Ver a área do aluno</a>`) + `
        ${ownHtml}${own.length && area.length ? `<h2 style="font-size:15px;margin:0 0 12px">Cursos na área de membros MidasPay</h2>` : ""}
        ${area.length ? `<div class="grid g3 stack">${area.map((p) => `<a class="card ccard" href="#/conteudo/${p.id}">
            <span class="ccover" style="${p.image_url ? `background-image:url('${esc(p.image_url)}')` : ""}">${p.image_url ? "" : ic("play")}</span>
            <b>${esc(p.name)}</b><span class="muted small">${p.lessons} ${p.lessons === 1 ? "aula" : "aulas"} · ${p.sales} ${p.sales === 1 ? "aluno" : "alunos"}</span>
            <span class="btn sm dark" style="margin-top:10px">Gerir aulas</span></a>`).join("")}</div>`
        : own.length ? "" : `<div class="card empty big"><span class="empty-ic">${ic("play")}</span><b>Ainda sem cursos na área de membros</b>Cria um produto e escolhe “Área de membros MidasPay” em <i>Como o cliente recebe</i>. Os teus alunos entram em <b>${esc(origin)}/aluno</b> com o e-mail da compra.
          <button class="btn gold" data-act="newProduct" style="margin-top:14px">${ic("plus")} Criar um curso</button></div>`}
        ${prods.some((p) => p.delivery !== "area") ? `<p class="small muted" style="margin-top:14px">Produtos com outro tipo de entrega (link ou manual) não aparecem aqui. Podes mudá-los em Produtos → Editar → Como o cliente recebe.</p>` : ""}`;
      return;
    }
    const d = await api("course", undefined, `&product=${encodeURIComponent(pid)}`);
    cache.course = d;
    const c = d.course;
    const nLessons = c.modules.reduce((t, m) => t + m.lessons.length, 0);
    view().innerHTML = top(esc(c.title), `${c.modules.length} ${c.modules.length === 1 ? "módulo" : "módulos"} · ${nLessons} ${nLessons === 1 ? "aula" : "aulas"} · ${d.students} ${d.students === 1 ? "aluno" : "alunos"}`,
      `<div class="row"><a class="btn sm" href="#/conteudo">← Cursos</a><a class="btn sm" href="/aluno" target="_blank" rel="noopener">${ic("open")} Ver como aluno</a><button class="btn sm" data-act="students" data-pid="${d.product.id}">${ic("people")} Alunos</button></div>`) + `
      <section class="card course-head" style="margin-bottom:14px">
        <div class="ch-cover" style="${c.hero_url || d.product.image_url ? `background-image:url('${esc(c.hero_url || d.product.image_url)}')` : ""}"></div>
        <div class="sp"><b>${esc(c.title)}</b><p class="small muted" style="margin:4px 0 0">${esc(c.tagline || "Sem descrição: escreve uma frase que motive o aluno a começar.")}</p></div>
        <button class="btn sm" data-act="courseEdit">Editar capa e título</button>
      </section>
      <div id="mods">${c.modules.length ? c.modules.map((m, mi) => `<section class="card mod">
        <div class="mod-h"><span class="mod-n">${mi + 1}</span><div class="sp"><b>${esc(m.title)}</b>${m.subtitle ? `<span class="muted small">${esc(m.subtitle)}</span>` : ""}</div>
          <span class="mv"><button class="ib" data-cmove="module:${m.id}:up" aria-label="Subir módulo" ${mi === 0 ? "disabled" : ""}>${ic("up")}</button><button class="ib" data-cmove="module:${m.id}:down" aria-label="Descer módulo" ${mi === c.modules.length - 1 ? "disabled" : ""}>${ic("dn")}</button></span>
          <button class="btn sm" data-cmod="${m.id}">Editar</button></div>
        <div class="lessons">${m.lessons.map((l, li) => `<div class="les">
          <span class="les-ic ${l.has_video ? "v" : ""}">${ic(l.has_video ? "play" : "prod")}</span>
          <span class="sp"><b>${esc(l.title)}</b><span class="muted small">${l.has_video ? "Vídeo" : "Texto"}${l.duration ? ` · ${esc(l.duration)}` : ""}${l.material_url ? " · material" : ""}</span></span>
          <span class="mv"><button class="ib" data-cmove="lesson:${l.id}:up" aria-label="Subir aula" ${li === 0 ? "disabled" : ""}>${ic("up")}</button><button class="ib" data-cmove="lesson:${l.id}:down" aria-label="Descer aula" ${li === m.lessons.length - 1 ? "disabled" : ""}>${ic("dn")}</button></span>
          <button class="btn sm" data-cles="${l.id}" data-mod="${m.id}">Editar</button></div>`).join("") || `<p class="muted small" style="margin:6px 4px">Ainda sem aulas neste módulo.</p>`}</div>
        <button class="btn sm add-les" data-cles-add="${m.id}">${ic("plus")} Adicionar aula</button>
      </section>`).join("") : `<div class="card empty big"><span class="empty-ic">${ic("play")}</span><b>Começa pelo primeiro módulo</b>Organiza o curso em módulos (ex.: “Módulo 1: Fundamentos”) e dentro de cada um adiciona as aulas, com vídeo do YouTube, Vimeo, Panda ou Bunny.</div>`}</div>
      <button class="btn gold" data-act="modAdd" style="margin-top:4px">${ic("plus")} Novo módulo</button>`;
  }
  const findMod = (id) => cache.course.course.modules.find((m) => m.id === Number(id));
  const findLes = (id) => { for (const m of cache.course.course.modules) { const l = m.lessons.find((x) => x.id === Number(id)); if (l) return l; } return null; };
  async function courseCall(action, body) {
    const d = await api(action, { product_id: cache.course.product.id, ...body });
    cache.course = d; refreshMe();
    await pageContent(d.product.id);
  }
  function moduleModal(m = {}) {
    modal(m.id ? "Editar módulo" : "Novo módulo", `
      <label class="f"><span>Título</span><input class="in" name="title" value="${esc(m.title || "")}" required placeholder="Ex.: Módulo 1 — Fundamentos"></label>
      <label class="f"><span>Subtítulo (opcional)</span><input class="in" name="subtitle" value="${esc(m.subtitle || "")}" placeholder="O que o aluno aprende neste módulo"></label>
      <label class="f"><span>Capa do módulo (vertical, opcional)</span>${imgPick("cover_url", m.cover_url, true)}</label>
    `, async (f) => { await courseCall("module_save", { id: m.id, title: f.title.value, subtitle: f.subtitle.value, cover_url: f.cover_url.value }); toast(m.id ? "Módulo guardado" : "Módulo criado"); },
    m.id ? `<button type="button" class="btn red" data-act="modDel" data-id="${m.id}">Apagar</button>` : "");
  }
  function lessonModal(l = {}, moduleId) {
    const vurl = l.youtube_id ? `https://youtu.be/${l.youtube_id}` : (l.video_url || "");
    modal(l.id ? "Editar aula" : "Nova aula", `
      <label class="f"><span>Título da aula</span><input class="in" name="title" value="${esc(l.title || "")}" required placeholder="Ex.: Aula 1 — Boas-vindas"></label>
      <label class="f"><span>Vídeo</span><input class="in" name="video" value="${esc(vurl)}" placeholder="Link do YouTube (não listado), Vimeo, Panda, Bunny ou .mp4"><small>Dica: no YouTube, carrega o vídeo como <b>Não listado</b> e cola aqui o link.</small></label>
      <div class="vprev" id="vprev"></div>
      <div class="grid g2 form2">
        <label class="f"><span>Duração (opcional)</span><input class="in" name="duration" value="${esc(l.duration || "")}" placeholder="Ex.: 12 min"></label>
        <label class="f"><span>Material de apoio (opcional)</span><input class="in" name="material_url" value="${esc(l.material_url || "")}" placeholder="Link para PDF, Drive…"></label>
      </div>
      <label class="f"><span>Texto da aula</span><textarea class="in" name="body" rows="8" placeholder="Resumo, passo a passo, links…">${esc(l.body || "")}</textarea><small>Formatação simples: <code>## Título</code>, <code>- lista</code>, <code>**negrito**</code>.</small></label>
    `, async (f) => { await courseCall("lesson_save", { id: l.id, module_id: moduleId, title: f.title.value, video: f.video.value, duration: f.duration.value, material_url: f.material_url.value, body: f.body.value }); toast(l.id ? "Aula guardada" : "Aula adicionada"); },
    l.id ? `<button type="button" class="btn red" data-act="lesDel" data-id="${l.id}">Apagar</button>` : "");
    const f = document.querySelector(".modal");
    const prev = () => {
      const v = f.video.value.trim(), box = f.querySelector("#vprev");
      const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
      box.innerHTML = m ? `<img src="https://i.ytimg.com/vi/${m[1]}/mqdefault.jpg" alt="Pré-visualização do vídeo"><span>${ic("check")} Vídeo do YouTube reconhecido</span>` : v ? `<span>${/^https:\/\//.test(v) ? ic("check") + " Link de vídeo aceite" : "O link tem de começar por https://"}</span>` : "";
    };
    f.video.addEventListener("input", prev); prev();
  }
  function courseModal() {
    const c = cache.course.course;
    modal("Capa e título do curso", `
      <label class="f"><span>Título</span><input class="in" name="title" value="${esc(c.title)}" required></label>
      <label class="f"><span>Frase de boas-vindas</span><input class="in" name="tagline" value="${esc(c.tagline || "")}" maxlength="300" placeholder="Ex.: Do zero ao teu primeiro cliente em 30 dias."></label>
      <label class="f"><span>Imagem de capa (horizontal, 1600 × 600)</span>${imgPick("hero_url", c.hero_url)}</label>
      <label class="f"><span>WhatsApp de suporte aos alunos</span><input class="in" name="support_whatsapp" value="${esc(c.support_whatsapp || "")}" inputmode="numeric" placeholder="Vazio = o das Definições"></label>
    `, async (f) => { await courseCall("course_save", { title: f.title.value, tagline: f.tagline.value, hero_url: f.hero_url.value, support_whatsapp: f.support_whatsapp.value }); toast("Curso atualizado"); });
  }
  async function studentsSheet(pid) {
    const d = await api("students", undefined, `&product=${pid}`);
    const row = (x, grant) => `<div class="li" style="cursor:default"><span class="av">${esc(initials(x.name || x.email))}</span>
      <span class="t"><b>${esc(x.name || x.email)}</b><span>${esc(x.email)}${grant ? ` · acesso dado (${esc(x.code)})` : ` · ${esc(x.order_id)}`}</span></span>
      <span class="r small">${x.member ? `<span class="pill s-paid">${x.member.done} aulas vistas</span>` : `<span class="pill s-expired">Ainda não entrou</span>`}${grant ? ` <button class="btn sm red" data-grant-del="${x.id}">Remover</button>` : ""}</span></div>`;
    const bg = document.createElement("div");
    bg.className = "drawer-bg";
    bg.innerHTML = `<div class="drawer" role="dialog" aria-label="Alunos"><div class="drawer-h"><h3>Alunos</h3><button data-act="close" aria-label="Fechar">×</button></div><div class="drawer-b">
      <form class="card" id="grantForm"><h2>Dar acesso manualmente</h2><p class="small muted" style="margin:0 0 10px">Para quem pagou por fora, bónus ou parcerias. A pessoa recebe um código para criar a conta em /aluno.</p>
        <div class="row"><input class="in sp" name="email" type="email" placeholder="email@exemplo.com" required><button class="btn dark" type="submit">Dar acesso</button></div><div id="grantOut"></div></form>
      <div class="card" style="padding:6px 14px"><div class="list">${d.buyers.length + d.grants.length ? d.buyers.map((x) => row(x)).join("") + d.grants.map((x) => row(x, true)).join("") : `<div class="empty"><b>Ainda sem alunos</b>Quando a primeira venda for confirmada, o aluno aparece aqui.</div>`}</div></div>
    </div></div>`;
    document.body.appendChild(bg);
    bg.addEventListener("click", async (e) => {
      if (e.target === bg || e.target.closest('[data-act="close"]')) return bg.remove();
      const g = e.target.closest("[data-grant-del]");
      if (g && confirm("Remover este acesso?")) { await api("grant_del", { id: Number(g.dataset.grantDel) }); bg.remove(); studentsSheet(pid); }
    });
    bg.querySelector("#grantForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const r = await api("grant", { product_id: Number(pid), email: e.target.email.value });
        const msg = `Olá! O teu acesso está pronto. Entra em ${r.link} e cria a tua palavra-passe com o código ${r.code}.`;
        bg.querySelector("#grantOut").innerHTML = `<div class="linkbox"><code>${esc(r.code)} · ${esc(r.email)}</code><button type="button" class="btn sm" data-copy="${esc(msg)}">Copiar mensagem</button></div>`;
        toast("Acesso criado");
      } catch (x) { toast(x.message, true); }
    });
  }

  // ---------- Cupões ----------
  async function pageCoupons() {
    const [rows, prods] = await Promise.all([api("coupons"), cache.products ? Promise.resolve(cache.products) : api("products")]);
    cache.coupons = rows; cache.products = prods;
    const label = (c) => c.kind === "fixed" ? `− ${kz(c.value)}` : `− ${c.value}%`;
    view().innerHTML = top("Cupões", "Descontos para campanhas, lançamentos e clientes especiais", `<button class="btn gold" data-act="newCoupon">${ic("plus")} Novo cupão</button>`) + `
      ${rows.length ? `<div class="grid g3 stack">${rows.map((c) => {
        const expired = c.expires_at && new Date(c.expires_at) < new Date();
        const full = c.max_uses > 0 && c.uses >= c.max_uses;
        const on = c.active && !expired && !full;
        return `<section class="card coupon ${on ? "" : "off"}">
          <div class="row"><code class="cpn">${esc(c.code)}</code><span class="sp"></span>${on ? `<span class="pill s-paid">Ativo</span>` : `<span class="pill s-expired">${expired ? "Expirado" : full ? "Esgotado" : "Pausado"}</span>`}</div>
          <div class="cpv">${label(c)}</div>
          <div class="muted small">${c.product_name ? esc(c.product_name) : "Todos os produtos"}${c.expires_at ? ` · até ${new Date(c.expires_at).toLocaleDateString("pt-PT")}` : ""}</div>
          <div class="kpis"><span><b>${c.uses}</b>${c.max_uses ? ` / ${c.max_uses}` : ""} usos</span><span><b>${c.paid_uses}</b> pagos</span><span><b>${kz(c.discounted)}</b> em descontos</span></div>
          <div class="row" style="margin-top:12px"><button class="btn sm" data-coupon="${c.id}">Editar</button><button class="btn sm" data-copy="${esc(c.code)}">Copiar código</button></div>
        </section>`;
      }).join("")}</div>`
      : `<div class="card empty big"><span class="empty-ic">${ic("tag")}</span><b>Sem cupões</b>Cria um código como <b>NATAL20</b>: o cliente escreve-o no checkout e o desconto é aplicado na hora.<button class="btn gold" data-act="newCoupon" style="margin-top:14px">${ic("plus")} Criar cupão</button></div>`}`;
  }
  function couponModal(c = {}) {
    const prods = cache.products || [];
    modal(c.id ? "Editar cupão" : "Novo cupão", `
      <label class="f"><span>Código</span><input class="in mono up" name="code" value="${esc(c.code || "")}" required maxlength="30" placeholder="Ex.: NATAL20"><small>Letras e números, sem espaços. O cliente escreve-o no checkout.</small></label>
      <div class="grid g2 form2">
        <label class="f"><span>Tipo de desconto</span><select class="in" name="kind"><option value="pct" ${c.kind !== "fixed" ? "selected" : ""}>Percentagem (%)</option><option value="fixed" ${c.kind === "fixed" ? "selected" : ""}>Valor fixo (Kz)</option></select></label>
        <label class="f"><span>Desconto</span><input class="in" name="value" type="number" min="1" value="${c.value || ""}" required placeholder="Ex.: 20"></label>
      </div>
      <label class="f"><span>Válido para</span><select class="in" name="product_id"><option value="">Todos os meus produtos</option>${prods.map((p) => `<option value="${p.id}" ${c.product_id === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
      <div class="grid g2 form2">
        <label class="f"><span>Limite de usos</span><input class="in" name="max_uses" type="number" min="0" value="${c.max_uses || ""}" placeholder="Sem limite"></label>
        <label class="f"><span>Válido até</span><input class="in" name="expires_at" type="date" value="${c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 10) : ""}"></label>
      </div>
      <label class="check"><input type="checkbox" name="active" ${c.active !== false ? "checked" : ""}> Cupão ativo</label>
    `, async (f) => {
      await api("coupon_save", { id: c.id, code: f.code.value, kind: f.kind.value, value: Number(f.value.value), product_id: Number(f.product_id.value) || null, max_uses: Number(f.max_uses.value) || 0, expires_at: f.expires_at.value, active: f.active.checked });
      toast("Cupão guardado"); route();
    }, c.id ? `<button type="button" class="btn red" data-act="delCoupon" data-id="${c.id}">Apagar</button>` : "");
  }

  // ---------- Financeiro ----------
  async function pageFinance() {
    const f = await api("finance");
    cache.finance = f;
    const b = f.bank || {};
    const WST = { requested: ["Em processamento", "s-review"], paid: ["Pago", "s-paid"], rejected: ["Recusado", "s-cancelled"] };
    view().innerHTML = top("Financeiro", `O teu ouro: o que já podes levantar e o que está a caminho`) + `
      <div class="grid g2 stack" style="margin-bottom:14px">
        <section class="card hero">
          <span class="lab">Saldo disponível para levantar</span>
          <span class="foil">${kz(f.available)}</span>
          <span class="sub">A libertar: <b>${kz(f.pending)}</b> · as vendas ficam disponíveis ${f.release_days ? `${f.release_days} dias depois de pagas (período de garantia)` : "logo que são pagas"}</span>
          <div class="row" style="margin-top:14px;position:relative"><button class="btn gold" data-act="withdraw" ${f.available >= f.withdraw_min && f.available > 0 ? "" : "disabled"}>${ic("bank")} Levantar dinheiro</button>
          ${f.available < f.withdraw_min ? `<span class="small" style="color:#B9AE97">Mínimo para levantar: ${kz(f.withdraw_min)}</span>` : ""}</div>
        </section>
        <form class="card" id="bankForm"><h2>${ic("bank")} Onde recebes</h2>
          <label class="f"><span>IBAN</span><input class="in mono up" name="iban" value="${esc(b.iban || "")}" placeholder="AO06 0000 0000 0000 0000 0000 0" autocomplete="off"></label>
          <div class="grid g2 form2">
            <label class="f"><span>Titular da conta</span><input class="in" name="holder" value="${esc(b.holder || "")}" placeholder="Nome como está no banco"></label>
            <label class="f"><span>Banco</span><input class="in" name="bank" value="${esc(b.bank || "")}" placeholder="Ex.: BAI, BFA, BIC…"></label>
          </div>
          <button class="btn dark" type="submit">${b.iban ? "Atualizar dados" : "Guardar IBAN"}</button>
        </form>
      </div>
      <div class="grid g4" style="margin-bottom:14px">
        <div class="stat" style="--c:var(--paid)"><span class="k">Faturação bruta</span><span class="v">${kz(f.gross)}</span><span class="m">${f.sales} ${f.sales === 1 ? "venda paga" : "vendas pagas"}</span></div>
        <div class="stat" style="--c:var(--gold)"><span class="k">Taxas MidasPay</span><span class="v">${kz(f.fees)}</span><span class="m">${ME ? `${String(ME.platform.fee_pct).replace(".", ",")}%${ME.platform.fee_fixed ? ` + ${kz(ME.platform.fee_fixed)}` : ""} por venda` : ""}</span></div>
        <div class="stat" style="--c:#B7791F"><span class="k">Comissões de afiliados</span><span class="v">${kz(f.commissions)}</span><span class="m">pagas pela MidasPay</span></div>
        <div class="stat" style="--c:#6B7FA8"><span class="k">Já levantado</span><span class="v">${kz(f.withdrawn)}</span><span class="m">${f.requested ? `${kz(f.requested)} em processamento` : "&nbsp;"}</span></div>
      </div>
      ${f.withdrawals.length ? `<section class="card" style="margin-bottom:14px"><h2>Levantamentos</h2><div class="list">${f.withdrawals.map((w) => `<div class="li" style="cursor:default">
        <span class="av">${ic("bank")}</span><span class="t"><b>${kz(w.amount)}</b><span>${fullDate(w.created_at)} · ${esc((w.bank || {}).iban || "")}${w.note ? ` · ${esc(w.note)}` : ""}</span></span>
        <span class="r"><span class="pill ${(WST[w.status] || [])[1] || ""}">${(WST[w.status] || [w.status])[0]}</span></span></div>`).join("")}</div></section>` : ""}
      <section class="card" style="padding:6px 14px 10px"><h2 style="margin:12px 0 4px">Extrato de vendas</h2><div class="list">${f.statement.length ? f.statement.map((o) => {
        const net = o.total - o.fee - o.commission;
        return `<a class="li" href="#/vendas/${esc(o.id)}"><span class="t"><b>${esc((o.items || []).map((i) => i.name).join(" + "))}</b><span>${esc(o.customer_name)} · ${when(o.paid_at)}${o.fee ? ` · taxa ${kz(o.fee)}` : ""}${o.commission ? ` · comissão ${kz(o.commission)}` : ""}</span></span>
          <span class="r"><b class="${o.status === "refunded" ? "no" : ""}">${o.status === "refunded" ? "− " : "+ "}${kz(net)}</b><span class="small muted">${o.status === "refunded" ? "Reembolsada" : o.released ? "Disponível" : `Liberta ${new Date(o.release_at).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" })}`}</span></span></a>`;
      }).join("") : `<div class="empty"><b>Ainda sem vendas pagas</b>Quando um pagamento for confirmado, aparece aqui com a taxa e o valor líquido.</div>`}</div></section>`;
    document.getElementById("bankForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fm = e.target;
      try { await api("bank_save", { iban: fm.iban.value, holder: fm.holder.value, bank: fm.bank.value }); toast("Dados bancários guardados"); refreshMe(); pageFinance(); } catch (x) { toast(x.message, true); }
    });
  }
  function withdrawModal() {
    const f = cache.finance;
    if (!(f.bank || {}).iban) return toast("Indica primeiro o teu IBAN.", true);
    modal("Levantar dinheiro", `
      <p class="small muted" style="margin:0 0 14px">Transferimos para <b>${esc(f.bank.iban)}</b> (${esc(f.bank.holder)}). Os levantamentos são processados em até 2 dias úteis.</p>
      <label class="f"><span>Valor</span><div class="pfx"><input class="in" name="amount" type="number" min="${f.withdraw_min}" max="${f.available}" value="${f.available}" required><span>Kz</span></div><small>Disponível: ${kz(f.available)}${f.withdraw_fee ? ` · taxa de levantamento ${kz(f.withdraw_fee)}` : ""}</small></label>
    `, async (fm) => { await api("withdraw", { amount: Number(fm.amount.value) }); toast("Pedido de levantamento enviado ✓"); pageFinance(); });
  }

  // ---------- Plataforma (administração MidasPay) ----------
  const PTABS = [["resumo", "Resumo"], ["confirmar", "Confirmar pagamentos"], ["produtores", "Produtores"], ["saques", "Levantamentos"], ["config", "Taxas e pagamentos"]];
  async function pagePlatform(tab) {
    tab = PTABS.some((t) => t[0] === tab) ? tab : "resumo";
    const head = top("Plataforma MidasPay", "A administração do reino: pagamentos, produtores, levantamentos e taxas") +
      `<div class="filters">${PTABS.map(([k, l]) => `<a href="#/plataforma/${k}" class="tabl ${tab === k ? "on" : ""}">${l}${k === "confirmar" && platReview ? ` <i>${platReview}</i>` : ""}</a>`).join("")}</div>`;
    if (tab === "resumo") {
      const r = await api("plat_overview");
      platReview = Math.max(0, r.review - reviewCount); paintNav();
      view().innerHTML = head + `
        <section class="card hero" style="margin-bottom:14px"><span class="lab">Volume de vendas (GMV) nos últimos 30 dias</span><span class="foil">${kz(r.gmv30)}</span>
          <span class="sub">Receita da MidasPay em taxas: <b>${kz(r.fees30)}</b> · desde o início: GMV <b>${kz(r.gmv)}</b> · taxas <b>${kz(r.fees)}</b></span></section>
        <div class="grid g4" style="margin-bottom:14px">
          <a class="stat ${r.review ? "act" : ""}" href="#/plataforma/confirmar" style="--c:var(--gold)"><span class="k">Por confirmar</span><span class="v">${r.review}</span><span class="m">${kz(r.review_v)} com comprovativo</span></a>
          <a class="stat" href="#/plataforma/produtores" style="--c:var(--paid)"><span class="k">Produtores</span><span class="v">${r.producers}</span><span class="m">${r.producers_new30} novos em 30 dias${r.producers_pending ? ` · ${r.producers_pending} por aprovar` : ""}</span></a>
          <a class="stat ${r.withdrawals ? "act" : ""}" href="#/plataforma/saques" style="--c:#B7791F"><span class="k">Levantamentos pedidos</span><span class="v">${r.withdrawals}</span><span class="m">${kz(r.withdrawals_v)} por transferir</span></a>
          <a class="stat" href="#/plataforma/config" style="--c:#6B7FA8"><span class="k">Pagamentos</span><span class="v" style="font-size:18px;margin-top:8px">${r.proxypay ? "Automáticos" : "Manuais"}</span><span class="m">${r.proxypay ? "ProxyPay ligada" : "comprovativo + confirmação"}</span></a>
        </div>
        <section class="card"><h2>Produtores que mais vendem (30 dias)</h2><div class="list">${r.top.map((t) => `<div class="li" style="cursor:default"><span class="av">${esc(initials(t.name))}</span><span class="t"><b>${esc(t.name)}</b><span>${t.n} vendas</span></span><span class="r"><b>${kz(t.v)}</b></span></div>`).join("")}</div></section>
        <section class="card" style="margin-top:14px"><h2>Links públicos</h2>
          <div class="linkbox"><code>${esc(origin)}/pay</code><span class="small muted">Página da MidasPay + criar conta</span><button class="btn sm" data-copy="${esc(origin)}/pay">Copiar</button></div>
          <div class="linkbox"><code>${esc(origin)}/mercado</code><span class="small muted">Mercado de afiliados</span><button class="btn sm" data-copy="${esc(origin)}/mercado">Copiar</button></div>
          <div class="linkbox"><code>${esc(origin)}/aluno</code><span class="small muted">Área do aluno</span><button class="btn sm" data-copy="${esc(origin)}/aluno">Copiar</button></div>
        </section>`;
    } else if (tab === "confirmar") {
      const r = await api("orders", undefined, "&scope=all&status=review");
      const p = await api("orders", undefined, "&scope=all&status=pending");
      platReview = Math.max(0, (r.counts.review || 0) - reviewCount); paintNav();
      const row = (o) => `<button class="li" data-open-order="${esc(o.id)}"><span class="av">${esc(initials(o.customer_name))}</span>
        <span class="t"><b>${esc(o.customer_name)} · ${kz(o.total)}</b><span>${esc(o.product_name || "")} · ${esc(o.producer_name || "")} · ${when(o.proof_at || o.created_at)}</span></span>
        <span class="r">${pill(o.status)}</span></button>`;
      view().innerHTML = head + `
        <section class="card" style="padding:6px 14px;margin-bottom:14px"><h2 style="margin:12px 0 4px">Com comprovativo (${r.orders.length})</h2><div class="list">${r.orders.length ? r.orders.map(row).join("") : `<div class="empty"><b>Tudo confirmado ✓</b>Não há comprovativos à espera.</div>`}</div></section>
        <details class="card"><summary style="cursor:pointer;font-weight:800">A aguardar pagamento (${p.orders.length})</summary><div class="list" style="margin-top:8px">${p.orders.map(row).join("") || `<p class="muted small">Nenhum.</p>`}</div></details>`;
    } else if (tab === "produtores") {
      const r = await api("plat_producers");
      cache.platProducers = r;
      const PST = { active: ["Ativo", "s-paid"], pending: ["Por aprovar", "s-review"], blocked: ["Suspenso", "s-cancelled"] };
      view().innerHTML = head + `<section class="card" style="padding:6px 14px"><div class="list">${r.producers.map((x) => `<div class="li" style="cursor:default;flex-wrap:wrap">
        <span class="av">${esc(initials(x.name))}</span>
        <span class="t"><b>${esc(x.business_name || x.name)}${x.role === "owner" ? ` <span class="muted small">· conta-dona</span>` : ""}</b><span>${esc(x.name)} · ${esc(x.email)}${x.phone ? ` · ${esc(fmtPhone(x.phone))}` : ""}</span>
          <span>${x.products} produtos · ${x.sales} vendas · GMV ${kz(x.gmv)} · taxas ${kz(x.fees)} · saldo ${kz(x.balance)} · taxa ${x.fee_pct === null ? `${String(r.default_fee).replace(".", ",")}% (padrão)` : `${String(x.fee_pct).replace(".", ",")}%`}</span></span>
        <span class="row"><span class="pill ${(PST[x.status] || [])[1]}">${(PST[x.status] || [x.status])[0]}</span>
          ${x.status === "pending" ? `<button class="btn sm green" data-prod-approve="${x.id}">Aprovar</button>` : ""}
          ${x.phone ? `<a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/244${esc(x.phone)}">${ic("wa")}</a>` : ""}
          ${x.role !== "owner" ? `<button class="btn sm" data-prod-edit="${x.id}">Gerir</button>` : ""}</span></div>`).join("")}</div></section>`;
    } else if (tab === "saques") {
      const rows = await api("plat_withdrawals");
      const WST = { requested: ["Por transferir", "s-review"], paid: ["Pago", "s-paid"], rejected: ["Recusado", "s-cancelled"] };
      view().innerHTML = head + `<section class="card" style="padding:6px 14px"><div class="list">${rows.length ? rows.map((w) => `<div class="li" style="cursor:default;flex-wrap:wrap">
        <span class="av">${ic(w.kind === "affiliate" ? "people" : "bank")}</span>
        <span class="t"><b>${kz(w.amount - w.fee)} · ${esc(w.kind === "affiliate" ? `Afiliado ${w.affiliate_name || ""} (de ${w.producer_name})` : w.producer_name)}</b>
          <span>${fullDate(w.created_at)} · IBAN <span class="mono">${esc((w.bank || {}).iban || "")}</span> · ${esc((w.bank || {}).holder || "")}${(w.bank || {}).bank ? ` · ${esc(w.bank.bank)}` : ""}</span>${w.note ? `<span>${esc(w.note)}</span>` : ""}</span>
        <span class="row"><span class="pill ${(WST[w.status] || [])[1]}">${(WST[w.status] || [w.status])[0]}</span>
          ${w.status === "requested" ? `<button class="btn sm" data-copy="${esc((w.bank || {}).iban || "")}">Copiar IBAN</button><button class="btn sm green" data-wd="${w.id}:paid">Marcar como pago</button><button class="btn sm red" data-wd="${w.id}:rejected">Recusar</button>` : ""}</span></div>`).join("") : `<div class="empty"><b>Sem pedidos de levantamento</b>Quando um produtor ou afiliado pedir para levantar, aparece aqui.</div>`}</div></section>`;
    } else {
      const g = await api("plat_settings");
      view().innerHTML = head + `<form id="platForm" class="grid g2 stack">
        <section class="card"><h2>${ic("wallet")} Taxas da MidasPay</h2>
          <div class="grid g2 form2">
            <label class="f"><span>Taxa por venda</span><div class="pfx"><input class="in" name="platform_fee_pct" type="number" step="0.01" min="0" max="50" value="${g.platform_fee_pct}"><span>%</span></div></label>
            <label class="f"><span>+ valor fixo por venda</span><div class="pfx"><input class="in" name="platform_fee_fixed" type="number" min="0" step="50" value="${g.platform_fee_fixed}"><span>Kz</span></div></label>
          </div>
          <small class="muted">Podes dar uma taxa diferente a cada produtor em Produtores → Gerir.</small>
          <div class="grid g2 form2" style="margin-top:14px">
            <label class="f"><span>Libertação do saldo</span><div class="pfx"><input class="in" name="release_days" type="number" min="0" max="60" value="${g.release_days}"><span>dias</span></div><small>Tempo para cobrir reembolsos.</small></label>
            <label class="f"><span>Levantamento mínimo</span><div class="pfx"><input class="in" name="withdraw_min" type="number" min="0" step="500" value="${g.withdraw_min}"><span>Kz</span></div></label>
          </div>
          <label class="f"><span>Taxa por levantamento</span><div class="pfx"><input class="in" name="withdraw_fee" type="number" min="0" step="50" value="${g.withdraw_fee}"><span>Kz</span></div></label>
        </section>
        <section class="card"><h2>${ic("people")} Novos produtores</h2>
          <label class="check"><input type="checkbox" name="signup_open" ${g.signup_open !== false ? "checked" : ""}> Aceitar novas contas em ${esc(g.site)}/pay</label>
          <label class="check"><input type="checkbox" name="signup_review" ${g.signup_review ? "checked" : ""}> Aprovar cada conta antes de poder vender</label>
          <label class="f" style="margin-top:12px"><span>WhatsApp de suporte da MidasPay</span><input class="in" name="platform_whatsapp" value="${esc(g.platform_whatsapp || "")}" inputmode="numeric" placeholder="923 000 000"><small>Aparece no painel dos produtores e na página /pay.</small></label>
        </section>
        <section class="card"><h2>Pagamento por referência (manual)</h2>
          <p class="small muted" style="margin:0 0 10px">Usado quando a ProxyPay não está ligada: o cliente paga a esta referência e envia o comprovativo; tu confirmas em “Confirmar pagamentos”.</p>
          <div class="grid g2 form2">
            <label class="f"><span>Entidade</span><input class="in" name="entity" value="${esc(g.entity)}" inputmode="numeric"></label>
            <label class="f"><span>Referência</span><input class="in" name="reference" value="${esc(g.reference)}" inputmode="numeric"></label>
          </div>
          <label class="f"><span>Validade da referência</span><div class="pfx"><input class="in" name="reference_hours" type="number" min="1" max="168" value="${esc(g.reference_hours)}"><span>horas</span></div></label>
        </section>
        <section class="card ${g.proxypay ? "" : "setup"}"><h2>${ic("shield")} Pagamentos automáticos (ProxyPay)</h2>
          ${g.proxypay ? `<p class="ok" style="margin:0 0 8px">✓ Ligada${g.proxypay_sandbox ? " (modo de testes)" : ""} · entidade ${esc(g.proxypay_entity)}</p>
            <p class="small muted" style="margin:0 0 10px">Cada pedido recebe uma referência única com o valor exato. Quando o cliente paga, a venda é confirmada sozinha e o acesso é enviado.</p>
            <div class="linkbox"><code>${esc(g.site)}/api/p?a=proxypay</code><button type="button" class="btn sm" data-copy="${esc(g.site)}/api/p?a=proxypay">Copiar</button></div>
            <p class="small muted" style="margin:8px 0 10px">Este é o URL de callback a configurar na ProxyPay.</p>
            <button type="button" class="btn sm" data-act="ppSync">Verificar pagamentos agora</button>`
          : `<p class="small" style="margin:0 0 8px">Com a ProxyPay (EMIS), cada cliente recebe uma <b>referência Multicaixa única</b> e a venda é <b>confirmada automaticamente</b>, sem comprovativos.</p>
            <ol class="small" style="margin:0 0 10px;padding-left:18px"><li>Cria conta em proxypay.co.ao e pede a chave da API.</li><li>Na Vercel → Settings → Environment Variables, adiciona <code>PROXYPAY_API_KEY</code> e <code>PROXYPAY_ENTITY</code> (para testar: <code>PROXYPAY_SANDBOX=1</code>).</li><li>Na ProxyPay, define o callback: <code>${esc(g.site)}/api/p?a=proxypay</code></li><li>Faz Redeploy. Pronto.</li></ol>`}
        </section>
        <div class="savebar"><button class="btn gold" type="submit">Guardar</button></div>
      </form>`;
      document.getElementById("platForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target;
        try {
          await api("plat_settings_save", { platform_fee_pct: Number(f.platform_fee_pct.value), platform_fee_fixed: Number(f.platform_fee_fixed.value), release_days: Number(f.release_days.value),
            withdraw_min: Number(f.withdraw_min.value), withdraw_fee: Number(f.withdraw_fee.value), signup_open: f.signup_open.checked, signup_review: f.signup_review.checked,
            platform_whatsapp: f.platform_whatsapp.value, entity: f.entity.value, reference: f.reference.value, reference_hours: Number(f.reference_hours.value) });
          toast("Plataforma atualizada");
        } catch (x) { toast(x.message, true); }
      });
    }
  }
  function producerModal(x) {
    modal(`Gerir ${esc(x.business_name || x.name)}`, `
      <dl class="kv small" style="margin:0 0 14px"><dt>Conta criada</dt><dd>${fullDate(x.created_at)}</dd><dt>Última entrada</dt><dd>${fullDate(x.last_login)}</dd><dt>IBAN</dt><dd class="mono">${esc((x.bank || {}).iban || "—")}</dd></dl>
      <label class="f"><span>Estado</span><select class="in" name="status"><option value="active" ${x.status === "active" ? "selected" : ""}>Ativo: pode vender</option><option value="pending" ${x.status === "pending" ? "selected" : ""}>Por aprovar: checkouts desligados</option><option value="blocked" ${x.status === "blocked" ? "selected" : ""}>Suspenso: sem acesso e checkouts desligados</option></select></label>
      <label class="f"><span>Taxa por venda</span><div class="pfx"><input class="in" name="fee_pct" type="number" step="0.01" min="0" max="50" value="${x.fee_pct === null ? "" : x.fee_pct}" placeholder="Padrão (${cache.platProducers.default_fee}%)"><span>%</span></div><small>Vazio = taxa padrão da plataforma.</small></label>
    `, async (f) => { await api("plat_producer_save", { id: x.id, status: f.status.value, fee_pct: f.fee_pct.value === "" ? null : Number(f.fee_pct.value) }); toast("Produtor atualizado"); route(); });
  }

  // Ações das páginas novas
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-cmod],[data-cles],[data-cles-add],[data-cmove],[data-coupon],[data-open-order],[data-prod-approve],[data-prod-edit],[data-wd],[data-metric],[data-sso],[data-act]");
    if (!t) return;
    const d = t.dataset;
    try {
      if (d.act === "meMenu") meMenu(t);
      else if (d.act === "avatarPick") pickAvatar();
      else if (d.act === "avatarDel") { ME.producer = await api("avatar_save", { avatar_url: "" }); paintNav(); toast("Foto removida"); route(); }
      else if (d.metric) { dashMetric = d.metric; const s0 = cache.dash; if (s0) pageDash(); }
      else if (d.sso !== undefined) { t.disabled = true; const r = await api("codedrop_sso", {}); window.open(r.url, "_blank", "noopener"); t.disabled = false; }
      else if (d.act === "modAdd") moduleModal();
      else if (d.cmod) moduleModal(findMod(d.cmod));
      else if (d.clesAdd) lessonModal({}, Number(d.clesAdd));
      else if (d.cles) lessonModal(findLes(d.cles), Number(d.mod));
      else if (d.act === "modDel") { if (confirm("Apagar este módulo e todas as aulas dele?")) { document.querySelector(".modal-bg").remove(); await courseCall("module_del", { id: Number(d.id) }); toast("Módulo apagado"); } }
      else if (d.act === "lesDel") { if (confirm("Apagar esta aula?")) { document.querySelector(".modal-bg").remove(); await courseCall("lesson_del", { id: Number(d.id) }); toast("Aula apagada"); } }
      else if (d.cmove) { const [kind, id, dir] = d.cmove.split(":"); t.disabled = true; await courseCall("move", { kind, id: Number(id), dir }); }
      else if (d.act === "courseEdit") courseModal();
      else if (d.act === "students") studentsSheet(Number(d.pid));
      else if (d.act === "newCoupon") couponModal();
      else if (d.coupon) couponModal(cache.coupons.find((c) => c.id === Number(d.coupon)));
      else if (d.act === "delCoupon") { if (confirm("Apagar este cupão?")) { document.querySelector(".modal-bg").remove(); await api("coupon_delete", { id: Number(d.id) }); toast("Cupão apagado"); route(); } }
      else if (d.act === "withdraw") withdrawModal();
      else if (d.openOrder) openOrder(d.openOrder);
      else if (d.prodApprove) { await api("plat_producer_save", { id: Number(d.prodApprove), status: "active", fee_pct: (cache.platProducers.producers.find((x) => x.id === Number(d.prodApprove)) || {}).fee_pct }); toast("Produtor aprovado"); route(); }
      else if (d.prodEdit) producerModal(cache.platProducers.producers.find((x) => x.id === Number(d.prodEdit)));
      else if (d.wd) {
        const [id, st] = d.wd.split(":");
        const note = st === "paid" ? prompt("Confirmas que já transferiste? Podes escrever uma nota (ex.: n.º da transferência):", "") : prompt("Motivo da recusa (o valor volta ao saldo):", "");
        if (note === null) return;
        await api("plat_withdrawal_status", { id: Number(id), status: st, note });
        toast(st === "paid" ? "Levantamento marcado como pago" : "Levantamento recusado"); route();
      }
      else if (d.act === "ppSync") { t.disabled = true; const r = await api("plat_sync", {}); toast(r.confirmed ? `${r.confirmed} pagamentos confirmados` : "Sem pagamentos novos"); t.disabled = false; }
    } catch (x) { toast(x.message, true); if (t.disabled !== undefined) t.disabled = false; }
  });

  async function refreshMe() { try { ME = await api("me"); paintNav(); } catch (_) {} }
  async function boot() {
    ME = await api("me");
    NAV = NAV_ALL.filter((n) => n[0] !== "plataforma" || ME.producer.owner);
    shell(); route(); refreshBadge();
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
      if (["image_url", "banner_url", "hero_url", "cover_url"].includes(e.target.name)) e.target.parentNode.querySelector(".pv").style.backgroundImage = `url('${e.target.value}')`;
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
      else if (d.filter !== undefined && (t.classList.contains("stat") || t.classList.contains("todo"))) { e.preventDefault(); orderFilter = d.filter; location.hash = "#/vendas"; }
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
    try { await boot(); setInterval(refreshBadge, 60000); }
    catch (_) { showLogin(); }
  })();
})();
