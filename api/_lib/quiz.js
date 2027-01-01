// Quizzes (funis de perguntas): construtor no painel, página pública em /q/:slug, contactos e métricas por etapa
import { q, one, limited, hit } from "./db.js";
import { send, fail, readJson, rid, clean, slugify, safeUrl, isEmail, normPhone } from "./util.js";
import { clientIp } from "./auth.js";
import { ytId } from "./courses.js";

export const STEP_TYPES = ["question", "slider", "content", "lead", "loading", "result"];
const LAYOUTS = ["list", "grid", "letters", "buttons"];
// Vídeo direto (mp4/webm) para tocar em loop, sem som, como capa
const mediaUrl = (u) => { const v = safeUrl(u); return /\.(mp4|webm)(\?|$)/i.test(v) ? v : ""; };
const sidOk = (s) => /^[a-z0-9_-]{1,24}$/i.test(String(s || ""));
const long = (s, max) => String(s ?? "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, max);
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });

export function cleanQuiz(c = {}) {
  const used = new Set();
  const newId = (v) => { let id = sidOk(v) && !used.has(v) ? v : "s" + rid(5).replace(/[^a-z0-9]/gi, "x"); used.add(id); return id; };
  const steps = (Array.isArray(c.steps) ? c.steps : []).slice(0, 40).filter((s) => s && STEP_TYPES.includes(s.type)).map((s) => {
    const o = { id: newId(s.id), type: s.type, title: long(s.title, 200), text: long(s.text, 2000), image: safeUrl(s.image), next: sidOk(s.next) ? s.next : "", eyebrow: clean(s.eyebrow, 80) };
    if (s.type === "question") {
      o.multi = !!s.multi;
      o.layout = LAYOUTS.includes(s.layout) ? s.layout : "list";
      o.button = clean(s.button, 40);
      o.note = clean(s.note, 120);
      const seen = new Set();
      o.options = (Array.isArray(s.options) ? s.options : []).slice(0, 12).map((x, i) => {
        let id = sidOk(x && x.id) && !seen.has(x.id) ? x.id : "o" + i + rid(3).replace(/[^a-z0-9]/gi, "x"); seen.add(id);
        return { id, label: clean(x && x.label, 120), emoji: clean(x && x.emoji, 8), image: safeUrl(x && x.image), next: x && sidOk(x.next) ? x.next : "" };
      }).filter((x) => x.label || x.image);
    }
    if (s.type === "content") { o.button = clean(s.button, 40); o.video = ytId(s.video) || ""; o.video_url = o.video ? "" : mediaUrl(s.video_url || s.video); o.note = clean(s.note, 120); }
    if (s.type === "slider") {
      o.button = clean(s.button, 40);
      o.min = Math.round(Number(s.min) || 0); o.max = Math.round(Number(s.max) || 10);
      if (o.max <= o.min) o.max = o.min + 10;
      o.step = Math.max(1, Math.round(Number(s.step) || 1));
      o.value = Math.min(o.max, Math.max(o.min, Math.round(Number(s.value ?? o.min) || o.min)));
      o.unit = clean(s.unit, 20); o.left = clean(s.left, 40); o.right = clean(s.right, 40);
    }
    if (s.type === "lead") {
      o.button = clean(s.button, 40);
      const f = s.fields || {};
      o.fields = { name: f.name !== false, phone: f.phone !== false, email: !!f.email };
      if (!o.fields.name && !o.fields.phone && !o.fields.email) o.fields.phone = true;
      o.consent = clean(s.consent, 240);
      o.optional = !!s.optional;
    }
    if (s.type === "loading") {
      o.seconds = Math.max(1, Math.min(12, Math.round(Number(s.seconds) || 4)));
      o.items = (Array.isArray(s.items) ? s.items : []).map((x) => clean(x, 80)).filter(Boolean).slice(0, 5);
      o.style = s.style === "ring" ? "ring" : "list";
    }
    if (s.type === "result") {
      o.button = clean(s.button, 40);
      o.bullets = (Array.isArray(s.bullets) ? s.bullets : []).map((x) => clean(x, 160)).filter(Boolean).slice(0, 8);
      o.action = ["product", "url", "none"].includes(s.action) ? s.action : "none";
      o.product_id = o.action === "product" ? Number(s.product_id) || 0 : 0;
      o.url = o.action === "url" ? safeUrl(s.url) : "";
      o.show_price = s.show_price !== false;
      o.timer = Math.max(0, Math.min(60, Math.round(Number(s.timer) || 0)));
      o.badge = clean(s.badge, 60);
      const ch = s.chart || {};
      o.chart = { on: !!ch.on, label: clean(ch.label, 40), points: (Array.isArray(ch.points) ? ch.points : []).slice(0, 5).map((p) => ({ label: clean(p && p.label, 24), caption: clean(p && p.caption, 60) })).filter((p) => p.label || p.caption), top: clean(ch.top, 24), mid: clean(ch.mid, 24) };
      o.confetti = s.confetti !== false;
    }
    return o;
  });
  // Um salto para uma etapa que já não existe volta a ser "etapa seguinte"
  const ids = new Set(steps.map((s) => s.id));
  for (const s of steps) {
    if (s.next && (!ids.has(s.next) || s.next === s.id)) s.next = "";
    for (const x of s.options || []) if (x.next && (!ids.has(x.next) || x.next === s.id)) x.next = "";
  }
  const t = c.theme || {};
  return {
    steps,
    theme: {
      accent: /^#[0-9a-f]{6}$/i.test(t.accent || "") ? t.accent : "#F5B81C",
      mode: t.mode === "light" ? "light" : "dark",
      logo: safeUrl(t.logo), progress: t.progress !== false, back: t.back !== false, align: t.align === "center" ? "center" : "left",
    },
  };
}

