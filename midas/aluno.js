(() => {
  "use strict";
  const app = document.getElementById("app");
  const nav = document.getElementById("topnav");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toast = (m) => { const t = document.getElementById("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2200); };
  const CK = `<svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/></svg>`;
  const PLAY = `<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`;
  let ME = null, LIB = [], COURSE = null;

  async function api(a, body) {
    const r = await fetch("/api/aluno?a=" + a, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && a !== "login") { ME = null; renderAuth(); throw new Error(j.error || "Sessão terminada."); }
    if (!r.ok) throw new Error(j.error || "Sem ligação. Tenta novamente.");
    return j;
  }

  // Texto da aula: formatação simples e segura (## títulos, - listas, **negrito**, links)
  function md(src) {
    const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    const out = []; let list = false;
    for (const line of String(src || "").split(/\r?\n/)) {
      const l = line.trim();
      if (/^- /.test(l)) { if (!list) { out.push("<ul>"); list = true; } out.push(`<li>${inline(l.slice(2))}</li>`); continue; }
      if (list) { out.push("</ul>"); list = false; }
      if (/^### /.test(l)) out.push(`<h3>${inline(l.slice(4))}</h3>`);
      else if (/^## /.test(l)) out.push(`<h2>${inline(l.slice(3))}</h2>`);
      else if (/^# /.test(l)) out.push(`<h2>${inline(l.slice(2))}</h2>`);
      else if (l) out.push(`<p>${inline(l)}</p>`);
    }
    if (list) out.push("</ul>");
    return out.join("");
  }

  function paintNav() {
    nav.innerHTML = ME ? `<a class="l" href="#/">Os meus produtos</a><button class="btn sm" id="out">Sair</button>` : `<a class="l hide-m" href="/pay">Sou produtor</a>`;
    const o = document.getElementById("out");
    if (o) o.onclick = async () => { await api("logout", {}); ME = null; location.hash = ""; renderAuth(); };
  }

  // ---------- Entrar / primeiro acesso ----------
  function renderAuth() {
    paintNav();
    const qp = new URLSearchParams(location.search);
    const pre = { email: qp.get("e") || "", code: qp.get("o") || "" };
    let mode = pre.code ? "first" : "login";
    app.innerHTML = `<div class="auth">
      <div class="auth-art"><span class="kicker" style="align-self:flex-start;margin-bottom:16px">✦ Área do aluno</span><h1>Todas as tuas compras,<br><span class="foil">num só lugar.</span></h1><p>Cursos, e-books e mentorias que compraste com a MidasPay. Entra com o e-mail que usaste na compra.</p></div>
      <div class="auth-box"><div class="auth-card">
        <div class="seg" role="tablist"><button type="button" data-m="login" role="tab">Entrar</button><button type="button" data-m="first" role="tab">Primeiro acesso</button></div>
        <form id="af" novalidate></form>
      </div></div></div>`;
    const f = document.getElementById("af");
    const paint = () => {
      app.querySelectorAll(".seg button").forEach((b) => { b.classList.toggle("on", b.dataset.m === mode); b.setAttribute("aria-selected", b.dataset.m === mode); });
      const em = f.email ? f.email.value : pre.email;
      f.innerHTML = mode === "login" ? `
        <label class="field"><span>E-mail</span><input name="email" type="email" inputmode="email" autocomplete="email" required value="${esc(em)}"></label>
        <label class="field"><span>Palavra-passe</span><input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn gold lg" type="submit" style="width:100%;margin-top:18px">Entrar</button>
        <p class="err" role="alert"></p>
        <p class="hint">É a primeira vez ou esqueceste a palavra-passe? <button type="button" class="linkb" data-m="first">Cria uma nova</button> com o n.º do pedido.</p>`
      : `
        <label class="field"><span>E-mail da compra</span><input name="email" type="email" inputmode="email" autocomplete="email" required value="${esc(em)}"></label>
        <label class="field"><span>N.º do pedido</span><input name="code" required autocomplete="off" value="${esc(pre.code)}" placeholder="MD-XXXXXX" style="text-transform:uppercase"><small>Está no e-mail de confirmação do pagamento (ou no código de acesso que o produtor te enviou).</small></label>
        <label class="field"><span>O teu nome</span><input name="name" autocomplete="name" placeholder="Como queres ser tratado"></label>
        <label class="field"><span>Cria uma palavra-passe</span><input name="password" type="password" autocomplete="new-password" minlength="8" required><small>8 ou mais caracteres.</small></label>
        <button class="btn gold lg" type="submit" style="width:100%;margin-top:18px">Entrar na área de membros</button>
        <p class="err" role="alert"></p>
        <p class="hint">Já tens palavra-passe? <button type="button" class="linkb" data-m="login">Entrar</button></p>`;
      const first = f.querySelector(pre.code && mode === "first" ? '[name="name"]' : em ? '[name="password"]' : '[name="email"]');
      if (first) first.focus();
    };
    app.onclick = (e) => { const b = e.target.closest("[data-m]"); if (b) { mode = b.dataset.m; paint(); } };
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = f.querySelector(".err"); err.textContent = "";
      const btn = f.querySelector('[type="submit"]'); const txt = btn.textContent; btn.disabled = true; btn.textContent = "Um momento…";
      try {
        if (mode === "login") await api("login", { email: f.email.value, password: f.password.value });
        else await api("signup", { email: f.email.value, code: f.code.value, name: f.name.value, password: f.password.value });
        history.replaceState(null, "", "/aluno");
        await boot();
      } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = txt; }
    });
    paint();
  }

  // ---------- Biblioteca ----------
  function renderLibrary() {
    app.onclick = null;
    const first = (ME.name || "").split(" ")[0];
    app.innerHTML = `<div class="wrap"><div class="lib-h"><h1>Olá, ${esc(first)} 👋</h1><p>${LIB.length ? "Continua de onde paraste." : ""}</p></div>
      ${LIB.length ? `<div class="shelf">${LIB.map((p) => {
        const pct = p.lessons ? Math.round((p.done / p.lessons) * 100) : 0;
        const cover = p.hero_url || p.image_url;
        return `<button class="tile" data-open="${p.id}">
          <span class="cv" style="${cover ? `background-image:url('${esc(cover)}')` : ""}">${cover ? "" : esc(p.name.slice(0, 1))}<span class="play">${PLAY}</span></span>
          <span class="bd"><b>${esc(p.name)}</b><span class="by">${esc(p.producer || "")}</span>
            ${p.kind === "course" ? `<span class="meta"><span>${p.done}/${p.lessons} aulas</span><span>${pct}%</span></span><span class="prog"><i style="width:${pct}%"></i></span>` : `<span class="meta"><span>${p.kind === "link" ? "Abrir o acesso" : "Ver instruções"}</span></span>`}
          </span></button>`;
      }).join("")}</div>`
      : `<div class="note-card"><h1>Ainda não encontrámos compras</h1><p>Não há compras pagas com o e-mail <b>${esc(ME.email)}</b>. Se pagaste há pouco, espera pela confirmação (recebes um e-mail). Usaste outro e-mail? Sai e entra com esse.</p></div>`}</div>`;
  }

  function openProduct(id) {
    const p = LIB.find((x) => x.id === id);
    if (!p) return;
    if (p.kind === "course") { location.hash = `#/p/${id}`; return; }
    app.innerHTML = `<div class="wrap"><a class="back" href="#/" style="margin-top:22px">← Os meus produtos</a><div class="note-card" style="margin-top:10px">
      <h1>${esc(p.name)}</h1>${p.note ? `<p>${esc(p.note)}</p>` : ""}
      ${p.link ? `<a class="btn gold lg" href="${esc(p.link)}" target="_blank" rel="noopener" style="margin-top:12px">Aceder agora</a>` : ""}
      ${!p.note && !p.link ? `<p>O produtor ainda vai enviar-te o acesso.${p.whatsapp ? "" : ""}</p>` : ""}
      ${p.whatsapp ? `<p class="hint" style="margin-top:20px">Dúvidas? <a class="linkb" href="https://wa.me/244${esc(p.whatsapp)}" target="_blank" rel="noopener">Fala com ${esc(p.producer)} no WhatsApp</a></p>` : ""}
    </div></div>`;
  }

  // ---------- Leitor do curso ----------
  async function renderCourse(pid, lid) {
    app.onclick = null;
    if (!COURSE || COURSE.product.id !== pid) {
      app.innerHTML = `<div class="al-load"><span></span></div>`;
      try { COURSE = await api("course&product=" + pid); }
      catch (x) { app.innerHTML = `<div class="note-card"><h1>Sem acesso</h1><p>${esc(x.message)}</p><a class="btn gold" href="#/">Voltar</a></div>`; return; }
    }
    const c = COURSE.course;
    const flat = c.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, mod: m })));
    if (!flat.length) { app.innerHTML = `<div class="note-card"><h1>${esc(c.title)}</h1><p>As aulas ainda estão a ser preparadas. Volta em breve!</p><a class="btn gold" href="#/">Voltar</a></div>`; return; }
    let cur = flat.find((l) => l.id === lid) || flat.find((l) => !l.done) || flat[0];
    const i = flat.indexOf(cur);
    const done = flat.filter((l) => l.done).length, pct = Math.round((done / flat.length) * 100);
    const v = cur.video;
    const player = !v ? `<div class="video none">Esta aula não tem vídeo: o conteúdo está abaixo.</div>`
      : v.kind === "youtube" ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?rel=0&modestbranding=1" title="${esc(cur.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`
      : v.kind === "file" ? `<div class="video"><video src="${esc(v.src)}" controls playsinline controlslist="nodownload"></video></div>`
      : `<div class="video"><iframe src="${esc(v.src)}" title="${esc(cur.title)}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe></div>`;
    app.innerHTML = `<div class="player">
      <div class="stage">
        <a class="back" href="#/">← Os meus produtos</a>
        ${player}
        <div class="les-top"><h1>${esc(cur.title)}</h1><button class="btn done-btn ${cur.done ? "on" : ""}" id="doneBtn">${cur.done ? CK.replace("<svg", '<svg width="16" height="16" style="fill:currentColor"') + " Concluída" : "Marcar como concluída"}</button></div>
        <p class="muted" style="margin:0;font-size:13.5px">${esc(cur.mod.title)}${cur.duration ? ` · ${esc(cur.duration)}` : ""}</p>
        <div class="les-body">${md(cur.body)}${cur.material_url ? `<a class="btn mat" href="${esc(cur.material_url)}" target="_blank" rel="noopener">📎 Material de apoio</a>` : ""}</div>
        <div class="navbtns">${i > 0 ? `<a class="btn" href="#/p/${pid}/${flat[i - 1].id}">← Anterior</a>` : `<span style="flex:1"></span>`}${i < flat.length - 1 ? `<a class="btn gold" href="#/p/${pid}/${flat[i + 1].id}" id="nextBtn">Próxima aula →</a>` : ""}</div>
      </div>
      <aside class="side" aria-label="Aulas do curso">
        <div class="side-h"><b>${esc(c.title)}</b><span class="prog"><i style="width:${pct}%"></i></span><small>${done} de ${flat.length} aulas · ${pct}% concluído</small></div>
        ${c.modules.map((m) => `<details class="smod" ${m.lessons.some((l) => l.id === cur.id) || c.modules.length < 4 ? "open" : ""}><summary>${esc(m.title)}<span>${m.lessons.filter((l) => l.done).length}/${m.lessons.length}</span></summary>
          ${m.lessons.map((l) => `<a class="sles ${l.id === cur.id ? "on" : ""}" href="#/p/${pid}/${l.id}"><span class="ck ${l.done ? "ok" : ""}">${l.done ? CK : ""}</span><span>${esc(l.title)}</span>${l.duration ? `<span class="d">${esc(l.duration)}</span>` : ""}</a>`).join("")}</details>`).join("")}
      </aside></div>`;
    document.title = cur.title + " · " + c.title;
    document.getElementById("doneBtn").onclick = async () => {
      const to = !cur.done;
      try {
        await api("progress", { lesson_id: cur.id, done: to });
        for (const m of c.modules) for (const l of m.lessons) if (l.id === cur.id) l.done = to;
        const lp = LIB.find((x) => x.id === pid); if (lp) lp.done += to ? 1 : -1;
        if (to) { toast("Aula concluída ✓"); const nx = flat[i + 1]; if (nx) { location.hash = `#/p/${pid}/${nx.id}`; return; } }
        renderCourse(pid, cur.id);
      } catch (x) { toast(x.message); }
    };
    if (lid !== cur.id) history.replaceState(null, "", `#/p/${pid}/${cur.id}`);
    window.scrollTo(0, 0);
  }

  function route() {
    if (!ME) return renderAuth();
    paintNav();
    const m = location.hash.match(/^#\/p\/(\d+)(?:\/(\d+))?/);
    if (m) return renderCourse(Number(m[1]), Number(m[2]) || 0);
    document.title = "Área do aluno · MidasPay";
    renderLibrary();
  }

  async function boot() {
    try {
      const r = await api("me");
      ME = r.member; LIB = r.library || [];
      const qp = new URLSearchParams(location.search);
      // Link do e-mail de acesso com outro e-mail: mostra o formulário certo
      if (ME && qp.get("e") && qp.get("e").toLowerCase() !== ME.email) { await api("logout", {}); ME = null; }
    } catch (_) { ME = null; }
    route();
  }

  app.addEventListener("click", (e) => { const t = e.target.closest("[data-open]"); if (t) openProduct(Number(t.dataset.open)); });
  window.addEventListener("hashchange", route);
  boot();
})();
