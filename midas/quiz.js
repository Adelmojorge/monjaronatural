// MidasPay · leitor de quizzes. Serve a página pública (/q/:slug) e a pré-visualização no construtor.
(() => {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const OK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`;
  const BACK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
  // Texto escuro ou claro por cima da cor escolhida, conforme o contraste
  function onColor(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    const l = .2126 * r + .7152 * g + .0722 * b;
    return (l + .05) / .056 >= 1.05 / (l + .05) ? "#16110B" : "#FFFFFF";
  }

  function mount(el, quiz, o = {}) {
    const steps = quiz.steps || [], th = quiz.theme || {};
    const answers = {}, trail = []; let cur = null, timer = null;
    const at = (id) => steps.findIndex((s) => s.id === id);
    const emit = (d) => { if (o.onEvent) return o.onEvent(d, { answers, seen: [...new Set([...trail, cur && cur.id].filter(Boolean))] }); };
    const accent = /^#[0-9a-f]{6}$/i.test(th.accent || "") ? th.accent : "#F5B81C";
    const root = document.createElement("div");
    root.className = "qz" + (th.mode === "light" ? " light" : "") + (o.mini ? " mini" : "");
    root.style.setProperty("--a", accent); root.style.setProperty("--on", onColor(accent));
    el.replaceChildren(root);

    function nextOf(s, opt) {
      const jump = (opt && opt.next) || s.next;
      if (jump && at(jump) >= 0) return steps[at(jump)];
      return steps[at(s.id) + 1] || null;
    }
    function advance(opt) { const n = nextOf(cur, opt); if (!n) return; trail.push(cur.id); show(n); }

    function body(s) {
      const head = `${s.image ? `<img class="qz-img" src="${esc(s.image)}" alt="">` : ""}${s.title ? `<h1 tabindex="-1">${esc(s.title)}</h1>` : ""}${s.text ? `<p>${esc(s.text)}</p>` : ""}`;
      const btn = (t, d) => `<button type="button" class="qz-btn" data-go>${esc(t || d)}</button>`;
      if (s.type === "question") {
        const sel = answers[s.id] || [];
        return head + `<div class="qz-opts ${s.layout === "grid" ? "grid" : ""}" role="group" aria-label="Respostas">${(s.options || []).map((x) => `<button type="button" class="qz-o ${sel.includes(x.id) ? "on" : ""}" data-o="${esc(x.id)}" aria-pressed="${sel.includes(x.id)}">${x.image ? `<img src="${esc(x.image)}" alt="">` : x.emoji ? `<em aria-hidden="true">${esc(x.emoji)}</em>` : ""}<span>${esc(x.label)}</span>${s.multi ? `<u>${OK}</u>` : ""}</button>`).join("")}</div>`
          + (s.multi ? `<button type="button" class="qz-btn" data-go ${sel.length ? "" : "disabled"}>${esc(s.button || "Continuar")}</button>` : "");
      }
      if (s.type === "content") return head + (s.video ? `<div class="qz-vid"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(s.video)}?rel=0&playsinline=1" title="Vídeo" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>` : "") + btn(s.button, "Continuar");
      if (s.type === "lead") {
        const f = s.fields || {};
        return head + `<form novalidate>${f.name ? `<label class="qz-f"><span>O teu nome</span><input name="name" autocomplete="name" maxlength="100"></label>` : ""}${f.phone ? `<label class="qz-f"><span>WhatsApp</span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="923 000 000"></label>` : ""}${f.email ? `<label class="qz-f"><span>E-mail</span><input name="email" type="email" inputmode="email" autocomplete="email"></label>` : ""}
          <div class="qz-err" role="alert"></div><button class="qz-btn" type="submit">${esc(s.button || "Ver o meu resultado")}</button></form>
          <p class="qz-small">${esc(s.consent || `Ao continuar, aceitas que ${quiz.seller || "o autor deste quiz"} te contacte sobre este assunto.`)}</p>${s.optional ? `<button type="button" class="qz-skip" data-go>Continuar sem deixar contacto</button>` : ""}`;
      }
      if (s.type === "loading") return head + `<ul class="qz-load">${(s.items || []).map((x) => `<li>${OK}<span>${esc(x)}</span></li>`).join("")}</ul>`;
      const p = s.product, href = s.url && s.action !== "none" ? s.url : "";
      return head + `${(s.bullets || []).length ? `<ul class="qz-ben">${s.bullets.map((b) => `<li>${OK}<span>${esc(b)}</span></li>`).join("")}</ul>` : ""}
        ${p ? `<div class="qz-prod">${p.image ? `<img src="${esc(p.image)}" alt="">` : ""}<span><b>${esc(p.name)}</b>${s.show_price !== false ? `<strong>${kz(p.price)}</strong>` : ""}</span></div>` : ""}
        ${href ? `<a class="qz-btn" data-cta href="${esc(o.link ? o.link(href) : href)}" ${o.preview ? 'target="_blank" rel="noopener"' : ""}>${esc(s.button || "Quero saber mais")}</a>` : ""}`;
    }

    function show(s, quiet) {
      clearTimeout(timer); timer = null; cur = s;
      const i = at(s.id), pct = s.type === "result" ? 1 : (i + 1) / Math.max(steps.length, 1);
      const canBack = th.back !== false && trail.length && s.type !== "loading";
      const old = root.querySelector(".qz-bar i"), from = old ? old.style.transform : "scaleX(0)";
      root.innerHTML = `<div class="qz-top">${canBack ? `<button type="button" class="qz-back" aria-label="Voltar">${BACK}</button>` : ""}${th.logo ? `<img src="${esc(th.logo)}" alt="${esc(quiz.seller || "")}">` : ""}</div>
        ${th.progress !== false ? `<div class="qz-bar" role="progressbar" aria-label="Progresso" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct * 100)}"><i style="transform:${from}"></i></div>` : ""}
        <div class="qz-step">${body(s)}</div>
        ${o.preview ? "" : `<div class="qz-foot">Feito com <a href="https://usemidaspay.online/" target="_blank" rel="noopener">MidasPay</a></div>`}`;
      const bar = root.querySelector(".qz-bar i"); if (bar) { void bar.offsetWidth; bar.style.transform = `scaleX(${pct})`; }
      if (!quiet) { if (!o.preview) scrollTo(0, 0); const h = root.querySelector("h1"); if (h) h.focus({ preventScroll: true }); }
      if (s.type === "loading") {
        const lis = [...root.querySelectorAll(".qz-load li")], ms = (s.seconds || 4) * 1000;
        lis.forEach((li, k) => setTimeout(() => li.classList.add("ok"), (ms * (k + 1)) / (lis.length + 1)));
        if (!o.still) timer = setTimeout(() => advance(), ms);
      }
      emit({ type: "step", step: s, finished: s.type === "result" });
      if (o.onStep) o.onStep(s);
    }

    root.addEventListener("click", (e) => {
      if (e.target.closest(".qz-back")) { const id = trail.pop(); if (id && at(id) >= 0) show(steps[at(id)]); return; }
      const b = e.target.closest("[data-o]");
      if (b && cur.type === "question") {
        const opt = cur.options.find((x) => x.id === b.dataset.o); if (!opt) return;
        if (cur.multi) {
          const l = answers[cur.id] || []; answers[cur.id] = l.includes(opt.id) ? l.filter((x) => x !== opt.id) : [...l, opt.id];
          const on = answers[cur.id].includes(opt.id); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
          root.querySelector("[data-go]").disabled = !answers[cur.id].length; return;
        }
        if (timer) return; // já escolheu; a avançar
        answers[cur.id] = [opt.id];
        root.querySelectorAll("[data-o]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
        timer = setTimeout(() => { timer = null; advance(opt); }, 220); return;
      }
      if (e.target.closest("[data-go]")) {
        // Em respostas múltiplas, vale o salto da primeira resposta escolhida que tenha um
        const pick = cur.type === "question" ? cur.options.find((x) => (answers[cur.id] || []).includes(x.id) && x.next) : null;
        advance(pick); return;
      }
      if (e.target.closest("[data-cta]")) emit({ type: "cta", step: cur });
    });
    root.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, F = cur.fields || {}, err = f.querySelector(".qz-err"), v = (n) => (f.elements[n] ? f.elements[n].value.trim() : "");
      const lead = { name: v("name"), phone: v("phone").replace(/\D/g, "").replace(/^(00)?244(?=9\d{8}$)/, ""), email: v("email") };
      err.textContent = "";
      const miss = (n, t) => { err.textContent = t; f.elements[n].focus(); };
      if (F.name && lead.name.length < 2) return miss("name", "Escreve o teu nome.");
      if (F.phone && !/^9\d{8}$/.test(lead.phone)) return miss("phone", "O WhatsApp tem 9 dígitos e começa por 9.");
      if (F.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email)) return miss("email", "Confirma o teu e-mail.");
      const b = f.querySelector(".qz-btn"); b.disabled = true;
      try { await emit({ type: "lead", step: cur, lead }); advance(); }
      catch (x) { err.textContent = x.message || "Não foi possível guardar. Tenta outra vez."; b.disabled = false; }
    });
    const first = (o.start && at(o.start) >= 0 && steps[at(o.start)]) || steps[0];
    if (first) show(first, true); else root.innerHTML = `<div class="qz-step"><p>Este quiz ainda não tem etapas.</p></div>`;
    return { stop: () => clearTimeout(timer) };
  }
  window.MidasQuizPlayer = { mount };

  // ---------- Página pública ----------
  const host = document.getElementById("quiz");
  if (!host || !document.body.classList.contains("qz-page")) return;
  const slug = decodeURIComponent((location.pathname.match(/\/q\/([^/?#]+)/) || [])[1] || "").toLowerCase();
  const T = window.MidasTrack;
  const sid = (T && T.sid) || Math.random().toString(36).slice(2);
  const state = { started: false, finished: false, clicked: false };
  const post = (extra, ctx) => fetch("/api/p?a=quiz_ev", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({ slug, sid, ...state, answers: ctx.answers, seen: ctx.seen, utm: T ? T.utm() : {}, ...extra }) });
  fetch("/api/p?a=quiz&slug=" + encodeURIComponent(slug)).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Não foi possível abrir o quiz.");
    document.title = j.name;
    let n = 0;
    mount(host, j, {
      link: (h) => (T && T.mirror ? T.mirror(h) : h),
      onEvent: async (ev, ctx) => {
        if (ev.type === "step") { if (n++) state.started = true; if (ev.finished) state.finished = true; post({}, ctx).catch(() => {}); return; }
        if (ev.type === "cta") { state.clicked = true; post({}, ctx).catch(() => {}); return; }
        const x = await post({ lead: ev.lead }, ctx);
        if (!x.ok) throw new Error((await x.json().catch(() => ({}))).error);
        if (T && window.fbq) T.track("Lead", { content_name: j.name }, { serverSide: false });
      },
    });
  }).catch((x) => { host.innerHTML = `<div class="qz-gone"><b>Quiz indisponível</b>${esc(x.message)}</div>`; });
})();