// O que falta para o quiz poder ser publicado
export function quizProblems(cfg) {
  const out = [], n = (s) => cfg.steps.indexOf(s) + 1;
  if (!cfg.steps.length) out.push("Adiciona pelo menos uma etapa.");
  for (const s of cfg.steps) {
    if (s.type === "question" && !s.title) out.push(`Etapa ${n(s)}: escreve a pergunta.`);
    if (s.type === "question" && s.options.length < 2) out.push(`Etapa ${n(s)}: a pergunta precisa de 2 ou mais respostas.`);
    if (s.type === "slider" && !s.title) out.push(`Etapa ${n(s)}: escreve a pergunta.`);
    if (s.type === "result" && s.action === "product" && !s.product_id) out.push(`Etapa ${n(s)}: escolhe o produto do botão.`);
    if (s.type === "result" && s.action === "url" && !s.url) out.push(`Etapa ${n(s)}: escreve o link do botão.`);
  }
  if (cfg.steps.length && !cfg.steps.some((s) => s.type === "result")) out.push("Falta uma etapa de resultado no fim do quiz.");
  return out;
}

const STATS = `(SELECT COUNT(*)::int FROM quiz_sessions x WHERE x.quiz_id = z.id) AS visits,
  (SELECT COUNT(*)::int FROM quiz_sessions x WHERE x.quiz_id = z.id AND x.started) AS starts,
  (SELECT COUNT(*)::int FROM quiz_sessions x WHERE x.quiz_id = z.id AND x.finished) AS finishes,
  (SELECT COUNT(*)::int FROM quiz_sessions x WHERE x.quiz_id = z.id AND x.lead_at IS NOT NULL) AS leads,
  (SELECT COUNT(*)::int FROM quiz_sessions x WHERE x.quiz_id = z.id AND x.clicked) AS clicks`;

async function freeSlug(base) {
  base = slugify(base).slice(0, 50) || "quiz";
  if (!(await one(`SELECT 1 FROM quizzes WHERE slug = $1`, [base]))) return base;
  for (;;) {
    const s = base + "-" + rid(3).toLowerCase().replace(/[^a-z0-9]/g, "x");
    if (!(await one(`SELECT 1 FROM quizzes WHERE slug = $1`, [s]))) return s;
  }
}

