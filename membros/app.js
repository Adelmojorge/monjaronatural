/* Área de membros Código Drop · estilo Netflix · comunidade estilo WhatsApp */
(function () {
  "use strict";
  var $app = document.getElementById("app");
  var $modal = document.getElementById("modal");
  var S = { me: null, data: null, admin: false, realAdmin: false, preview: false, edit: false, chat: { last: 0, timer: null, list: [] }, vp: null };
  try { S.edit = localStorage.getItem("cd_edit") === "1"; S.preview = localStorage.getItem("cd_preview") === "1"; } catch (e) {}
  // Vindo do painel MidasPay (entrada direta): abre já em modo editor
  if (/[?&]editar=1/.test(location.search)) { S.edit = true; S.preview = false; try { localStorage.setItem("cd_edit", "1"); localStorage.setItem("cd_preview", "0"); } catch (e) {} history.replaceState(null, "", location.pathname + location.hash); }

  /* ---------------- utilidades ---------------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function kz(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz"; }
  function toast(msg, bad) {
    var t = document.getElementById("toast");
    t.innerHTML = '<div class="' + (bad ? "bad" : "") + '">' + esc(msg) + "</div>";
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.innerHTML = ""; }, 3200);
  }
  // Confirmação dentro da página (as janelas nativas do navegador podem estar bloqueadas)
  function ask(msg, yes, label) {
    var box = document.createElement("div");
    box.className = "ov ask-ov";
    box.innerHTML = '<div class="dlg ask-d" role="alertdialog" aria-modal="true"><p>' + esc(msg) + '</p><div class="ask-r"><button type="button" class="btn" data-no>Voltar</button><button type="button" class="btn red" data-yes>' + esc(label || "Sim, apagar") + '</button></div></div>';
    function end(ok) { box.remove(); document.removeEventListener("keydown", key, true); if (ok) yes(); }
    function key(e) { if (e.key === "Escape") { e.stopPropagation(); end(false); } }
    box.addEventListener("click", function (e) { e.stopPropagation(); if (e.target === box || e.target.closest("[data-no]")) end(false); else if (e.target.closest("[data-yes]")) end(true); });
    document.addEventListener("keydown", key, true);
    document.body.appendChild(box); box.querySelector("[data-yes]").focus();
  }
  function api(action, body, opts) {
    opts = opts || {};
    var init = { method: body !== undefined ? "POST" : "GET", headers: {}, credentials: "same-origin" };
    if (body !== undefined) {
      if (opts.raw) { init.body = body; init.headers["Content-Type"] = opts.type; }
      else { init.body = JSON.stringify(body); init.headers["Content-Type"] = "application/json"; }
    }
    return fetch("/api/m?a=" + action + (opts.qs || ""), init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || "Algo correu mal. Tenta outra vez."); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  var LOGO = '<svg viewBox="0 0 64 64" width="26" height="26" fill="none" stroke="#48F1AC" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 16 4 32l13 16"/><path d="M47 16l13 16-13 16"/><path d="M32 14v34"/><path d="M22 38l10 10 10-10"/></svg>';
  function logo() { return '<a href="#/" class="logo">' + LOGO + 'CÓDIGO <b>DROP</b></a>'; }
  var I = {
    play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
    info: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    chat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M4 20l1.4-4A8 8 0 1 1 8 19z"/></svg>',
    lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#03140c" stroke-width="4"><path d="m5 12 5 5 9-10"/></svg>',
    left: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m15 5-7 7 7 7"/></svg>',
    right: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m9 5 7 7-7 7"/></svg>',
    send: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M3 20.5 21 12 3 3.5 3 10l12 2-12 2z"/></svg>',
    home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/></svg>',
    grid: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="9" rx="1"/><rect x="3" y="15" width="7" height="6" rx="1"/><rect x="14" y="15" width="7" height="6" rx="1"/></svg>',
    bag: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  };
  function md(src) {
    var lines = String(src || "").split("\n"), out = [], list = null;
    function inline(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>").replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="btn green" href="$2" target="_blank" rel="noopener" style="margin:6px 0">$1</a>'); }
    function close() { if (list) { out.push("</" + list + ">"); list = null; } }
    lines.forEach(function (l) {
      var m;
      if (/^\s*$/.test(l)) { close(); return; }
      if ((m = l.match(/^#{1,3}\s+(.*)/))) { close(); out.push("<h2>" + inline(m[1]) + "</h2>"); return; }
      if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; } out.push("<li>" + inline(m[1]) + "</li>"); return; }
      if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; } out.push("<li>" + inline(m[1]) + "</li>"); return; }
      if ((m = l.match(/^>\s?(.*)/))) { close(); out.push("<blockquote>" + inline(m[1]) + "</blockquote>"); return; }
      close(); out.push("<p>" + inline(l) + "</p>");
    });
    close();
    return out.join("");
  }
  function thumb(l, mod) { return mod.banner_url || mod.cover_url || "/membros/img/hero.jpg"; }
  function allLessons() {
    var arr = [];
    (S.data ? S.data.modules : []).forEach(function (m) { if (m.locked || m.mlock) return; m.lessons.forEach(function (l) { if (!l.mlock) arr.push({ l: l, m: m }); }); });
    return arr;
  }
  function findLesson(id) { var r = null; allLessons().forEach(function (x) { if (x.l.id === id) r = x; }); return r; }
  function nextLesson() { var a = allLessons(); for (var i = 0; i < a.length; i++) if (!a[i].l.done) return a[i]; return a[0] || null; }
  function modProg(m) { var n = m.lessons.length, d = m.lessons.filter(function (l) { return l.done; }).length; return n ? Math.round(d * 100 / n) : 0; }
  function totals() { var a = allLessons(), d = a.filter(function (x) { return x.l.done; }).length; return { n: a.length, d: d, p: a.length ? Math.round(d * 100 / a.length) : 0 }; }
  function shortTitle(t) { return String(t).replace(/^(Aula|Módulo)\s+\d+\s*[—–-]\s*/i, ""); }
  function modTag(m) { var x = String(m.title).match(/^Módulo\s+(\d+)/i); return x ? "M" + x[1] : (m.title.split(/[\s—–-]/)[0] || "").toUpperCase(); }

  /* ---------------- aparência (claro / escuro) ---------------- */
  function themePref() { try { return localStorage.getItem("cd_theme") || "dark"; } catch (e) { return "dark"; } }
  function applyTheme(p) {
    var t = p === "auto" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : p;
    document.documentElement.setAttribute("data-theme", t);
    var mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.setAttribute("content", t === "light" ? "#F4F7F5" : "#040806");
  }
  function setTheme(p) { try { localStorage.setItem("cd_theme", p); } catch (e) {} applyTheme(p); }
  applyTheme(themePref());
  try { matchMedia("(prefers-color-scheme: light)").addEventListener("change", function () { if (themePref() === "auto") applyTheme("auto"); }); } catch (e) {}
  function isLight() { return document.documentElement.getAttribute("data-theme") === "light"; }

  /* ---------------- foto de perfil ---------------- */
  function myAvatar() { return S.me ? S.me.avatar || "" : S.realAdmin ? S.adminAvatar || "" : ""; }
  function avatarHtml(url, name, cls) {
    return url ? '<span class="' + (cls || "av") + ' has"><img src="' + esc(url) + '" alt=""></span>' : '<span class="' + (cls || "av") + '">' + esc(((name || "?").trim().charAt(0) || "?").toUpperCase()) + "</span>";
  }
  // Reduz a foto no navegador (quadrado 320×320, JPEG) antes de enviar
  function shrinkPhoto(file) {
    return new Promise(function (ok, bad) {
      if (!/^image\//.test(file.type)) return bad(new Error("Escolhe uma imagem (JPG, PNG ou WebP)."));
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement("canvas"); c.width = c.height = 320;
        c.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 320, 320);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? ok(b) : bad(new Error("Não foi possível ler a foto.")); }, "image/jpeg", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(u); bad(new Error("Não foi possível abrir esta imagem.")); };
      img.src = u;
    });
  }
  function pickAvatar() {
    var inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      toast("A enviar a foto…");
      shrinkPhoto(f).then(function (b) { return api("avatar", b, { raw: true, type: "image/jpeg" }); }).then(function (j) {
        if (S.me) S.me = j.member || S.me; else S.adminAvatar = j.avatar;
        toast("Foto atualizada"); route();
      }).catch(function (er) { toast(er.message, true); });
    };
    inp.click();
  }

  /* ---------------- dados ---------------- */
  function load() {
    return api("me").then(function (j) {
      S.me = j.member; S.realAdmin = !!j.admin; S.adminAvatar = j.admin_avatar || "";
      if (!S.realAdmin) S.preview = false;
      S.admin = S.realAdmin && !S.preview;
      S.data = j.course ? j : null;
      if (S.data && S.preview) { S.data.community = false; S.data.admin = false; S.data.modules.forEach(function (m) { if (m.mentor_lock) m.mlock = true; m.lessons.forEach(function (l) { if (l.mentor_lock || m.mentor_lock) { l.mlock = true; delete l.body; delete l.youtube_id; } }); }); }
      if (!S.admin) S.edit = false;
      return j;
    });
  }
  function setData(j) { if (j && j.modules) { S.data = Object.assign({}, S.data, j); } }

  /* ---------------- moldura ---------------- */
  function nav(active) {
    var who = S.me ? S.me.name : "Administrador";
    var ini = (who || "?").trim().charAt(0).toUpperCase();
    var comLock = S.data && !S.data.community ? ' <span class="lock">' + I.lock + "</span>" : "";
    return '<header class="nav" id="nav">' + logo() +
      '<nav class="links"><a href="#/" class="' + (active === "home" ? "on" : "") + '">Início</a>' +
      '<a href="#/modulos" class="' + (active === "mods" ? "on" : "") + '">Módulos</a>' +
      '<a href="#/produtos" class="' + (active === "prod" ? "on" : "") + '">Produtos</a>' +
      '<a href="#/comunidade" class="' + (active === "com" ? "on" : "") + '">Comunidade' + comLock + "</a>" +
      (S.admin ? '<a href="#/gestao" class="' + (active === "admin" ? "on" : "") + '">Gestão</a>' : "") + "</nav>" +
      '<div class="right">' + (S.admin ? '<button class="btn sm ' + (S.edit ? "green" : "ghost") + '" data-act="toggle-edit">' + (S.edit ? "✎ A editar" : "✎ Editar") + "</button>" : "") +
      '<div class="menu" id="menu"><button class="avatar' + (myAvatar() ? " has" : "") + '" data-act="menu" aria-label="Conta">' + (myAvatar() ? '<img src="' + esc(myAvatar()) + '" alt="">' : esc(ini)) + "</button>" +
      '<div class="drop"><div class="who"><b>' + esc(who) + "</b>" + esc(S.me ? S.me.email : "Modo administrador") + "</div>" +
      '<a href="#/conta">' + I.user + (S.me ? " A minha conta" : " Foto e aparência") + "</a>" +
      '<button data-act="theme">' + (isLight() ? "🌙 Modo escuro" : "☀️ Modo claro") + "</button>" +
      '<a href="#/comunidade">' + I.chat + " Comunidade</a>" +
      (S.data && S.data.course.support_whatsapp ? '<a href="https://wa.me/' + esc(S.data.course.support_whatsapp) + '" target="_blank" rel="noopener">💬 Suporte no WhatsApp</a>' : "") +
      (S.admin ? '<button data-act="preview-on">👁 Ver como aluno</button>' : "") + (S.preview ? '<button data-act="preview-off">✎ Voltar a administrador</button>' : "") +
      '<button data-act="install">📲 Instalar a app</button>' +
      '<button data-act="logout">↩ Sair</button></div></div></div></header>' +
      '<nav class="mobnav"><a href="#/" class="' + (active === "home" ? "on" : "") + '">' + I.home + "Início</a>" +
      '<a href="#/modulos" class="' + (active === "mods" ? "on" : "") + '">' + I.grid + "Módulos</a>" +
      '<a href="#/produtos" class="' + (active === "prod" ? "on" : "") + '">' + I.bag + "Produtos</a>" +
      '<a href="#/comunidade" class="' + (active === "com" ? "on" : "") + '">' + I.chat + "Comunidade</a>" +
      '<a href="' + (S.admin ? "#/gestao" : "#/conta") + '" class="' + (active === "me" || active === "admin" ? "on" : "") + '">' + I.user + (S.admin ? "Gestão" : "Conta") + "</a></nav>";
  }
  function edBar() {
    if (S.preview) return '<div class="ed-bar"><span>👁 Estás a ver como aluno (sem comunidade)</span><button class="btn sm green" data-act="preview-off">Voltar a administrador</button></div>';
    return S.admin && S.edit ? '<div class="ed-bar"><span>Modo editor</span><button class="btn sm green" data-act="new-module">+ Módulo</button><button class="btn sm ghost" data-act="course-settings">Definições</button><button class="btn sm ghost" data-act="toggle-edit">Sair</button></div>' : "";
  }
  function footer() {
    return '<footer class="foot">© ' + new Date().getFullYear() + " Código Drop · Adelmo Jorge · Área de membros. Os resultados dependem da dedicação e da execução de cada pessoa.</footer>";
  }
  function mount(html, active) {
    stopChat(); stopPlayer();
    document.body.classList.toggle("has-mobnav", !!active);
    $app.innerHTML = (active ? nav(active) : "") + html + edBar();
    window.scrollTo(0, 0);
    onScroll();
    bindTracks();
  }
  function onScroll() { var n = document.getElementById("nav"); if (n) n.classList.toggle("solid", window.scrollY > 30 || !document.querySelector(".hero")); }
  window.addEventListener("scroll", onScroll, { passive: true });

  function bindTracks() {
    document.querySelectorAll(".track-wrap").forEach(function (w) {
      var t = w.querySelector(".track");
      w.querySelectorAll(".arrow").forEach(function (a) {
        a.onclick = function () { t.scrollBy({ left: (a.classList.contains("l") ? -1 : 1) * t.clientWidth * 0.85, behavior: "smooth" }); };
      });
    });
  }

  /* ---------------- páginas: entrada ---------------- */
  function authShell(inner) {
    return '<div class="auth"><div class="top">' + logo() + '</div><div class="authbox">' + inner + "</div></div>";
  }
  function pageLogin(msg) {
    mount(authShell(
      "<h1>Entrar</h1><p class=\"sub\">Área de membros do Código Drop</p>" + (msg ? '<div class="note">' + esc(msg) + "</div>" : "") +
      '<div id="err"></div><form id="f"><div class="field"><label>E-mail</label><input name="email" type="email" autocomplete="email" required></div>' +
      '<div class="field"><label>Palavra-passe</label><input name="password" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn green block" type="submit">Entrar</button></form>' +
      '<div class="alt">Primeira vez aqui? <a href="#/criar-conta">Cria a tua conta</a></div>' +
      '<div class="alt" style="margin-top:8px"><a href="#/recuperar" style="font-weight:500;color:#a8b3ae">Esqueci-me da palavra-passe</a></div>' +
      '<div class="alt" style="margin-top:22px;font-size:12px"><a href="#/admin" style="font-weight:500;color:#6f7d76">Entrar como administrador</a></div>'
    ));
    formSubmit("login", function () { afterLogin(); });
  }
  function proofFields() {
    return '<div class="field"><label>E-mail usado na compra</label><input name="email" type="email" autocomplete="email" required></div>' +
      '<div class="field"><label>N.º do pedido</label><input name="code" placeholder="Ex.: MD-AB12CD" autocapitalize="characters" required>' +
      '<div class="hint">Está no e-mail "Pagamento confirmado" que recebeste (começa por MD-).</div></div>';
  }
  function pageSignup() {
    mount(authShell(
      "<h1>Cria a tua conta</h1><p class=\"sub\">Usa os dados do e-mail de confirmação da tua compra.</p><div id=\"err\"></div><form id=\"f\">" +
      '<div class="field"><label>O teu nome</label><input name="name" autocomplete="name" required></div>' + proofFields() +
      '<div class="field"><label>Cria uma palavra-passe</label><input name="password" type="password" autocomplete="new-password" minlength="8" required><div class="hint">Pelo menos 8 caracteres.</div></div>' +
      '<button class="btn green block" type="submit">Criar conta e entrar</button></form><div class="alt">Já tens conta? <a href="#/entrar">Entrar</a></div>'
    ));
    prefill();
    formSubmit("signup", function () { sessionStorage.removeItem("cd_promo"); afterLogin(); });
  }
  function pageReset() {
    mount(authShell(
      "<h1>Nova palavra-passe</h1><p class=\"sub\">Confirma a tua compra e escolhe uma palavra-passe nova.</p><div id=\"err\"></div><form id=\"f\">" + proofFields() +
      '<div class="field"><label>Nova palavra-passe</label><input name="password" type="password" autocomplete="new-password" minlength="8" required></div>' +
      '<button class="btn green block" type="submit">Guardar e entrar</button></form><div class="alt"><a href="#/entrar">Voltar a entrar</a></div>'
    ));
    prefill();
    formSubmit("reset", function () { afterLogin(); });
  }
  function pageAdminLogin() {
    mount(authShell(
      "<h1>Administrador</h1><p class=\"sub\">Usa a mesma palavra-passe do painel MidasPay.</p><div id=\"err\"></div><form id=\"f\">" +
      '<div class="field"><label>Palavra-passe da MidasPay</label><input name="password" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn green block" type="submit">Entrar</button></form><div class="alt"><a href="#/entrar">Voltar</a></div>'
    ));
    formSubmit("admin_login", function () { S.edit = true; try { localStorage.setItem("cd_edit", "1"); } catch (e) {} afterLogin(); });
  }
  function prefill() {
    var p = new URLSearchParams(location.search), f = document.getElementById("f");
    ["email", "code"].forEach(function (k) { var v = p.get(k === "code" ? "pedido" : k); if (v && f[k]) f[k].value = v; });
  }
  function formSubmit(action, done) {
    var f = document.getElementById("f");
    f.onsubmit = function (e) {
      e.preventDefault();
      var b = {}; new FormData(f).forEach(function (v, k) { b[k] = String(v).trim(); });
      var btn = f.querySelector("button[type=submit]"); btn.disabled = true;
      document.getElementById("err").innerHTML = "";
      api(action, b).then(done).catch(function (er) {
        document.getElementById("err").innerHTML = '<div class="err">' + esc(er.message) + "</div>";
        btn.disabled = false;
      });
    };
  }
  function afterLogin() {
    load().then(function () { if (location.hash === "#/" ) route(); else location.hash = "#/"; maybePromo(true); });
  }

  /* ---------------- pop-up da comunidade ---------------- */
  function maybePromo(force) {
    if (!S.data || S.data.community || S.admin) return;
    var seen = false; try { seen = sessionStorage.getItem("cd_promo") === "1"; } catch (e) {}
    if (seen && !force) return;
    try { sessionStorage.setItem("cd_promo", "1"); } catch (e) {}
    setTimeout(showPromo, force ? 500 : 900);
  }
  function checkoutUrl() {
    var u = (S.data && S.data.course.community_checkout) || "/c/comunidade-codigo-drop";
    try {
      var x = new URL(u, location.origin);
      if (S.me) { x.searchParams.set("email", S.me.email); x.searchParams.set("nome", S.me.name); }
      return x.toString();
    } catch (e) { return u; }
  }
  function showPromo() {
    if (!S.data) return;
    var price = S.data.course.community_price ? kz(S.data.course.community_price) : "";
    modal('<div class="dlg promo"><button class="x" data-act="close">×</button><div class="art"></div><div class="bd">' +
      '<div class="kick">COMUNIDADE CÓDIGO DROP</div><h2>Não faças isto sozinho.</h2>' +
      "<p>Entra na comunidade dos alunos: tiras dúvidas comigo, partilhas resultados e aprendes com quem já está a fechar clientes.</p>" +
      '<div class="feat"><div>✅ Chat da comunidade aberto 24h, dentro da área de membros</div><div>✅ Aulas ao vivo comigo todos os sábados a partir das 22:30</div><div>✅ Respostas às tuas dúvidas e revisão das tuas propostas</div></div>' +
      '<a class="btn green block" href="' + esc(checkoutUrl()) + '" target="_blank" rel="noopener">Quero entrar na comunidade' + (price ? " · " + price : "") + "</a>" +
      '<button class="later" data-act="close">Agora não</button></div></div>');
  }
  function modal(html) {
    $modal.innerHTML = '<div class="ov" data-act="ov">' + html + "</div>";
  }
  function closeModal() { $modal.innerHTML = ""; }

  /* ---------------- páginas: início ---------------- */
  function pageHome() {
    var d = S.data, c = d.course, nx = nextLesson(), t = totals();
    var hero = '<section class="hero"><div class="bg" style="background-image:url(\'' + esc(c.hero_url || "/membros/img/hero.jpg") + '\')"></div><div class="in">' +
      '<div class="kicker">' + LOGO.replace('width="26" height="26"', 'width="16" height="16"') + " CURSO</div>" +
      "<h1>Código<b>Drop</b></h1>" +
      '<div class="meta"><span class="match">' + t.p + "% concluído</span><span>" + d.modules.length + " módulos</span><span>" + t.n + ' aulas</span><span class="tag">PT</span></div>' +
      "<p>" + esc(c.tagline) + "</p>" +
      '<div class="ctas">' + (nx ? '<a class="btn white" href="#/aula/' + nx.l.id + '">' + I.play + (t.d ? " Continuar" : " Começar") + "</a>" : "") +
      '<a class="btn grey" href="#/comunidade">' + I.chat + " Comunidade</a></div>" +
      (nx ? '<div class="next">' + (t.d ? "A seguir: " : "Primeira aula: ") + "<b>" + esc(shortTitle(nx.l.title)) + "</b> · " + esc(modTag(nx.m)) + "</div>" : "") +
      "</div></section>";

    var rows = '<div class="row"><h2>Módulos <small>' + d.modules.length + ' módulos · escolhe um para ver as aulas</small></h2><div class="mgrid">' +
      d.modules.map(function (m) { return posterCard(m, 0); }).join("") +
      (S.edit ? '<div class="poster addm" data-act="new-module"><span>+ Novo módulo</span></div>' : "") + "</div></div>";
    mount(hero + '<div class="rows">' + rows + "</div>" + footer(), "home");
  }
  function row(title, extra, cards, sub) {
    return '<div class="row"><h2>' + title + (sub ? " <small>" + esc(sub) + "</small>" : "") + (extra || "") + '</h2><div class="track-wrap"><button class="arrow l">' + I.left + '</button><div class="track">' + cards + '</div><button class="arrow r">' + I.right + "</button></div></div>";
  }
  function edMini(kind, id) {
    return '<span class="ed-mini"><button data-act="move" data-kind="' + kind + '" data-id="' + id + '" data-dir="up" title="Subir">↑</button><button data-act="move" data-kind="' + kind + '" data-id="' + id + '" data-dir="down" title="Descer">↓</button><button data-act="edit-' + kind + '" data-id="' + id + '" title="Editar">✎</button></span>';
  }
  function lessonCard(l, m) {
    var num = String(l.position).padStart(2, "0");
    return '<div class="card" data-go="#/aula/' + l.id + '"><div class="th" style="background-image:url(\'' + esc(thumb(l, m)) + '\')">' +
      '<span class="num">' + esc(modTag(m)) + " · AULA " + num + "</span>" +
      (l.done ? '<span class="ok">' + I.check + "</span>" : !l.has_video ? '<span class="soon">Vídeo em breve</span>' : "") +
      '<div class="play"><span>' + I.play.replace('fill="currentColor"', 'fill="#000"') + "</span></div></div>" +
      '<div class="pbar"><i style="width:' + (l.done ? 100 : 0) + '%"></i></div>' +
      '<div class="bd"><b>' + esc(shortTitle(l.title)) + "</b><span>" + (l.duration ? esc(l.duration) + " · " : "") + esc(m.title.replace(/\s*[—–-].*$/, "")) + "</span></div>" +
      (S.edit ? '<button class="edit" data-act="edit-lesson" data-id="' + l.id + '">✎ Editar</button>' : "") + "</div>";
  }
  function posterCard(m, n) {
    return '<div class="poster' + (m.locked || m.mlock ? " locked" : "") + '" data-go="#/modulo/' + m.id + '">' + (m.mlock ? '<span class="lockb">🔒 Bloqueado</span>' : S.admin && m.mentor_lock ? '<span class="lockb">🔒 Fechado aos alunos</span>' : m.locked ? '<span class="lockb">🔒 ' + (m.unlock_price ? kz(m.unlock_price) : "Extra") + "</span>" : "") + (n ? '<span class="big">' + n + "</span>" : "") +
      '<img loading="lazy" src="' + esc(m.cover_url || "/membros/img/hero.jpg") + '" alt="' + esc(m.title) + '"><div class="pp"><i style="width:' + modProg(m) + '%"></i></div>' +
      (S.edit ? '<button class="edit" data-act="edit-module" data-id="' + m.id + '">✎</button>' : "") + "</div>";
  }

  /* ---------------- produtos (order bumps, upsells e extras) ---------------- */
  function pageProducts() {
    mount('<div class="page"><h1 style="font-size:30px;margin-bottom:6px">Produtos</h1><p style="color:var(--mut);margin-bottom:20px;max-width:640px">Tudo o que complementa o Código Drop. O que já compraste abre aqui; o resto fica bloqueado até ao pagamento.</p><div id="pgrid" class="pgrid"><div class="spin"></div></div></div>' + footer(), "prod");
    api("products").then(function (j) {
      var el = document.getElementById("pgrid"); if (!el) return;
      var list = (j.products || []).map(function (p) { if (S.preview) { p.owned = false; delete p.url; delete p.note; } return p; });
      if (!list.length) { el.innerHTML = '<p style="color:var(--mut)">Ainda não há produtos extra.</p>'; return; }
      el.innerHTML = list.map(function (p) {
        var act = p.owned
          ? (p.open ? '<a class="btn green" href="' + esc(p.open) + '">Abrir</a>' : p.url ? '<a class="btn green" href="' + esc(p.url) + '" target="_blank" rel="noopener">Aceder</a>' : '<span class="pill g">Comprado · o acesso foi enviado por e-mail</span>')
          : (p.checkout ? '<a class="btn white" href="' + esc(p.checkout) + '" target="_blank" rel="noopener">' + I.lock + ' Desbloquear · ' + kz(p.price) + '</a>' : '<span class="pill">Indisponível de momento</span>');
        var img = p.image_url ? ' style="background-image:url(' + JSON.stringify(String(p.image_url)).replace(/"/g, "&quot;") + ')"' : "";
        return '<div class="pcard' + (p.owned ? "" : " locked") + '"><div class="pimg"' + img + '>' + (p.owned ? '<span class="pill g">✓ Tens acesso</span>' : '<span class="pill">🔒 Bloqueado</span>') + '</div>' +
          '<div class="pbd"><h3>' + esc(p.name) + '</h3>' + (p.description ? '<p>' + esc(p.description) + '</p>' : "") + (p.owned && p.note ? '<div class="pnote">' + esc(p.note) + '</div>' : "") + '<div class="pact">' + act + '</div></div></div>';
      }).join("");
    }).catch(function (er) { var el = document.getElementById("pgrid"); if (el) el.innerHTML = '<div class="err">' + esc(er.message) + '</div>'; });
  }

  /* ---------------- app no telemóvel ---------------- */
  var INSTALL = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); INSTALL = e; });
  function installApp() {
    if (INSTALL) { INSTALL.prompt(); INSTALL.userChoice.then(function () { INSTALL = null; }); return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var standalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
    modal('<div class="dlg"><button class="x" data-act="close">×</button><div class="bd"><h2>📲 Instalar a app Código Drop</h2>' + (standalone ? '<p>Já estás a usar a app instalada. ✓</p>' : ios
      ? '<ol style="margin:12px 0 0 18px;line-height:1.9"><li>Abre esta página no <b>Safari</b>.</li><li>Toca em <b>Partilhar</b> (o quadrado com a seta para cima).</li><li>Escolhe <b>Adicionar ao ecrã principal</b> e confirma.</li></ol>'
      : '<ol style="margin:12px 0 0 18px;line-height:1.9"><li>Abre esta página no <b>Chrome</b>.</li><li>Toca nos <b>três pontos</b> (⋮) no canto de cima.</li><li>Escolhe <b>Instalar aplicação</b> ou <b>Adicionar ao ecrã principal</b>.</li></ol>') +
      '<p style="color:var(--mut);margin-top:14px">A app abre direto na área de membros, sem a barra do navegador.</p></div></div>');
  }

  /* ---------------- módulos ---------------- */
  function pageModules() {
    var d = S.data;
    var html = '<div class="page"><h1 style="font-size:30px;margin-bottom:18px">Módulos</h1><div class="mgrid" style="padding:0">' +
      d.modules.map(function (m) { return posterCard(m, 0); }).join("") + "</div></div>" + footer();
    mount(html, "mods");
  }
  function pageModule(id) {
    var m = S.data.modules.filter(function (x) { return x.id === id; })[0];
    if (!m) return go("#/");
    var openL = m.lessons.filter(function (l) { return !l.mlock; });
    var first = openL.filter(function (l) { return !l.done; })[0] || openL[0];
    var html = '<div class="page"><div class="mhead" style="background-image:url(\'' + esc(m.banner_url || m.cover_url) + '\')"><div class="in">' +
      '<div class="mono g" style="font-size:12px;letter-spacing:.18em">' + esc(modTag(m)) + " · " + m.lessons.length + " AULAS · " + modProg(m) + "% CONCLUÍDO</div>" +
      "<h1>" + esc(m.title) + "</h1><p>" + esc(m.subtitle) + "</p>" +
      (S.admin && m.mentor_lock ? '<div class="pill" style="margin-bottom:12px">🔒 Este módulo está fechado para os alunos</div>' : "") +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' + (m.mlock ? '<span class="btn ghost" style="cursor:default">' + I.lock + ' Bloqueado pelo mentor</span>' : m.locked ? '<a class="btn green" href="' + esc(m.unlock_url) + '" target="_blank" rel="noopener">🔓 Desbloquear' + (m.unlock_price ? " por " + kz(m.unlock_price) : "") + "</a>" : first ? '<a class="btn white" href="#/aula/' + first.id + '">' + I.play + " Ver aula</a>" : "") +
      (S.edit ? '<button class="btn sm" style="background:var(--gold);color:#1b1306" data-act="edit-module" data-id="' + m.id + '">✎ Editar módulo</button><button class="btn sm ghost" data-act="new-lesson" data-mod="' + m.id + '">+ Nova aula</button>' : "") +
      '</div></div></div><div class="eps">' +
      m.lessons.map(function (l, i) {
        return '<div class="ep"' + (m.locked || m.mlock || l.mlock ? "" : ' data-go="#/aula/' + l.id + '"') + '><div class="n">' + (i + 1) + '</div><div class="t" style="background-image:url(\'' + esc(thumb(l, m)) + '\')"><div class="pbar"><i style="width:' + (l.done ? 100 : 0) + '%"></i></div></div>' +
          "<div><h3>" + esc(shortTitle(l.title)) + "</h3><p>" + esc(firstLine(l.body)) + "</p></div>" +
          '<div class="r">' + (S.admin && (l.mentor_lock || m.mentor_lock) ? '<span class="pill" title="Fechada para os alunos" style="margin-right:6px">🔒</span>' : "") + ((m.mlock || l.mlock) && !S.admin ? '<span class="pill">🔒 Bloqueado pelo mentor</span>' : m.locked && !S.edit ? '<span class="pill">🔒 Bloqueado</span>' : S.edit ? edMini("lesson", l.id) : l.done ? '<span class="pill g">Concluída</span>' : !l.has_video ? '<span class="pill">Vídeo em breve</span>' : esc(l.duration || "")) + "</div></div>";
      }).join("") + "</div></div>" + footer();
    mount(html, "mods");
  }
  function firstLine(body) {
    var b = String(body || "").split("\n").filter(function (x) { return x.trim() && !/^#/.test(x.trim()); })[0] || "";
    return b.replace(/[*>#-]/g, "").trim();
  }

  /* ---------------- aula ---------------- */
  function pageLesson(id) {
    var x = findLesson(id);
    if (!x) return go("#/");
    var l = x.l, m = x.m, all = allLessons(), idx = all.findIndex(function (y) { return y.l.id === id; });
    var prev = all[idx - 1], next = all[idx + 1];
    var player = l.youtube_id
      ? playerHtml(m)
      : m.product_id ? '<div class="nov"><div style="font-size:46px">📄</div><b>Material para descarregar</b><span>Usa o botão aqui em baixo para abrir o PDF.</span></div>' : '<div class="nov">' + LOGO.replace('width="26" height="26"', 'width="54" height="54"') + "<b>O vídeo desta aula chega em breve</b><span>Enquanto isso, lê o resumo e faz a tarefa da aula aqui em baixo.</span></div>";
    var list = m.lessons.map(function (y, i) {
      return (y.mlock ? '<span class="it" style="opacity:.55;cursor:default">' : '<a class="it ' + (y.id === id ? "on" : "") + '" href="#/aula/' + y.id + '">') + '<span class="dot ' + (y.done ? "ok" : "") + '">' + (y.done ? I.check : i + 1) + "</span><span>" + esc(shortTitle(y.title)) + "</span>" + (y.mlock ? "<em>🔒</em></span>" : (y.has_video || m.product_id ? "" : "<em>em breve</em>") + "</a>");
    }).join("");
    var html = '<div class="lesson"><div class="main-col">' + '<div class="player">' + player + "</div>" +
      '<div class="lbar"><div><div class="crumb">' + esc(m.title) + "</div><h1>" + esc(shortTitle(l.title)) + "</h1></div>" +
      '<div class="acts"><button class="chk ' + (l.done ? "on" : "") + '" data-act="done" data-id="' + l.id + '">' + (l.done ? "✓ Concluída" : "○ Marcar como concluída") + "</button>" +
      (prev ? '<a class="btn sm ghost" href="#/aula/' + prev.l.id + '">‹ Anterior</a>' : "") +
      (next ? '<a class="btn sm green" href="#/aula/' + next.l.id + '">Próxima ›</a>' : "") +
      (S.edit ? '<button class="btn sm" style="background:var(--gold);color:#1b1306" data-act="edit-lesson" data-id="' + l.id + '">✎ Editar aula</button>' : "") + "</div></div>" +
      (l.body ? '<div class="prose">' + md(l.body) + "</div>" : "") +
      '<div class="prose" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:space-between"><div><b style="color:var(--txt)">Tens dúvidas sobre esta aula?</b><div style="color:var(--mut);font-size:13.5px">Pergunta na comunidade: eu e os outros alunos respondemos.</div></div><a class="btn sm green" href="#/comunidade">' + I.chat + " Ir à comunidade</a></div>" +
      '</div><aside class="side"><div class="sh"><small>' + esc(modTag(m)) + " · " + m.lessons.length + " aulas</small><b>" + esc(m.title) + '</b><div class="prog"><i style="width:' + modProg(m) + '%"></i></div></div>' +
      '<div class="mod-sel"><select id="modsel">' + S.data.modules.map(function (mm) { return '<option value="' + mm.id + '"' + (mm.id === m.id ? " selected" : "") + ">" + esc(mm.title) + "</option>"; }).join("") + "</select></div>" +
      '<div class="list">' + list + "</div></aside></div>";
    mount(html, "mods");
    if (l.youtube_id) initPlayer(l, next);
    var sel = document.getElementById("modsel");
    sel.onchange = function () { var mm = S.data.modules.filter(function (z) { return z.id === Number(sel.value); })[0]; if (mm && mm.lessons[0]) go("#/aula/" + mm.lessons[0].id); else go("#/modulo/" + sel.value); };
  }

  /* ---------------- leitor de vídeo próprio (sem marcas externas) ---------------- */
  var VP_ICON = {
    play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M7 4v16l13-8z"/></svg>',
    pause: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
    vol: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4z" fill="#fff"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    mute: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4z" fill="#fff"/><path d="m23 9-6 6M17 9l6 6"/></svg>',
    fs: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><text x="12" y="15.5" font-size="7" fill="#fff" stroke="none" text-anchor="middle" font-family="sans-serif">10</text></svg>',
  };
  function playerHtml(m) {
    return '<div class="vp" id="vp"><div class="vp-frame"><div id="vpx"></div></div><div class="vp-shield" id="vpShield"></div>' +
      '<div class="vp-cover on" id="vpCover" style="background-image:url(\'' + esc(m.banner_url || m.cover_url || "/membros/img/hero.jpg") + '\')"><button class="vp-big" id="vpBig" aria-label="Ver aula">' + VP_ICON.play.replace(/22/g, "34") + '</button><div class="vp-msg" id="vpMsg"></div></div>' +
      '<div class="vp-load" id="vpLoad"><div class="spin"></div></div>' +
      '<div class="vp-ctrl" id="vpCtrl"><div class="vp-seek" id="vpSeek"><div class="vp-buf" id="vpBuf"></div><div class="vp-cur" id="vpCur"></div><div class="vp-knob" id="vpKnob"></div></div>' +
      '<div class="vp-row"><button id="vpPlay" aria-label="Reproduzir">' + VP_ICON.play + '</button><button id="vpBack" aria-label="Recuar 10 segundos">' + VP_ICON.back + '</button><button id="vpMute" aria-label="Som">' + VP_ICON.vol + '</button>' +
      '<span class="vp-time" id="vpTime">0:00 / 0:00</span><span style="flex:1"></span><button class="vp-rate" id="vpRate">1x</button><button id="vpFs" aria-label="Ecrã inteiro">' + VP_ICON.fs + "</button></div></div></div>";
  }
  var ytReady = null;
  function loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (ytReady) return ytReady;
    ytReady = new Promise(function (res) {
      window.onYouTubeIframeAPIReady = res;
      var s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s);
    });
    return ytReady;
  }
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); }
  function stopPlayer() {
    if (!S.vp) return;
    clearInterval(S.vp.iv); clearTimeout(S.vp.hide);
    try { S.vp.p.destroy(); } catch (e) {}
    document.removeEventListener("keydown", S.vp.key);
    S.vp = null;
  }
  function initPlayer(l, next) {
    var $ = function (id) { return document.getElementById(id); };
    var wrap = $("vp"), cover = $("vpCover"), shield = $("vpShield"), ctrl = $("vpCtrl"), load = $("vpLoad");
    var st = { p: null, started: false, playing: false, rate: 1, marked: l.done, iv: 0, hide: 0, key: null };
    S.vp = st;
    var rates = [1, 1.25, 1.5, 1.75, 2];
    function showCtrl() { wrap.classList.add("ui"); clearTimeout(st.hide); if (st.playing) st.hide = setTimeout(function () { wrap.classList.remove("ui"); }, 2600); }
    function setPlayIcon() { $("vpPlay").innerHTML = st.playing ? VP_ICON.pause : VP_ICON.play; }
    function toggle() { if (!st.p || !st.p.getPlayerState) return; if (st.playing) st.p.pauseVideo(); else st.p.playVideo(); }
    function start() {
      if (!st.p || !st.p.playVideo) { $("vpMsg").textContent = "A carregar…"; return; }
      load.classList.add("on");
      st.p.playVideo();
      setTimeout(function () {
        if (!st.playing && S.vp === st) {
          // Alguns telemóveis só deixam começar com um toque direto no vídeo
          load.classList.remove("on"); cover.classList.remove("on"); shield.classList.add("pass");
          $("vpMsg").textContent = "";
          toast("Toca no vídeo para começar");
        }
      }, 2200);
    }
    loadYT().then(function () {
      if (S.vp !== st) return;
      st.p = new YT.Player("vpx", {
        host: "https://www.youtube-nocookie.com",
        videoId: l.youtube_id,
        playerVars: { controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, cc_load_policy: 0, autoplay: 0, origin: location.origin },
        events: {
          onReady: function () { $("vpTime").textContent = "0:00 / " + fmt(st.p.getDuration()); },
          onStateChange: function (e) {
            var S_ = YT.PlayerState;
            if (e.data === S_.PLAYING) {
              st.playing = true; st.started = true; cover.classList.remove("on", "paused"); load.classList.remove("on"); shield.classList.remove("pass"); wrap.classList.add("started"); showCtrl();
            } else if (e.data === S_.BUFFERING) { load.classList.add("on"); }
            else if (e.data === S_.PAUSED) { st.playing = false; load.classList.remove("on"); if (st.started) { cover.classList.add("on", "paused"); $("vpMsg").textContent = "Pausado"; } wrap.classList.add("ui"); }
            else if (e.data === S_.ENDED) {
              st.playing = false; load.classList.remove("on"); cover.classList.add("on", "paused");
              $("vpMsg").innerHTML = next ? '<a class="btn green sm" href="#/aula/' + next.l.id + '">Próxima aula ›</a>' : "Terminaste o curso 🎉";
              markDone();
            }
            setPlayIcon();
          },
        },
      });
    });
    function markDone() {
      if (st.marked) return; st.marked = true;
      api("progress", { lesson_id: l.id, done: true }).then(function () { l.done = true; var b = document.querySelector('[data-act="done"]'); if (b) { b.classList.add("on"); b.textContent = "✓ Concluída"; } });
    }
    st.iv = setInterval(function () {
      if (!st.p || !st.p.getCurrentTime) return;
      var t = st.p.getCurrentTime() || 0, d = st.p.getDuration() || 0, f = st.p.getVideoLoadedFraction ? st.p.getVideoLoadedFraction() : 0;
      if (d) { $("vpCur").style.width = (t / d * 100) + "%"; $("vpKnob").style.left = (t / d * 100) + "%"; $("vpBuf").style.width = (f * 100) + "%"; $("vpTime").textContent = fmt(t) + " / " + fmt(d); if (t / d > 0.9) markDone(); }
    }, 250);
    $("vpBig").onclick = function (e) { e.stopPropagation(); if (!st.started) start(); else { cover.classList.remove("on"); st.p.playVideo(); } };
    cover.onclick = function (e) { if (e.target.closest("a")) return; if (!st.started) start(); else st.p.playVideo(); };
    shield.onclick = function () { if (!st.started) return start(); toggle(); showCtrl(); };
    shield.ondblclick = function () { fsToggle(); };
    wrap.onmousemove = showCtrl;
    $("vpPlay").onclick = function () { if (!st.started) return start(); toggle(); };
    $("vpBack").onclick = function () { if (st.p) st.p.seekTo(Math.max(0, st.p.getCurrentTime() - 10), true); };
    $("vpMute").onclick = function () { if (!st.p) return; if (st.p.isMuted()) { st.p.unMute(); this.innerHTML = VP_ICON.vol; } else { st.p.mute(); this.innerHTML = VP_ICON.mute; } };
    $("vpRate").onclick = function () { if (!st.p) return; st.rate = rates[(rates.indexOf(st.rate) + 1) % rates.length]; st.p.setPlaybackRate(st.rate); this.textContent = st.rate + "x"; };
    function fsToggle() {
      var d = document;
      if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      if (wrap.requestFullscreen) wrap.requestFullscreen().catch(function () { wrap.classList.toggle("pseudo-fs"); });
      else if (wrap.webkitRequestFullscreen) wrap.webkitRequestFullscreen();
      else wrap.classList.toggle("pseudo-fs");
    }
    $("vpFs").onclick = fsToggle;
    var seek = $("vpSeek");
    function seekAt(x) { var r = seek.getBoundingClientRect(), f = Math.min(1, Math.max(0, (x - r.left) / r.width)); if (st.p && st.p.getDuration) st.p.seekTo(f * st.p.getDuration(), true); }
    seek.addEventListener("pointerdown", function (e) { seekAt(e.clientX); seek.setPointerCapture(e.pointerId); seek.onpointermove = function (ev) { seekAt(ev.clientX); }; });
    seek.addEventListener("pointerup", function () { seek.onpointermove = null; });
    st.key = function (e) { if (/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ""))) return; if (e.code === "Space") { e.preventDefault(); if (!st.started) start(); else toggle(); } if (e.code === "ArrowLeft" && st.p) st.p.seekTo(st.p.getCurrentTime() - 5, true); if (e.code === "ArrowRight" && st.p) st.p.seekTo(st.p.getCurrentTime() + 5, true); if (e.key === "f") fsToggle(); };
    document.addEventListener("keydown", st.key);
    wrap.oncontextmenu = function (e) { e.preventDefault(); };
  }

  /* ---------------- comunidade ---------------- */
  var COLORS = ["#53bdeb", "#fc9775", "#a5b337", "#ff72a1", "#e4a04f", "#7f66ff", "#25d366", "#ffd279", "#06cf9c", "#f15c6d", "#df8fff", "#68d5ef"];
  function colorFor(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return COLORS[h % COLORS.length]; }
  function pageCommunity() {
    if (!S.data.community) return pagePaywall();
    mount('<div id="wa-root"></div>', "com");
    if (!window.CDChat) { document.getElementById("wa-root").innerHTML = '<div class="empty">A comunidade não carregou. Atualiza a página.</div>'; return; }
    window.CDChat.mount(document.getElementById("wa-root"), {
      api: api, esc: esc, toast: toast, ask: ask, LOGO: LOGO, colorFor: colorFor, avatarHtml: avatarHtml,
      onLost: function () { S.data.community = false; route(); },
    });
  }
  function stopChat() { if (window.CDChat) window.CDChat.stop(); }
  function pagePaywall() {
    var price = S.data.course.community_price ? kz(S.data.course.community_price) : "";
    mount('<div class="pay"><div><span class="mono g" style="font-size:12px;letter-spacing:.2em">' + I.lock + " ACESSO À PARTE</span>" +
      "<h1>Entra na Comunidade Código Drop</h1><p style=\"color:#c9d6cf;font-size:16px\">O curso dá-te o método. A comunidade dá-te as pessoas: tiras dúvidas, vês o que os outros estão a fazer e não desistes a meio.</p>" +
      "<ul><li><i>" + I.check + "</i>Chat da comunidade aberto 24h, aqui dentro da área de membros</li><li><i>" + I.check + "</i>Aulas ao vivo comigo todos os sábados a partir das 22:30</li><li><i>" + I.check + "</i>Respostas às tuas dúvidas e revisão das tuas propostas</li><li><i>" + I.check + "</i>Pagamento único" + (price ? " de " + price : "") + ", sem mensalidades</li></ul>" +
      (price ? '<div class="price">' + price + " <small>· pagamento único</small></div>" : "") +
      '<div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn green" href="' + esc(checkoutUrl()) + '" target="_blank" rel="noopener">Quero entrar na comunidade</a><button class="btn ghost" data-act="recheck">Já paguei</button></div>' +
      '<p style="color:var(--mut);font-size:13px;margin-top:12px">Depois de pagares, o acesso abre aqui assim que o pagamento for confirmado. Usa o mesmo e-mail da tua conta (' + esc(S.me ? S.me.email : "") + ").</p></div>" +
      '<div class="mock"><div class="head"><div class="avatar" style="border-radius:50%;background:#062b1d">' + LOGO.replace('width="26" height="26"', 'width="20" height="20"') + '</div><div><b style="font-size:14px">Comunidade Código Drop</b><div style="font-size:12px;color:#8696a0">alunos online</div></div></div>' +
      '<div class="msgs"><div class="b"><b style="color:#fc9775;font-size:12px">Aluno</b><br>Como encontro empresas em Portugal sem site?</div><div class="b"><b style="color:#48F1AC;font-size:12px">Adelmo Jorge · MENTOR</b><br>Boa pergunta! Vê o Módulo 04 e no sábado mostro ao vivo 👇</div><div class="b o">Alguém me ajuda a rever a minha proposta?</div><div class="b"><b style="color:#53bdeb;font-size:12px">Aluna</b><br>Manda aqui, vemos juntos</div></div></div></div>' + footer(), "com");
  }

  /* ---------------- conta ---------------- */
  function looksPanel() {
    var p = themePref();
    return '<div class="panel"><h2>Foto de perfil</h2><div class="avrow">' + avatarHtml(myAvatar(), S.me ? S.me.name : "Mentor", "av xl") +
      '<div><p style="color:var(--mut);font-size:13.5px;margin-bottom:10px">Aparece no menu e nas tuas mensagens da comunidade.</p><button class="btn sm green" data-act="avatar-pick">' + (myAvatar() ? "Mudar foto" : "Escolher foto") + "</button>" +
      (myAvatar() ? ' <button class="btn sm ghost" data-act="avatar-del">Remover</button>' : "") + "</div></div></div>" +
      '<div class="panel"><h2>Aparência</h2><div class="seg">' + [["dark", "🌙 Escuro"], ["light", "☀️ Claro"], ["auto", "⚙️ Igual ao telemóvel"]].map(function (o) {
        return '<button data-act="theme-set" data-v="' + o[0] + '" class="' + (p === o[0] ? "on" : "") + '">' + o[1] + "</button>"; }).join("") + "</div></div>";
  }
  function pageAccount() {
    if (!S.me && S.realAdmin) { mount('<div class="page" style="max-width:720px"><h1 style="font-size:30px;margin-bottom:18px">Foto e aparência</h1>' + looksPanel() + "</div>" + footer(), "admin"); return; }
    if (!S.me) return go("#/");
    var t = totals();
    mount('<div class="page" style="max-width:720px"><h1 style="font-size:30px;margin-bottom:18px">A minha conta</h1>' + looksPanel() +
      '<div class="panel"><h2>O teu progresso</h2><div style="font-size:34px;font-weight:800" class="g">' + t.p + '%</div><div style="color:var(--mut)">' + t.d + " de " + t.n + ' aulas concluídas</div><div style="height:6px;border-radius:3px;background:var(--line);margin-top:10px"><i style="display:block;height:100%;width:' + t.p + '%;background:var(--g);border-radius:3px"></i></div></div>' +
      '<div class="panel"><h2>Perfil</h2><div id="err"></div><form id="f"><div class="field"><label>Nome</label><input name="name" value="' + esc(S.me.name) + '"></div><div class="field"><label>E-mail</label><input value="' + esc(S.me.email) + '" disabled></div>' +
      '<div class="grid2"><div class="field"><label>Palavra-passe atual</label><input name="password" type="password" autocomplete="current-password"></div><div class="field"><label>Nova palavra-passe</label><input name="new_password" type="password" autocomplete="new-password" minlength="8"></div></div>' +
      '<button class="btn green" type="submit">Guardar</button></form></div>' +
      '<div class="panel"><h2>Comunidade</h2>' + (S.data.community ? '<span class="pill g">Acesso ativo</span>' : '<span class="pill">Sem acesso</span> <a class="btn sm green" style="margin-left:8px" href="#/comunidade">Ver comunidade</a>') + "</div></div>" + footer(), "me");
    var f = document.getElementById("f");
    f.onsubmit = function (e) {
      e.preventDefault();
      var b = {}; new FormData(f).forEach(function (v, k) { b[k] = String(v); });
      if (!b.new_password) { delete b.new_password; delete b.password; }
      api("profile", b).then(function (j) { S.me = j.member; toast("Guardado"); pageAccount(); }).catch(function (er) { document.getElementById("err").innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
    };
  }

  /* ---------------- gestão (admin) ---------------- */
  var G = { tab: "alunos", data: null };
  function pageAdmin() {
    if (!S.admin) return go("#/");
    mount('<div class="page"><h1 style="font-size:30px;margin-bottom:6px">Gestão da área de membros</h1><p style="color:var(--mut);margin-bottom:18px">Os alunos que pagam o Código Drop na MidasPay já têm acesso: criam a conta com o e-mail e o n.º do pedido.</p>' +
      '<div class="tabs">' + [["alunos", "Alunos"], ["equipa", "Equipa"], ["acessos", "Acessos manuais"], ["conteudo", "Conteúdo"], ["definicoes", "Definições"]].map(function (t) { return '<button data-act="gtab" data-tab="' + t[0] + '" class="' + (G.tab === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + "</div>" +
      '<div id="gbody"><div class="spin"></div></div></div>' + footer(), "admin");
    api("members").then(function (j) { G.data = j; renderAdminTab(); }).catch(function (er) { document.getElementById("gbody").innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
  }
  function renderAdminTab() {
    var j = G.data, el = document.getElementById("gbody"); if (!el || !j) return;
    var site = location.origin;
    if (G.tab === "alunos") {
      var have = {}; j.members.forEach(function (m) { have[m.email] = 1; });
      var pending = j.buyers.filter(function (b) { return !have[b.email]; });
      el.innerHTML = '<div class="panel"><h2>Alunos com conta (' + j.members.length + ")</h2>" + (j.members.length ? '<div style="overflow:auto"><table class="tbl"><tr><th>Aluno</th><th>Progresso</th><th>Comunidade</th><th>Último acesso</th><th></th></tr>' +
        j.members.map(function (m) {
          return "<tr><td><b>" + esc(m.name) + "</b>" + (m.role ? ' <span class="pill g">' + ({ admin: "Administrador", suporte: "Suporte", grupo: "Admin do grupo" }[m.role] || "") + "</span>" : "") + (m.chat_banned ? ' <span class="pill">Removido do grupo</span>' : "") + "<br><span style=\"color:var(--mut)\">" + esc(m.email) + "</span></td><td>" + m.done + "/" + j.lessons_total + "</td><td>" + (m.community ? '<span class="pill g">Sim</span>' : '<span class="pill">Não</span>') + "</td><td>" + (m.last_login ? new Date(m.last_login).toLocaleString("pt-PT") : "—") + "</td><td>" +
            '<button class="btn sm ghost" data-act="block" data-id="' + m.id + '" data-v="' + (m.blocked ? 0 : 1) + '">' + (m.blocked ? "Desbloquear" : "Bloquear") + "</button> " +
            '<button class="btn sm ghost" data-act="pwlink" data-email="' + esc(m.email) + '">Nova palavra-passe</button> <button class="btn sm ghost" data-act="member-del" data-id="' + m.id + '" data-name="' + esc(m.name) + '" style="color:#ff9d9d">Apagar</button></td></tr>';
        }).join("") + "</table></div>" : '<p style="color:var(--mut)">Ainda nenhum aluno criou conta.</p>') + "</div>" +
        '<div class="panel"><h2>Compraram mas ainda não criaram conta (' + pending.length + ")</h2>" + (pending.length ? '<table class="tbl"><tr><th>Cliente</th><th>Pedido</th><th></th></tr>' + pending.map(function (b) {
          var link = site + "/criar-conta?email=" + encodeURIComponent(b.email) + "&pedido=" + encodeURIComponent(b.order_id);
          return "<tr><td><b>" + esc(b.name) + "</b><br><span style=\"color:var(--mut)\">" + esc(b.email) + "</span></td><td class=\"mono\">" + esc(b.order_id) + '</td><td><button class="btn sm green" data-act="copy" data-text="' + esc(link) + '">Copiar link de acesso</button></td></tr>';
        }).join("") + "</table>" : '<p style="color:var(--mut)">Todos os compradores já têm conta.</p>') + "</div>";
    } else if (G.tab === "acessos") {
      el.innerHTML = '<div class="panel"><h2>Dar acesso sem compra na MidasPay</h2><p style="color:var(--mut);margin-bottom:14px">Para alunos antigos (por exemplo, da Kursinha) ou ofertas. Geras um código e envias à pessoa com o link.</p><div id="err"></div><form id="gf" class="grid2"><div class="field"><label>E-mail do aluno</label><input name="email" type="email" required></div><div class="field"><label>Acesso a</label><select name="what"><option value="curso">Curso Código Drop</option><option value="comunidade">Comunidade</option></select></div><div class="field" style="grid-column:1/-1"><label>Nota (opcional)</label><input name="note" placeholder="Ex.: aluno da Kursinha"></div><div><button class="btn green" type="submit">Gerar código</button></div></form><div id="gout"></div></div>' +
        '<div class="panel"><h2>Códigos criados</h2>' + (j.grants.length ? '<table class="tbl"><tr><th>E-mail</th><th>Acesso</th><th>Código</th><th></th></tr>' + j.grants.map(function (g) {
          return "<tr><td>" + esc(g.email) + (g.note ? '<br><span style="color:var(--mut)">' + esc(g.note) + "</span>" : "") + "</td><td>" + (g.product_id === j.community_product_id ? "Comunidade" : "Curso") + '</td><td class="mono">' + esc(g.code) + '</td><td><button class="btn sm ghost" data-act="grant-del" data-id="' + g.id + '">Remover</button></td></tr>';
        }).join("") + "</table>" : '<p style="color:var(--mut)">Nenhum.</p>') + "</div>";
      document.getElementById("gf").onsubmit = function (e) {
        e.preventDefault();
        var f = e.target, b = { email: f.email.value, what: f.what.value, note: f.note.value };
        api("grant", b).then(function (r) {
          var link = site + "/criar-conta?email=" + encodeURIComponent(r.email) + "&pedido=" + encodeURIComponent(r.code);
          var msg = "Olá! Aqui está o teu acesso à área de membros do Código Drop: " + link + " (o teu código é " + r.code + ")";
          document.getElementById("gout").innerHTML = '<div class="note" style="margin-top:12px">Código <b class="mono">' + esc(r.code) + "</b> criado para " + esc(r.email) + '.<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm green" data-act="copy" data-text="' + esc(link) + '">Copiar link</button><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">Enviar pelo WhatsApp</a></div></div>';
          if (b.what === "curso") { /* nada */ }
          api("members").then(function (jj) { G.data = jj; });
        }).catch(function (er) { document.getElementById("err").innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
      };
    } else if (G.tab === "equipa") {
      el.innerHTML = '<div class="spin"></div>';
      api("team").then(function (t) {
        var R = t.roles, owner = !S.me;
        var opts = function (cur) { return Object.keys(R).filter(function (k) { return owner || k !== "admin" || cur === "admin"; }).map(function (k) { return '<option value="' + k + '"' + (k === cur ? " selected" : "") + ">" + R[k] + "</option>"; }).join(""); };
        el.innerHTML = '<div class="panel"><h2>Adicionar pessoa à equipa</h2>' +
          '<div class="roles"><div><b>🛟 Suporte</b><span>Cuida da comunidade: modera o grupo, apaga e fixa mensagens, remove e promove participantes. Vê o curso completo para ajudar os alunos.</span></div>' +
          '<div><b>👑 Admin do grupo</b><span>Como no WhatsApp: modera o grupo e pode tornar outros alunos admins do grupo. Também podes promover diretamente no chat (toca no nome do grupo → participante).</span></div>' +
          (owner ? '<div><b>⭐ Administrador</b><span>Tudo o que tu fazes na área de membros: editar módulos e aulas, Gestão, equipa e comunidade. Só tu podes criar administradores.</span></div>' : "") + "</div>" +
          '<div id="terr"></div><form id="tf" class="grid2"><div class="field"><label>Nome</label><input name="name" placeholder="Ex.: Maria Santos" autocomplete="off"></div><div class="field"><label>E-mail</label><input name="email" type="email" required placeholder="email@exemplo.com"></div>' +
          '<div class="field"><label>Função</label><select name="role">' + opts("suporte") + '</select></div><div class="field"><label>&nbsp;</label><label class="chk"><input type="checkbox" name="send" checked> Enviar convite por e-mail</label></div>' +
          '<div style="grid-column:1/-1"><button class="btn green" type="submit">Adicionar à equipa</button></div></form><div id="tout"></div></div>' +
          '<div class="panel"><h2>A tua equipa (' + (t.team.length + 1) + ")</h2><table class=\"tbl\"><tr><th>Pessoa</th><th>Função</th><th>Estado</th><th></th></tr>" +
          '<tr><td><b>Adelmo Jorge</b><br><span style="color:var(--mut)">Dono</span></td><td><span class="pill g">Dono</span></td><td>—</td><td></td></tr>' +
          t.team.map(function (m) {
            var lockd = m.via_mentor || (m.role === "admin" && !owner) || (S.me && S.me.id === m.id);
            return "<tr><td><b>" + esc(m.name) + '</b><br><span style="color:var(--mut)">' + esc(m.email) + "</span></td><td>" +
              (lockd ? '<span class="pill">' + esc(R[m.role] || m.role) + (m.via_mentor ? " (Definições)" : "") + "</span>" : '<select class="sel-role" data-id="' + m.id + '">' + opts(m.role) + "</select>") + "</td><td>" +
              (m.active ? '<span class="pill g">Ativo</span>' + (m.last_login ? '<br><small style="color:var(--mut)">' + new Date(m.last_login).toLocaleDateString("pt-PT") + "</small>" : "") : '<span class="pill">Convite pendente</span>') + "</td><td>" +
              (lockd ? "" : (!m.active ? '<button class="btn sm ghost" data-act="team-resend" data-email="' + esc(m.email) + '" data-role="' + m.role + '">Reenviar convite</button> ' : "") + '<button class="btn sm ghost" data-act="team-out" data-id="' + m.id + '" data-name="' + esc(m.name) + '" style="color:#ff9d9d">Tirar da equipa</button>') + "</td></tr>";
          }).join("") + "</table></div>";
        document.getElementById("tf").onsubmit = function (e) {
          e.preventDefault();
          var f = e.target, btn = f.querySelector("button[type=submit]"); btn.disabled = true;
          api("team_add", { name: f.name.value, email: f.email.value, role: f.role.value, send: f.send.checked }).then(function (r) { G.teamOut = r; renderAdminTab(); }).catch(function (er) { btn.disabled = false; document.getElementById("terr").innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
        };
        if (G.teamOut) {
          var r = G.teamOut; G.teamOut = null;
          var msg = "Olá! Adicionei-te à equipa do Código Drop. " + (r.active ? "Entra aqui: " : "Cria a tua conta aqui: ") + r.link + (r.code ? " (código " + r.code + ")" : "");
          document.getElementById("tout").innerHTML = '<div class="note" style="margin-top:12px">✅ Adicionado. ' + (r.email_sent ? "Enviámos o convite por e-mail." : "O e-mail não foi enviado: manda o link tu.") + (r.code ? " Código: <b class=\"mono\">" + esc(r.code) + "</b>" : "") +
            '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm green" data-act="copy" data-text="' + esc(r.link) + '">Copiar link</button><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">Enviar pelo WhatsApp</a></div></div>';
        }
        el.querySelectorAll(".sel-role").forEach(function (sl) { sl.onchange = function () { api("team_role", { id: Number(sl.dataset.id), role: sl.value }).then(function () { toast("Função atualizada"); }).catch(function (er) { toast(er.message, true); renderAdminTab(); }); }; });
      }).catch(function (er) { el.innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
    } else if (G.tab === "conteudo") {
      el.innerHTML = '<div class="panel"><h2>Conteúdo do curso</h2><p style="color:var(--mut);margin-bottom:14px">Liga o <b>modo editor</b> (botão ✎ Editar no topo) e navega pelo curso: em cada aula tens "Editar aula" para colar o link do YouTube. Os vídeos têm de estar como <b>Não listado</b> no YouTube (não "Privado"), senão não tocam aqui.</p>' +
        '<button class="btn green" data-act="edit-on">Ligar o modo editor e ir para o curso</button></div>' +
        '<div class="panel"><h2>Aulas sem vídeo</h2>' + (function () {
          var miss = allLessons().filter(function (x) { return !x.l.youtube_id; });
          return miss.length ? '<table class="tbl">' + miss.map(function (x) { return "<tr><td>" + esc(x.m.title) + "</td><td>" + esc(shortTitle(x.l.title)) + '</td><td><button class="btn sm ghost" data-act="edit-lesson" data-id="' + x.l.id + '">Pôr vídeo</button></td></tr>'; }).join("") + "</table>" : '<p class="g">Todas as aulas têm vídeo.</p>';
        })() + "</div>";
    } else {
      var c = S.data.course;
      var opts = function (sel) { return j.products.map(function (p) { return '<option value="' + p.id + '"' + (p.id === sel ? " selected" : "") + ">" + esc(p.name) + " (" + kz(p.price) + ")</option>"; }).join(""); };
      el.innerHTML = '<div class="panel"><h2>Definições</h2><div id="err"></div><form id="sf"><div class="field"><label>Frase do topo</label><textarea name="tagline" rows="2">' + esc(c.tagline) + '</textarea></div>' +
        '<div class="field"><label>Imagem do topo (URL)</label><input name="hero_url" value="' + esc(c.hero_url) + '"></div>' +
        '<div class="grid2"><div class="field"><label>Produto que dá acesso ao curso</label><select name="product_id">' + opts(c.product_id) + '</select></div><div class="field"><label>Produto que dá acesso à comunidade</label><select name="community_product_id">' + opts(c.community_product_id) + "</select></div>" +
        '<div class="field"><label>Checkout da comunidade</label><input name="community_checkout" value="' + esc(c.community_checkout) + '"><div class="hint">Ex.: /c/comunidade-codigo-drop</div></div><div class="field"><label>Preço mostrado (Kz)</label><input name="community_price" type="number" value="' + esc(c.community_price) + '"></div>' +
        '<div class="field"><label>WhatsApp de suporte</label><input name="support_whatsapp" value="' + esc(c.support_whatsapp) + '" placeholder="2449XXXXXXXX"></div></div>' +
        '<div class="field"><label>E-mails dos mentores</label><input name="mentor_emails" value="' + esc(c.mentor_emails || "") + '" placeholder="email@exemplo.com"><div class="hint">Estas contas de aluno entram com poderes de mentor: editar, bloquear aulas e Gestão.</div></div>' +
        '<button class="btn green" type="submit">Guardar</button></form></div>';
      document.getElementById("sf").onsubmit = function (e) {
        e.preventDefault();
        var b = {}; new FormData(e.target).forEach(function (v, k) { b[k] = String(v); });
        api("course_save", b).then(function (r) { setData(r); toast("Guardado"); }).catch(function (er) { document.getElementById("err").innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
      };
    }
  }

  /* ---------------- editor: módulos e aulas ---------------- */
  function editModule(id) {
    var m = id ? S.data.modules.filter(function (x) { return x.id === id; })[0] : { title: "", subtitle: "", cover_url: "", banner_url: "" };
    modal('<div class="dlg"><button class="x" data-act="close">×</button><div class="bd"><h2>' + (id ? "Editar módulo" : "Novo módulo") + '</h2><div id="err"></div><form id="mf">' +
      '<div class="field"><label>Título</label><input name="title" value="' + esc(m.title) + '" required></div>' +
      '<div class="field"><label>Subtítulo</label><input name="subtitle" value="' + esc(m.subtitle) + '"></div>' +
      '<div class="field"><label>Capa vertical (2:3)</label><div style="display:flex;gap:8px"><input name="cover_url" value="' + esc(m.cover_url) + '" placeholder="URL ou envia uma imagem"><label class="btn sm ghost" style="cursor:pointer">Enviar<input type="file" accept="image/*" data-up="cover_url" hidden></label></div></div>' +
      '<div class="field"><label>Banner horizontal (16:9)</label><div style="display:flex;gap:8px"><input name="banner_url" value="' + esc(m.banner_url) + '" placeholder="URL ou envia uma imagem"><label class="btn sm ghost" style="cursor:pointer">Enviar<input type="file" accept="image/*" data-up="banner_url" hidden></label></div></div>' +
      '<label class="field" style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" name="mentor_lock" value="1"' + (m.mentor_lock ? " checked" : "") + ' style="width:auto;flex:0 0 auto"><span>🔒 Bloquear este módulo (os alunos veem, mas não abrem)</span></label>' +
      '<div style="display:flex;gap:8px;justify-content:space-between;margin-top:6px"><button class="btn green" type="submit">Guardar</button>' + (id ? '<button class="btn sm ghost" type="button" data-act="del-module" data-id="' + id + '" style="color:#ff9d9d">Apagar módulo</button>' : "") + "</div></form></div></div>");
    bindUploads();
    document.getElementById("mf").onsubmit = function (e) {
      e.preventDefault();
      var b = { id: id || 0 }; new FormData(e.target).forEach(function (v, k) { if (typeof v === "string") b[k] = v; });
      api("module_save", b).then(function (r) { setData(r); closeModal(); toast("Módulo guardado"); route(); }).catch(function (er) { document.getElementById("err").innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
    };
  }
  function editLesson(id, modId) {
    var x = id ? findLesson(id) : null;
    var l = x ? x.l : { title: "", body: "", youtube_id: "", duration: "" };
    modal('<div class="dlg"><button class="x" data-act="close">×</button><div class="bd"><h2>' + (id ? "Editar aula" : "Nova aula") + "</h2>" + (x ? '<p style="color:var(--mut);margin-bottom:12px">' + esc(x.m.title) + "</p>" : "") + '<div id="err"></div><form id="lf">' +
      '<div class="field"><label>Título</label><input name="title" value="' + esc(l.title) + '" required></div>' +
      '<div class="field"><label>Link do vídeo no YouTube</label><input name="youtube" value="' + (l.youtube_id ? "https://youtu.be/" + esc(l.youtube_id) : "") + '" placeholder="https://youtu.be/..."><div class="hint">No YouTube, põe o vídeo como "Não listado". Deixa vazio para mostrar "Vídeo em breve".</div></div>' +
      '<div class="field"><label>Duração (opcional)</label><input name="duration" value="' + esc(l.duration) + '" placeholder="Ex.: 12 min"></div>' +
      '<div class="field"><label>Texto da aula</label><textarea name="body" rows="9" placeholder="## Objetivo&#10;...">' + esc(l.body) + '</textarea><div class="hint">Usa ## para títulos, - para listas e **negrito**.</div></div>' +
      '<label class="field" style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" name="mentor_lock" value="1"' + (l.mentor_lock ? " checked" : "") + ' style="width:auto;flex:0 0 auto"><span>🔒 Bloquear esta aula (os alunos veem, mas não abrem)</span></label>' +
      '<div style="display:flex;gap:8px;justify-content:space-between"><button class="btn green" type="submit">Guardar</button>' + (id ? '<button class="btn sm ghost" type="button" data-act="del-lesson" data-id="' + id + '" style="color:#ff9d9d">Apagar aula</button>' : "") + "</div></form></div></div>");
    document.getElementById("lf").onsubmit = function (e) {
      e.preventDefault();
      var b = { id: id || 0, module_id: modId || (x && x.m.id) || 0 }; new FormData(e.target).forEach(function (v, k) { b[k] = String(v); });
      api("lesson_save", b).then(function (r) { setData(r); closeModal(); toast("Aula guardada"); route(); }).catch(function (er) { document.getElementById("err").innerHTML = '<div class="err">' + esc(er.message) + "</div>"; });
    };
  }
  function bindUploads() {
    document.querySelectorAll("input[data-up]").forEach(function (inp) {
      inp.onchange = function () {
        var f = inp.files[0]; if (!f) return;
        if (f.size > 3.5 * 1024 * 1024) return toast("Imagem demasiado grande (máx. 3,5 MB).", true);
        toast("A enviar…");
        api("upload", f, { raw: true, type: f.type }).then(function (r) { inp.closest("form")[inp.dataset.up].value = r.url; toast("Imagem enviada"); }).catch(function (er) { toast(er.message, true); });
      };
    });
  }

  /* ---------------- ações (delegação) ---------------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act],[data-go]");
    var menu = document.getElementById("menu");
    if (menu && !e.target.closest("#menu")) menu.classList.remove("open");
    if (!t) return;
    if (t.dataset.go && !e.target.closest("[data-act]")) { go(t.dataset.go); return; }
    var a = t.dataset.act, id = Number(t.dataset.id) || 0;
    if (a === "ov") { if (e.target === t) closeModal(); return; }
    e.preventDefault();
    if (a === "close") closeModal();
    else if (a === "menu") menu.classList.toggle("open");
    else if (a === "install") { if (menu) menu.classList.remove("open"); installApp(); }
    else if (a === "theme") { setTheme(isLight() ? "dark" : "light"); route(); }
    else if (a === "theme-set") { setTheme(t.dataset.v); route(); }
    else if (a === "avatar-pick") pickAvatar();
    else if (a === "avatar-del") api("avatar", {}).then(function (j) { if (S.me) S.me = j.member || S.me; else S.adminAvatar = ""; toast("Foto removida"); route(); }).catch(function (er) { toast(er.message, true); });
    else if (a === "logout") api("logout", {}).then(function () { S.me = null; S.admin = false; S.data = null; try { sessionStorage.removeItem("cd_promo"); } catch (er) {} go("#/entrar"); });
    else if (a === "preview-on") { S.preview = true; try { localStorage.setItem("cd_preview", "1"); sessionStorage.removeItem("cd_promo"); } catch (er) {} load().then(function () { go("#/"); maybePromo(true); }); }
    else if (a === "preview-off") { S.preview = false; try { localStorage.setItem("cd_preview", "0"); } catch (er) {} load().then(function () { go("#/"); }); }
    else if (a === "toggle-edit") { S.edit = !S.edit; try { localStorage.setItem("cd_edit", S.edit ? "1" : "0"); } catch (er) {} route(); }
    else if (a === "edit-on") { S.edit = true; try { localStorage.setItem("cd_edit", "1"); } catch (er) {} go("#/"); }
    else if (a === "new-module") editModule(0);
    else if (a === "edit-module") editModule(id);
    else if (a === "new-lesson") editLesson(0, Number(t.dataset.mod));
    else if (a === "edit-lesson") editLesson(id);
    else if (a === "course-settings") { G.tab = "definicoes"; go("#/gestao"); }
    else if (a === "del-module") { ask("Apagar este módulo e todas as aulas dele? Não dá para desfazer.", function () { api("module_del", { id: id }).then(function (r) { setData(r); closeModal(); go("#/"); }); }); }
    else if (a === "del-lesson") { ask("Apagar esta aula? Não dá para desfazer.", function () { api("lesson_del", { id: id }).then(function (r) { setData(r); closeModal(); go("#/"); }); }); }
    else if (a === "move") api("move", { kind: t.dataset.kind, id: id, dir: t.dataset.dir }).then(function (r) { setData(r); route(); });
    else if (a === "done") {
      var x = findLesson(id); if (!x) return;
      var v = !x.l.done;
      api("progress", { lesson_id: id, done: v }).then(function () {
        x.l.done = v;
        if (v) { var all = allLessons(), i = all.findIndex(function (y) { return y.l.id === id; }); toast("Aula concluída ✓"); if (all[i + 1]) { setTimeout(function () { go("#/aula/" + all[i + 1].l.id); }, 700); return; } }
        route();
      });
    }
    else if (a === "recheck") load().then(function () { if (S.data.community) { toast("Acesso à comunidade ativo 🎉"); } else toast("Ainda não vemos o pagamento confirmado. Tenta daqui a pouco.", true); route(); });
    else if (a === "team-out") { var nm = t.dataset.name; ask("Tirar " + nm + " da equipa? Continua com a conta de aluno, mas perde as permissões.", function () { api("team_role", { id: id, role: "" }).then(function () { toast(nm + " saiu da equipa"); renderAdminTab(); }).catch(function (er) { toast(er.message, true); }); }, "Sim, tirar"); }
    else if (a === "team-resend") { api("team_add", { email: t.dataset.email, role: t.dataset.role }).then(function (r) { G.teamOut = r; renderAdminTab(); }).catch(function (er) { toast(er.message, true); }); }
    else if (a === "gtab") { G.tab = t.dataset.tab; pageAdmin(); }
    else if (a === "copy") { var txt = t.dataset.text; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast("Copiado"); }, function () { prompt("Copia:", txt); }); }
    else if (a === "grant-del") api("grant_del", { id: id }).then(function () { return api("members"); }).then(function (j) { G.data = j; renderAdminTab(); });
    else if (a === "member-del") { ask("Apagar a conta de " + (t.dataset.name || "este aluno") + " para sempre? O progresso e os acessos manuais são apagados. Se tiver uma compra paga, pode voltar a criar conta.", function () { api("member_del", { id: id }).then(function () { toast("Aluno apagado"); return api("members"); }).then(function (j) { G.data = j; renderAdminTab(); }).catch(function (er) { toast(er.message, true); }); }); }
    else if (a === "pwlink") api("grant", { email: t.dataset.email, what: "curso", note: "Nova palavra-passe" }).then(function (r) {
      var link = location.origin + "/inicio?email=" + encodeURIComponent(r.email) + "&pedido=" + encodeURIComponent(r.code) + "#/recuperar";
      var msg = "Olá! Usa este link para escolheres uma nova palavra-passe na área de membros do Código Drop: " + link;
      modal('<div class="dlg"><button class="x" data-act="close">×</button><div class="bd"><h2>Link para nova palavra-passe</h2><p style="color:var(--mut);margin:8px 0 14px">Envia este link a ' + esc(r.email) + '. Ao abrir, o e-mail e o código já vêm preenchidos: só tem de escolher a palavra-passe nova.</p><div class="note mono" style="word-break:break-all">' + esc(link) + '</div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm green" data-act="copy" data-text="' + esc(link) + '">Copiar link</button><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">Enviar pelo WhatsApp</a></div></div></div>');
    }).catch(function (er) { toast(er.message, true); });
    else if (a === "block") api("member_block", { id: id, blocked: t.dataset.v === "1" }).then(function () { return api("members"); }).then(function (j) { G.data = j; renderAdminTab(); });
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

  /* ---------------- router ---------------- */
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function route() {
    closeModal();
    var h = location.hash.replace(/^#/, "") || "/";
    var open = { "/entrar": pageLogin, "/criar-conta": pageSignup, "/recuperar": pageReset, "/admin": pageAdminLogin };
    if (open[h]) { if ((S.me || S.realAdmin) && h !== "/admin") return go("#/"); return open[h](); }
    if (!S.me && !S.realAdmin) return go("#/entrar");
    if (!S.data) return mount('<div class="page"><h1>Sem acesso</h1></div>', "home");
    if (!S.data.access) {
      return mount('<div class="page" style="max-width:640px;text-align:center;padding-top:140px"><h1 style="font-size:30px">Ainda não tens acesso ao curso</h1><p style="color:var(--mut);margin:12px 0 22px">Não encontrámos uma compra paga do Código Drop com o e-mail ' + esc(S.me ? S.me.email : "") + ". Se já pagaste, o acesso abre assim que o pagamento for confirmado.</p>" +
        '<button class="btn green" data-act="recheck">Verificar outra vez</button> <button class="btn ghost" data-act="logout">Sair</button></div>', "home");
    }
    var m;
    if (h === "/produtos") return pageProducts();
    if (h === "/") return pageHome();
    if (h === "/modulos") return pageModules();
    if ((m = h.match(/^\/modulo\/(\d+)/))) return pageModule(Number(m[1]));
    if ((m = h.match(/^\/aula\/(\d+)/))) return pageLesson(Number(m[1]));
    if (h === "/comunidade") return pageCommunity();
    if (h === "/conta") return pageAccount();
    if (h === "/gestao") return pageAdmin();
    go("#/");
  }
  window.addEventListener("hashchange", route);

  // /criar-conta, /entrar… (link do e-mail) → rotas internas
  (function () {
    var p = location.pathname.replace(/\/+$/, "");
    var map = { "/criar-conta": "#/criar-conta", "/entrar": "#/entrar", "/recuperar": "#/recuperar", "/comunidade": "#/comunidade", "/admin": "#/admin" };
    if (map[p] && !location.hash) history.replaceState(null, "", "/inicio" + location.search + map[p]);
    else if (p !== "/inicio" && p !== "" && p.indexOf("/membros") !== 0 && !location.hash) history.replaceState(null, "", "/inicio" + location.search);
  })();

  var vpt = new URLSearchParams(location.search).get("vptest");
  if (vpt && /^[A-Za-z0-9_-]{11}$/.test(vpt)) {
    $app.innerHTML = '<div style="max-width:900px;margin:40px auto;padding:0 16px">' + playerHtml({ banner_url: "/membros/img/hero.jpg" }) + "</div>";
    initPlayer({ id: 0, youtube_id: vpt, done: true }, null);
    return;
  }
  load().then(function () { route(); maybePromo(false); }).catch(function () {
    $app.innerHTML = authShell('<h1>Sem ligação</h1><p class="sub">Não foi possível abrir a área de membros. Verifica a internet e tenta outra vez.</p><button class="btn green block" onclick="location.reload()">Tentar outra vez</button>');
  });
})();
