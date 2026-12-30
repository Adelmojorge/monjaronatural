// MidasPay · leitor de quizzes. Serve a página pública (/q/:slug) e a pré-visualização no construtor.
(() => {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const OK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`;
  const BACK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
  const LETTERS = "ABCDEFGHIJKL";
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const buzz = () => { try { if (navigator.vibrate && !calm()) navigator.vibrate(8); } catch (_) {} };
  // Texto escuro ou claro por cima da cor escolhida, conforme o contraste
  function onColor(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    const l = .2126 * r + .7152 * g + .0722 * b;
    return (l + .05) / .056 >= 1.05 / (l + .05) ? "#16110B" : "#FFFFFF";
  }

  function mount(el, quiz, o = {}) {
    const steps = quiz.steps || [], th = quiz.theme || {};
    const answers = {}, trail = []; let cur = null, timer = null, lead = {}, raf = 0, clock = 0, dir = 1;
    const at = (id) => steps.findIndex((s) => s.id === id);
    const emit = (d) => { if (o.onEvent) return o.onEvent(d, { answers, seen: [...new Set([...trail, cur && cur.id].filter(Boolean))] }); };
    const accent = /^#[0-9a-f]{6}$/i.test(th.accent || "") ? th.accent : "#F5B81C";
    const root = document.createElement("div");
    root.className = "qz" + (th.mode === "light" ? " light" : "") + (th.align === "center" ? " center" : "") + (o.mini ? " mini" : "");
    root.style.setProperty("--a", accent); root.style.setProperty("--on", onColor(accent));
    el.replaceChildren(root);

    // Respostas dentro do texto: {{id-da-etapa}} e {{nome}}. [texto] destaca com fundo, *texto* pinta com a cor.
    const answerText = (id) => {
      const s = steps[at(id)]; if (!s) return "";
      const v = answers[id]; if (!v || !v.length) return "";
      if (s.type === "slider") return v[0] + (s.unit ? " " + s.unit : "");
      return v.map((x) => ((s.options || []).find((y) => y.id === x) || {}).label || "").filter(Boolean).join(", ").toLowerCase();
    };
    const fill = (t) => String(t || "").replace(/\{\{\s*([a-z0-9_-]+)\s*\}\}/gi, (m, k) => (k.toLowerCase() === "nome" ? (lead.name || "").split(" ")[0] : answerText(k)) || "");
    const rich = (t) => esc(fill(t)).replace(/\[([^\]\n]{1,60})\]/g, '<mark>$1</mark>').replace(/\*([^*\n]{1,60})\*/g, '<b class="qz-c">$1</b>');

    function nextOf(s, opt) {
      const jump = (opt && opt.next) || s.next;
      if (jump && at(jump) >= 0) return steps[at(jump)];
      return steps[at(s.id) + 1] || null;
    }
    function advance(opt) { const n = nextOf(cur, opt); if (!n) return; trail.push(cur.id); dir = 1; show(n); }

    function chart(s) {
      const c = s.chart || {}, real = (c.points || []).filter((p) => p.label || p.caption), pts = real.length >= 2 ? real : [{ label: "Hoje" }, { label: "Depois" }];
      const n = pts.length, W = 320, H = 150, padX = 18, top = 26, bot = 118;
      const xy = pts.map((_, i) => { const t = n === 1 ? 1 : i / (n - 1); return [padX + t * (W - 2 * padX), bot - (bot - top) * Math.pow(t, 1.6)]; });
      let d = `M${xy[0][0]},${xy[0][1]}`;
      for (let i = 1; i < n; i++) { const [x0, y0] = xy[i - 1], [x1, y1] = xy[i], mx = (x0 + x1) / 2; d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`; }
      const area = d + ` L${xy[n - 1][0]},${H} L${xy[0][0]},${H} Z`;
      const mid = Math.floor((n - 1) / 2) + (n > 2 ? 1 : 0), last = n - 1;
      const tag = (i, txt, cls) => txt ? `<span class="qz-ctag ${cls}" style="left:${(xy[i][0] / W) * 100}%;top:${(xy[i][1] / H) * 100}%">${esc(fill(txt))}</span>` : "";
      return `<div class="qz-chart"><div class="qz-ch-h"><span>${esc(fill(c.label))}</span>${s.badge ? `<em>${esc(fill(s.badge))}</em>` : ""}</div>
        <div class="qz-ch-g"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="qzg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--a)" stop-opacity=".28"/><stop offset="1" stop-color="var(--a)" stop-opacity="0"/></linearGradient></defs>
          <path class="qz-area" d="${area}" fill="url(#qzg)"/><path class="qz-line" d="${d}" pathLength="1"/>${xy.map(([x, y], i) => `<circle class="qz-dot ${i === last ? "end" : ""}" cx="${x}" cy="${y}" r="${i === last ? 6 : 4.5}" style="--i:${i}"/>`).join("")}</svg>
          ${n > 2 ? tag(mid, c.mid, "mid") : ""}${tag(last, c.top, "top")}</div>
        <div class="qz-ch-x" style="grid-template-columns:repeat(${n},1fr)">${pts.map((p, i) => `<div class="${i === last ? "on" : ""}"><small>${esc(fill(p.label))}</small><b>${esc(fill(p.caption))}</b></div>`).join("")}</div></div>`;
    }

    function body(s) {
      const media = s.video_url ? `<video class="qz-media" src="${esc(s.video_url)}" autoplay muted loop playsinline preload="metadata" aria-hidden="true"></video>` : s.image ? `<img class="qz-img" src="${esc(s.image)}" alt="">` : "";
      const head = `${s.eyebrow ? `<div class="qz-eb">${rich(s.eyebrow)}</div>` : ""}${s.title ? `<h1 tabindex="-1">${rich(s.title)}</h1>` : ""}${s.text ? `<p>${rich(s.text)}</p>` : ""}`;
      const btn = (t, d) => `<button type="button" class="qz-btn" data-go>${esc(t || d)}</button>`;
      if (s.type === "question") {
        const sel = answers[s.id] || [], L = s.layout || "list";
        const opt = (x, k) => {
          const lead = L === "letters" ? `<i class="qz-l">${LETTERS[k]}</i>` : x.image && L === "grid" ? `<img src="${esc(x.image)}" alt="">` : x.emoji ? `<em aria-hidden="true">${esc(x.emoji)}</em>` : s.multi ? "" : "";
          const box = s.multi ? `<u>${OK}</u>` : "";
          return `<button type="button" class="qz-o ${sel.includes(x.id) ? "on" : ""}" data-o="${esc(x.id)}" aria-pressed="${sel.includes(x.id)}" style="--k:${k}">${s.multi && L === "list" ? box : ""}${lead}<span>${esc(fill(x.label))}</span>${s.multi && L !== "list" ? box : ""}</button>`;
        };
        return media + head + (s.note ? `<div class="qz-note">${rich(s.note)}</div>` : "") + `<div class="qz-opts ${L}" role="group" aria-label="Respostas">${(s.options || []).map(opt).join("")}</div>`
          + (s.multi ? `<button type="button" class="qz-btn" data-go ${sel.length ? "" : "disabled"}>${esc(s.button || "Continuar")}</button>` : "");
      }
      if (s.type === "slider") {
        const v = answers[s.id] ? Number(answers[s.id][0]) : s.value ?? s.min;
        return media + head + `<div class="qz-sl"><output class="qz-sv"><b>${v}</b>${s.unit ? ` <span>${esc(s.unit)}</span>` : ""}</output>
          <input type="range" min="${s.min}" max="${s.max}" step="${s.step || 1}" value="${v}" aria-label="${esc(s.title || "Valor")}" style="--p:${((v - s.min) / (s.max - s.min)) * 100}%">
          <div class="qz-sl-l"><span>${esc(s.left || s.min)}</span><span>${esc(s.right || s.max)}</span></div></div>` + btn(s.button, "Continuar");
      }
      if (s.type === "content") return media + head + (s.video ? `<div class="qz-vid"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(s.video)}?rel=0&playsinline=1" title="Vídeo" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>` : "") + btn(s.button, "Continuar") + (s.note ? `<div class="qz-note">${rich(s.note)}</div>` : "");
      if (s.type === "lead") {
        const f = s.fields || {};
        return media + head + `<form novalidate>${f.name ? `<label class="qz-f"><span>O teu nome</span><input name="name" autocomplete="name" maxlength="100"></label>` : ""}${f.phone ? `<label class="qz-f"><span>WhatsApp</span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="923 000 000"></label>` : ""}${f.email ? `<label class="qz-f"><span>E-mail</span><input name="email" type="email" inputmode="email" autocomplete="email"></label>` : ""}
          <div class="qz-err" role="alert"></div><button class="qz-btn" type="submit">${esc(s.button || "Ver o meu resultado")}</button></form>
          <p class="qz-small">${esc(s.consent || `Ao continuar, aceitas que ${quiz.seller || "o autor deste quiz"} te contacte sobre este assunto.`)}</p>${s.optional ? `<button type="button" class="qz-skip" data-go>Continuar sem deixar contacto</button>` : ""}`;
      }
      if (s.type === "loading") {
        const list = (s.items || []).length ? `<ul class="qz-load">${s.items.map((x) => `<li>${OK}<span>${esc(fill(x))}</span></li>`).join("")}</ul>` : "";
        if (s.style === "ring") return `<div class="qz-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="qz-rp" cx="60" cy="60" r="52" pathLength="100"/></svg><b><span data-pc>0</span>%</b></div>` + head + list;
        return head + list;
      }
      const p = s.product, href = s.url && s.action !== "none" ? s.url : "";
      return `${s.timer ? `<div class="qz-timer" data-timer="${s.timer * 60}" role="timer" aria-label="Tempo da oferta"><div><b data-mm>${String(s.timer).padStart(2, "0")}</b><small>min</small></div><i>:</i><div><b data-ss>00</b><small>seg</small></div></div>` : ""}`
        + media + head + (s.chart && s.chart.on ? chart(s) : "")
        + `${(s.bullets || []).length ? `<ul class="qz-ben">${s.bullets.map((b) => `<li>${OK}<span>${rich(b)}</span></li>`).join("")}</ul>` : ""}
        ${p ? `<div class="qz-prod">${p.image ? `<img src="${esc(p.image)}" alt="">` : ""}<span><b>${esc(p.name)}</b>${s.show_price !== false ? `<strong>${kz(p.price)}</strong>` : ""}</span></div>` : ""}
        ${href ? `<a class="qz-btn pulse" data-cta href="${esc(o.link ? o.link(href) : href)}" ${o.preview ? 'target="_blank" rel="noopener"' : ""}>${esc(s.button || "Quero saber mais")}</a>` : ""}`
        + (s.confetti !== false && !o.still && !calm() ? `<div class="qz-conf" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="--x:${(i * 37) % 100};--d:${(i % 7) * 0.12}s;--r:${(i * 53) % 360}deg;--c:${i % 3}"></i>`).join("")}</div>` : "");
    }

    function stopTimers() { clearTimeout(timer); timer = null; cancelAnimationFrame(raf); clearInterval(clock); }
    function show(s, quiet) {
      stopTimers(); cur = s;
      const i = at(s.id), pct = s.type === "result" ? 1 : (i + 1) / Math.max(steps.length, 1);
      const canBack = th.back !== false && trail.length && s.type !== "loading";
      const old = root.querySelector(".qz-bar i"), from = old ? old.style.transform : "scaleX(0)";
      root.innerHTML = `<div class="qz-top">${canBack ? `<button type="button" class="qz-back" aria-label="Voltar">${BACK}</button>` : ""}${th.logo ? `<img src="${esc(th.logo)}" alt="${esc(quiz.seller || "")}">` : ""}</div>
        ${th.progress !== false ? `<div class="qz-bar" role="progressbar" aria-label="Progresso" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct * 100)}"><i style="transform:${from}"></i></div>` : ""}
        <div class="qz-step ${dir < 0 ? "bwd" : "fwd"} t-${s.type}">${body(s)}</div>
        ${o.preview ? "" : `<div class="qz-foot">Feito com <a href="https://usemidaspay.online/" target="_blank" rel="noopener">MidasPay</a></div>`}`;
      const bar = root.querySelector(".qz-bar i"); if (bar) { void bar.offsetWidth; bar.style.transform = `scaleX(${pct})`; }
      if (!quiet) { if (!o.preview) scrollTo(0, 0); const h = root.querySelector("h1"); if (h) h.focus({ preventScroll: true }); }
      if (s.type === "loading") {
        const lis = [...root.querySelectorAll(".qz-load li")], ms = (s.seconds || 4) * 1000;
        lis.forEach((li, k) => setTimeout(() => li.classList.add("ok"), (ms * (k + 1)) / (lis.length + 1)));
        const pc = root.querySelector("[data-pc]"), ring = root.querySelector(".qz-rp");
        if (pc) {
          const t0 = performance.now();
          const tick = (t) => { const x = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - x, 2.2), v = Math.round(e * 100); pc.textContent = v; ring.style.strokeDashoffset = 100 - v; if (x < 1) raf = requestAnimationFrame(tick); };
          if (o.still) { pc.textContent = 64; ring.style.strokeDashoffset = 36; } else raf = requestAnimationFrame(tick);
        }
        if (!o.still) timer = setTimeout(() => advance(), ms);
      }
      const tm = root.querySelector("[data-timer]");
      if (tm) {
        let left = Number(tm.dataset.timer);
        const paint = () => { tm.querySelector("[data-mm]").textContent = String(Math.floor(left / 60)).padStart(2, "0"); tm.querySelector("[data-ss]").textContent = String(left % 60).padStart(2, "0"); tm.classList.toggle("end", left <= 0); };
        paint(); if (!o.still) clock = setInterval(() => { left = Math.max(0, left - 1); paint(); if (!left) clearInterval(clock); }, 1000);
      }
      emit({ type: "step", step: s, finished: s.type === "result" });
      if (o.onStep) o.onStep(s);
    }

    root.addEventListener("input", (e) => {
      const r = e.target; if (r.type !== "range" || !cur || cur.type !== "slider") return;
      answers[cur.id] = [String(r.value)];
      r.style.setProperty("--p", ((r.value - cur.min) / (cur.max - cur.min)) * 100 + "%");
      const b = root.querySelector(".qz-sv b"); b.textContent = r.value; b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    });
    root.addEventListener("click", (e) => {
      if (e.target.closest(".qz-back")) { const id = trail.pop(); if (id && at(id) >= 0) { dir = -1; show(steps[at(id)]); } return; }
      const b = e.target.closest("[data-o]");
      if (b && cur.type === "question") {
        const opt = cur.options.find((x) => x.id === b.dataset.o); if (!opt) return;
        buzz();
        if (cur.multi) {
          const l = answers[cur.id] || []; answers[cur.id] = l.includes(opt.id) ? l.filter((x) => x !== opt.id) : [...l, opt.id];
          const on = answers[cur.id].includes(opt.id); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
          root.querySelector("[data-go]").disabled = !answers[cur.id].length; return;
        }
        if (timer) return; // já escolheu; a avançar
        answers[cur.id] = [opt.id];
        root.querySelectorAll("[data-o]").forEach((x) => { x.classList.toggle("on", x === b); x.classList.toggle("off", x !== b); x.setAttribute("aria-pressed", x === b); });
        timer = setTimeout(() => { timer = null; advance(opt); }, calm() ? 120 : 380); return;
      }
      if (e.target.closest("[data-go]")) {
        if (cur.type === "slider" && !answers[cur.id]) answers[cur.id] = [String(cur.value ?? cur.min)];
        // Em respostas múltiplas, vale o salto da primeira resposta escolhida que tenha um
        const pick = cur.type === "question" ? cur.options.find((x) => (answers[cur.id] || []).includes(x.id) && x.next) : null;
        advance(pick); return;
      }
      if (e.target.closest("[data-cta]")) emit({ type: "cta", step: cur });
    });
    root.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, F = cur.fields || {}, err = f.querySelector(".qz-err"), v = (n) => (f.elements[n] ? f.elements[n].value.trim() : "");
      const L = { name: v("name"), phone: v("phone").replace(/\D/g, "").replace(/^(00)?244(?=9\d{8}$)/, ""), email: v("email") };
      err.textContent = "";
      const miss = (n, t) => { err.textContent = t; f.elements[n].focus(); f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); };
      if (F.name && L.name.length < 2) return miss("name", "Escreve o teu nome.");
      if (F.phone && !/^9\d{8}$/.test(L.phone)) return miss("phone", "O WhatsApp tem 9 dígitos e começa por 9.");
      if (F.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(L.email)) return miss("email", "Confirma o teu e-mail.");
      const b = f.querySelector(".qz-btn"); b.disabled = true;
      try { await emit({ type: "lead", step: cur, lead: L }); lead = L; advance(); }
      catch (x) { err.textContent = x.message || "Não foi possível guardar. Tenta outra vez."; b.disabled = false; }
    });
    const first = (o.start && at(o.start) >= 0 && steps[at(o.start)]) || steps[0];
    if (first) show(first, true); else root.innerHTML = `<div class="qz-step"><p>Este quiz ainda não tem etapas.</p></div>`;
    return { stop: stopTimers };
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
    if (j.theme && j.theme.mode === "light") document.body.classList.add("qz-light");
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