function answersText(cfg, answers) {
  const out = [];
  for (const s of (cfg.steps || [])) {
    if (s.type === "slider" && answers && answers[s.id]) { out.push({ q: s.title, a: [].concat(answers[s.id])[0] + (s.unit ? " " + s.unit : "") }); continue; }
    if (s.type !== "question" || !answers || !answers[s.id]) continue;
    const labels = [].concat(answers[s.id]).map((id) => ((s.options || []).find((o) => o.id === id) || {}).label).filter(Boolean);
    if (labels.length) out.push({ q: s.title, a: labels.join(", ") });
  }
  return out;
}

export async function quizAdmin(a, { req, res, qs, M, P }) {
  const own = async (id) => {
    const z = await one(`SELECT z.*, ${STATS} FROM quizzes z WHERE z.id = $1 AND z.producer_id = $2`, [Number(id) || 0, P]);
    if (!z) throw bad("Quiz não encontrado.", 404);
    return z;
  };
  if (a === "quizzes") {
    send(res, 200, await q(`SELECT z.id, z.slug, z.name, z.published, z.updated_at, jsonb_array_length(COALESCE(z.config->'steps','[]'::jsonb)) AS steps,
      z.config->'theme' AS theme, ${STATS} FROM quizzes z WHERE z.producer_id = $1 ORDER BY z.updated_at DESC`, [P]));
    return true;
  }
  if (a === "quiz") {
    const z = await own(qs.id);
    // Quantas pessoas viram e responderam a cada etapa
    const seen = await q(`SELECT k.key AS id, COUNT(*)::int AS n FROM quiz_sessions s, jsonb_each(s.seen) k WHERE s.quiz_id = $1 GROUP BY k.key`, [z.id]);
    const ans = await q(`SELECT k.key AS id, v.value AS opt, COUNT(*)::int AS n FROM quiz_sessions s, jsonb_each(s.answers) k, jsonb_array_elements_text(k.value) v WHERE s.quiz_id = $1 GROUP BY k.key, v.value`, [z.id]);
    const votes = {}; for (const r of ans) (votes[r.id] = votes[r.id] || {})[r.opt] = r.n;
    send(res, 200, { ...z, seen: Object.fromEntries(seen.map((r) => [r.id, r.n])), votes, problems: quizProblems(cleanQuiz(z.config)) });
    return true;
  }
  if (a === "quiz_save" && M === "POST") {
    const b = await readJson(req);
    const name = clean(b.name, 100);
    if (!name) throw bad("Dá um nome ao quiz.");
    const cfg = cleanQuiz(b.config);
    const pids = [...new Set(cfg.steps.map((s) => s.product_id).filter(Boolean))];
    for (const id of pids) if (!(await one(`SELECT 1 FROM products WHERE id = $1 AND producer_id = $2`, [id, P]))) throw bad("Um dos produtos escolhidos não é teu.");
    const problems = quizProblems(cfg), pub = !!b.published;
    if (pub && problems.length) throw bad(problems[0]);
    let row;
    if (b.id) {
      const cur = await own(b.id);
      const slug = b.auto_slug && !cur.published && !cur.visits ? await freeSlug(name) : slugify(b.slug || cur.slug);
      if (!slug) throw bad("Escolhe um endereço para o quiz.");
      const clash = await one(`SELECT id FROM quizzes WHERE slug = $1`, [slug]);
      if (clash && clash.id !== cur.id) throw bad("Esse endereço já está a ser usado. Escolhe outro.", 409);
      [row] = await q(`UPDATE quizzes SET name=$1, slug=$2, config=$3::text::jsonb, published=$4, updated_at=now() WHERE id=$5 AND producer_id=$6 RETURNING *`, [name, slug, JSON.stringify(cfg), pub, cur.id, P]);
    } else {
      const n = await one(`SELECT COUNT(*)::int AS n FROM quizzes WHERE producer_id = $1`, [P]);
      if (n.n >= 100) throw bad("Chegaste ao limite de 100 quizzes.");
      [row] = await q(`INSERT INTO quizzes (producer_id, name, slug, config, published) VALUES ($1,$2,$3,$4::text::jsonb,$5) RETURNING *`, [P, name, await freeSlug(b.slug || name), JSON.stringify(cfg), pub]);
    }
    send(res, 200, { ...row, problems });
    return true;
  }
  if (a === "quiz_duplicate" && M === "POST") {
    const z = await own((await readJson(req)).id);
    const [row] = await q(`INSERT INTO quizzes (producer_id, name, slug, config) VALUES ($1,$2,$3,$4::text::jsonb) RETURNING id`, [P, clean(z.name + " (cópia)", 100), await freeSlug(z.slug), JSON.stringify(z.config)]);
    send(res, 200, row); return true;
  }
  if (a === "quiz_delete" && M === "POST") {
    await q(`DELETE FROM quizzes WHERE id = $1 AND producer_id = $2`, [Number((await readJson(req)).id) || 0, P]);
    send(res, 200, { ok: true }); return true;
  }
  if (a === "quiz_leads" || a === "quiz_leads_csv") {
    const z = await own(qs.id), csv = a === "quiz_leads_csv";
    const rows = await q(`SELECT lead_name, lead_phone, lead_email, lead_at, answers, finished, clicked, utm FROM quiz_sessions WHERE quiz_id = $1 AND lead_at IS NOT NULL ORDER BY lead_at DESC LIMIT ${csv ? 5000 : 200}`, [z.id]);
    const list = rows.map((r) => ({ ...r, answers: answersText(z.config, r.answers) }));
    if (!csv) { send(res, 200, list); return true; }
    // Um valor que começa por = + - @ seria lido como fórmula na folha de cálculo
    const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const qsn = (z.config.steps || []).filter((s) => s.type === "question" || s.type === "slider").map((s) => s.title);
    const lines = list.map((r) => [new Date(r.lead_at).toISOString(), r.lead_name, r.lead_phone, r.lead_email, r.finished ? "sim" : "não", r.clicked ? "sim" : "não", (r.utm || {}).utm_source, (r.utm || {}).utm_campaign,
      ...qsn.map((t) => (r.answers.find((x) => x.q === t) || {}).a)].map(cell).join(";"));
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="contactos-${z.slug}.csv"`);
    res.setHeader("Cache-Control", "no-store");
    res.end("\ufeff" + [["Data", "Nome", "WhatsApp", "E-mail", "Terminou", "Clicou na oferta", "utm_source", "utm_campaign", ...qsn].map(cell).join(";"), ...lines].join("\n"));
    return true;
  }
  return false;
}

export async function quizPublic(a, { req, res, qs }) {
  const load = (slug) => one(`SELECT z.*, pr.status AS pr_status, COALESCE(NULLIF(pr.business_name,''), pr.name) AS seller FROM quizzes z JOIN producers pr ON pr.id = z.producer_id WHERE z.slug = $1`, [String(slug || "").toLowerCase().slice(0, 80)]);
  if (a === "quiz" && req.method === "GET") {
    const z = await load(qs.slug);
    if (!z || !z.published || z.pr_status !== "active") { fail(res, 404, "Este quiz não existe ou ainda não foi publicado."); return true; }
    const cfg = cleanQuiz(z.config);
    const ids = cfg.steps.map((s) => s.product_id).filter(Boolean);
    const prods = ids.length ? await q(`SELECT p.id, p.name, p.price, p.image_url, c.slug, c.config->>'domain' AS domain FROM products p
      JOIN LATERAL (SELECT slug, config FROM checkouts k WHERE k.product_id = p.id AND k.active ORDER BY k.id LIMIT 1) c ON true
      WHERE p.id = ANY($1::int[]) AND p.producer_id = $2 AND p.active AND p.price > 0`, ["{" + ids.join(",") + "}", z.producer_id]) : [];
    for (const s of cfg.steps) {
      if (s.action !== "product") continue;
      const p = prods.find((x) => x.id === s.product_id);
      s.product = p ? { name: p.name, price: p.price, image: p.image_url } : null;
      s.url = p ? (p.domain ? "https://" + p.domain : "") + "/c/" + p.slug : "";
    }
    send(res, 200, { slug: z.slug, name: z.name, seller: z.seller, ...cfg }, { "Cache-Control": "public, max-age=30" });
    return true;
  }
  if (a === "quiz_ev" && req.method === "POST") {
    const b = await readJson(req), ip = clientIp(req);
    // Muitos clientes partilham o mesmo IP nas redes móveis: limite largo
    if (await limited("qz:" + ip, 3000, 3600)) { fail(res, 429, "Demasiados pedidos. Tenta daqui a pouco."); return true; }
    await hit("qz:" + ip);
    const z = await load(b.slug), sid = clean(b.sid, 60);
    if (!z || !z.published || !sid) { fail(res, 404, "Quiz não encontrado."); return true; }
    const steps = (z.config || {}).steps || [], ids = new Set(steps.map((s) => s.id));
    const answers = {}, seen = {};
    for (const [k, v] of Object.entries(b.answers && typeof b.answers === "object" ? b.answers : {})) {
      const st = steps.find((s) => s.id === k && (s.type === "question" || s.type === "slider")); if (!st) continue;
      const ok = st.type === "slider" ? [].concat(v).slice(0, 1).map((x) => String(Math.round(Number(x)))).filter((x) => Number(x) >= (st.min ?? 0) && Number(x) <= (st.max ?? 10))
        : [].concat(v).filter((x) => (st.options || []).some((o) => o.id === x)).slice(0, 12);
      if (ok.length) answers[k] = ok;
    }
    for (const k of (Array.isArray(b.seen) ? b.seen : []).slice(0, 60)) if (ids.has(k)) seen[k] = 1;
    const L = b.lead && typeof b.lead === "object" ? b.lead : null;
    let lead = null;
    if (L) {
      lead = { name: clean(L.name, 100), phone: normPhone(L.phone).slice(0, 15), email: clean(L.email, 160).toLowerCase() };
      if (lead.phone && !/^9\d{8}$/.test(lead.phone)) { fail(res, 400, "O WhatsApp tem 9 dígitos e começa por 9."); return true; }
      if (lead.email && !isEmail(lead.email)) { fail(res, 400, "Confirma o teu e-mail."); return true; }
      // Só o nome chega quando o quiz tem uma etapa de contacto que pede apenas o nome
      const nameOnly = steps.some((s) => s.type === "lead" && s.fields && s.fields.name && !s.fields.phone && !s.fields.email);
      if (!lead.phone && !lead.email && !(nameOnly && lead.name)) { fail(res, 400, "Escreve o teu contacto."); return true; }
    }
    const utm = {}; for (const [k, v] of Object.entries(b.utm && typeof b.utm === "object" ? b.utm : {})) if (/^(utm_|fbclid|ttclid|gclid|ref|src|sck)/.test(k)) utm[clean(k, 30)] = clean(v, 200);
    await q(`INSERT INTO quiz_sessions (quiz_id, sid, answers, seen, started, finished, clicked, lead_name, lead_phone, lead_email, lead_at, utm)
      VALUES ($1,$2,$3::text::jsonb,$4::text::jsonb,$5,$6,$7,$8,$9,$10,CASE WHEN $11 THEN now() END,$12::text::jsonb)
      ON CONFLICT (quiz_id, sid) DO UPDATE SET answers = quiz_sessions.answers || EXCLUDED.answers, seen = quiz_sessions.seen || EXCLUDED.seen,
        started = quiz_sessions.started OR EXCLUDED.started, finished = quiz_sessions.finished OR EXCLUDED.finished, clicked = quiz_sessions.clicked OR EXCLUDED.clicked,
        lead_name = COALESCE(NULLIF(EXCLUDED.lead_name,''), quiz_sessions.lead_name), lead_phone = COALESCE(NULLIF(EXCLUDED.lead_phone,''), quiz_sessions.lead_phone),
        lead_email = COALESCE(NULLIF(EXCLUDED.lead_email,''), quiz_sessions.lead_email), lead_at = COALESCE(quiz_sessions.lead_at, EXCLUDED.lead_at)`,
      [z.id, sid, JSON.stringify(answers), JSON.stringify(seen), !!b.started, !!b.finished, !!b.clicked, lead ? lead.name : "", lead ? lead.phone : "", lead ? lead.email : "", !!lead, JSON.stringify(utm)]);
    send(res, 200, { ok: true });
    return true;
  }
  return false;
}
