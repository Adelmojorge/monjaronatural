// API da área de membros (Código Drop) · usada em membros.codedropstudio.online
// Usa a mesma base de dados da MidasPay: os acessos vêm das vendas pagas (orders.status = 'paid').
import crypto from "node:crypto";
import { q, one, getSettings, setSettings, limited, hit, clearHits } from "./_lib/db.js";
import { clientIp, hashPassword, passwordOk } from "./_lib/auth.js";
import { send, fail, readJson, readRaw, query, rid, clean, isEmail, safeUrl, wrap, siteUrl } from "./_lib/util.js";
import { SEED } from "./_lib/membros-seed.js";
import { sendEmail, accessEmail } from "./_lib/email.js";
import { handleChat } from "./_lib/mchat.js";

const COURSE = "codigo-drop";
const MEMBER_COOKIE = "mb_s";
const ADMIN_COOKIE = "mb_a";
const TTL = 60 * 60 * 24 * 30; // 30 dias
const IMG_TYPES = { "image/jpeg": 1, "image/png": 1, "image/webp": 1 };

/* ---------------- tabelas (criadas na primeira chamada) ---------------- */
let ready = null;
let abReady = false;
async function setup() {
  if (ready) return ready;
  ready = (async () => {
    const stmts = [
      `CREATE TABLE IF NOT EXISTS m_courses (
        id SERIAL PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
        config JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS m_modules (
        id SERIAL PRIMARY KEY, course_id INTEGER NOT NULL REFERENCES m_courses(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, subtitle TEXT NOT NULL DEFAULT '',
        cover_url TEXT NOT NULL DEFAULT '', banner_url TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS m_lessons (
        id SERIAL PRIMARY KEY, module_id INTEGER NOT NULL REFERENCES m_modules(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
        youtube_id TEXT NOT NULL DEFAULT '', duration TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS m_members (
        id SERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pw_hash TEXT NOT NULL,
        proof TEXT NOT NULL DEFAULT '', blocked BOOLEAN NOT NULL DEFAULT false,
        last_login TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS m_grants (
        id SERIAL PRIMARY KEY, email TEXT NOT NULL, product_id INTEGER NOT NULL, code TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS m_progress (
        member_id INTEGER NOT NULL REFERENCES m_members(id) ON DELETE CASCADE,
        lesson_id INTEGER NOT NULL REFERENCES m_lessons(id) ON DELETE CASCADE,
        done_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (member_id, lesson_id))`,
      `CREATE TABLE IF NOT EXISTS m_messages (
        id BIGSERIAL PRIMARY KEY, course_id INTEGER NOT NULL, member_id INTEGER, is_admin BOOLEAN NOT NULL DEFAULT false,
        name TEXT NOT NULL, body TEXT NOT NULL, deleted BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
      `CREATE INDEX IF NOT EXISTS m_messages_idx ON m_messages(course_id, id)`,
      `CREATE INDEX IF NOT EXISTS m_grants_email_idx ON m_grants(email)`,
    ];
    const have = await q(`SELECT to_regclass('m_messages') AS t, to_regclass('m_grants_email_idx') AS i`);
    const fresh = !(have[0] && have[0].t && have[0].i);
    if (fresh) for (const s of stmts) await q(s);
    if (fresh && !process.env.MIDAS_TEST_PGLITE) {
      for (const t of ["m_courses", "m_modules", "m_lessons", "m_members", "m_grants", "m_progress", "m_messages"]) {
        const r = await q(`SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass($1)`, [t]);
        if (r[0] && !r[0].relrowsecurity) await q(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
      }
    }
    const mc = await q(`SELECT column_name FROM information_schema.columns WHERE table_name = 'm_modules' AND column_name IN ('product_id', 'unlock_url', 'unlock_price')`);
    if (mc.length < 3) {
      await q(`ALTER TABLE m_modules ADD COLUMN IF NOT EXISTS product_id INTEGER NOT NULL DEFAULT 0`);
      await q(`ALTER TABLE m_modules ADD COLUMN IF NOT EXISTS unlock_url TEXT NOT NULL DEFAULT ''`);
      await q(`ALTER TABLE m_modules ADD COLUMN IF NOT EXISTS unlock_price INTEGER NOT NULL DEFAULT 0`);
    }
    const lk = await q(`SELECT table_name FROM information_schema.columns WHERE column_name = 'mentor_lock' AND table_name IN ('m_modules', 'm_lessons')`);
    if (lk.length < 2) {
      await q(`ALTER TABLE m_modules ADD COLUMN IF NOT EXISTS mentor_lock BOOLEAN NOT NULL DEFAULT false`);
      await q(`ALTER TABLE m_lessons ADD COLUMN IF NOT EXISTS mentor_lock BOOLEAN NOT NULL DEFAULT false`);
    }
    const av = await q(`SELECT 1 FROM information_schema.columns WHERE table_name = 'm_members' AND column_name = 'avatar_url'`);
    if (!av.length) await q(`ALTER TABLE m_members ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT ''`);
    const rl = await q(`SELECT column_name FROM information_schema.columns WHERE table_name = 'm_members' AND column_name IN ('role','chat_banned')`);
    if (rl.length < 2) {
      await q(`ALTER TABLE m_members ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT ''`);
      await q(`ALTER TABLE m_members ADD COLUMN IF NOT EXISTS chat_banned BOOLEAN NOT NULL DEFAULT false`);
    }
    await seed();
    await ensureKit();
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

async function seed() {
  const c = await one(`SELECT id FROM m_courses WHERE slug = $1`, [COURSE]);
  if (c) return;
  const pCurso = await one(`SELECT id FROM products WHERE name ILIKE 'Código Drop%' ORDER BY id LIMIT 1`);
  const pCom = await one(`SELECT id FROM products WHERE name ILIKE 'Grupo VIP%' ORDER BY id LIMIT 1`);
  const config = {
    tagline: "Vende sites feitos com IA a empresas na Europa e nos EUA e recebe em euros e dólares.",
    hero_url: "/membros/img/hero.jpg",
    product_id: pCurso ? pCurso.id : 0,
    community_product_id: pCom ? pCom.id : 0,
    community_checkout: "/c/comunidade-codigo-drop",
    community_price: 5000,
    support_whatsapp: "",
  };
  const [course] = await q(`INSERT INTO m_courses (slug, title, config) VALUES ($1,$2,$3::text::jsonb) ON CONFLICT (slug) DO NOTHING RETURNING id`,
    [COURSE, "Código Drop", JSON.stringify(config)]);
  if (!course) return;
  let mp = 0;
  for (const m of SEED) {
    const [mod] = await q(`INSERT INTO m_modules (course_id, position, title, subtitle, cover_url, banner_url) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [course.id, ++mp, m.title, m.subtitle, m.cover, m.banner]);
    let lp = 0;
    for (const l of m.lessons) {
      await q(`INSERT INTO m_lessons (module_id, position, title, body) VALUES ($1,$2,$3,$4)`, [mod.id, ++lp, l.title, l.body]);
    }
  }
}

// Módulos extra pagos à parte (ex.: Kit Primeiro Cliente): só abrem para quem comprou esse produto
const KIT_BODY = "Aqui tens o teu **Kit Primeiro Cliente** em PDF.\n\n[📄 Descarregar o Kit Primeiro Cliente](https://www.codedropstudio.online/kit/kit-primeiro-cliente.pdf)\n\n## O que tem o kit\n- Plano de 7 dias, com tarefas para cada dia\n- 10 prompts de sites prontos por tipo de negócio\n- Como encontrar empresas sem site no Google Maps\n- 15 mensagens prontas em português e inglês (WhatsApp, e-mail, Instagram e follow-ups)\n- Guião de chamada de 10 minutos e checklist antes de enviar\n\n## Como usar\n1. Abre o PDF e começa pelo plano de 7 dias.\n2. Escolhe um tipo de negócio e uma cidade e não mudes durante a semana.\n3. Copia os textos tal como estão e troca só o que está entre [parênteses retos].\n\n> Dúvidas? Pergunta na comunidade.";
async function ensureKit() {
  const c = await one(`SELECT id FROM m_courses WHERE slug = $1`, [COURSE]);
  if (!c) return;
  const ex = await one(`SELECT id FROM m_modules WHERE course_id = $1 AND title = 'Kit Primeiro Cliente'`, [c.id]);
  if (ex) return;
  const p = await one(`SELECT id, price FROM products WHERE name = 'Kit Primeiro Cliente' ORDER BY id LIMIT 1`);
  if (!p) return;
  const mx = await one(`SELECT COALESCE(MAX(position),0)::int AS p FROM m_modules WHERE course_id = $1`, [c.id]);
  const [mod] = await q(`INSERT INTO m_modules (course_id, position, title, subtitle, cover_url, banner_url, product_id, unlock_url, unlock_price) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [c.id, mx.p + 1, "Kit Primeiro Cliente", "10 prompts de sites, 15 mensagens prontas e o guião de chamada", "/membros/img/poster-kit.jpg", "/membros/img/banner-kit.jpg", p.id, "https://checkout.codedropstudio.online/c/kit-primeiro-cliente-codigo-drop", p.price]);
  await q(`INSERT INTO m_lessons (module_id, position, title, body) VALUES ($1, 1, $2, $3)`, [mod.id, "Kit Primeiro Cliente (PDF)", KIT_BODY]);
}

async function getCourse() {
  const c = await one(`SELECT * FROM m_courses WHERE slug = $1`, [COURSE]);
  if (!c) throw Object.assign(new Error("Curso não encontrado."), { status: 404 });
  return c;
}

/* ---------------- sessões ---------------- */
function secret() {
  const base = process.env.SESSION_SECRET || (process.env.ADMIN_PASSWORD || "") + "|" + (process.env.DATABASE_URL || process.env.POSTGRES_URL || "");
  return crypto.createHash("sha256").update("membros:" + base).digest();
}
const sign = (p) => crypto.createHmac("sha256", secret()).update(p).digest("base64url");
const pwv = (hash) => crypto.createHash("sha256").update(String(hash)).digest("hex").slice(0, 10);
const secure = (req) => ((req.headers["x-forwarded-proto"] || "").includes("https") ? "; Secure" : "");

function makeCookie(req, name, payload) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const p = payload + "." + exp;
  return `${name}=${p}.${sign(p)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL}${secure(req)}`;
}
const killCookie = (name) => `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  const m = raw.split(/;\s*/).find((c) => c.startsWith(name + "="));
  if (!m) return null;
  const tok = m.slice(name.length + 1);
  const i = tok.lastIndexOf(".");
  if (i < 0) return null;
  const p = tok.slice(0, i), sig = tok.slice(i + 1);
  let exp;
  try { exp = sign(p); } catch { return null; }
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  const parts = p.split(".");
  if (Number(parts[parts.length - 1]) < Date.now() / 1000) return null;
  return parts.slice(0, -1);
}

async function currentMember(req) {
  const p = readCookie(req, MEMBER_COOKIE);
  if (!p) return null;
  const m = await one(`SELECT * FROM m_members WHERE id = $1`, [Number(p[0]) || 0]);
  if (!m || m.blocked || pwv(m.pw_hash) !== p[1]) return null;
  return m;
}
// Dono = entrou com a palavra-passe do painel (Adelmo Jorge)
async function isOwner(req) {
  const p = readCookie(req, ADMIN_COOKIE);
  if (p && p[0] === "admin") {
    const s = await getSettings();
    if (Number(p[1]) === Number(s.session_v || 1)) return true;
  }
  return false;
}
async function isAdmin(req) {
  if (await isOwner(req)) return true;
  return isMentor(await currentMember(req));
}
// Contas de aluno com poderes de mentor (e-mails em Definições)
async function isMentor(m) {
  if (!m) return false;
  if (m.role === "admin") return true;
  const c = await one(`SELECT config FROM m_courses WHERE slug = $1`, [COURSE]);
  const list = String(((c && c.config) || {}).mentor_emails || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
  return list.includes(String(m.email || "").toLowerCase());
}

/* ---------------- equipa ---------------- */
// admin = administrador da área de membros · suporte = cuida da comunidade · grupo = admin do grupo (como no WhatsApp)
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Único e-mail que os alunos recebem da área de membros
const MB_FROM = "membros@codedropstudio.online";
const ROLES = { admin: "Administrador", suporte: "Suporte", grupo: "Admin do grupo" };
async function roleOf(m) {
  if (!m) return "";
  if (ROLES[m.role]) return m.role;
  return (await isMentor(m)) ? "admin" : "";
}

/* ---------------- acessos ---------------- */
async function hasAccess(email, productId) {
  if (!email || !productId) return false;
  const o = await one(
    `SELECT id FROM orders WHERE lower(customer_email) = $1 AND status = 'paid' AND (product_id = $2 OR items @> $3::text::jsonb) LIMIT 1`,
    [email.toLowerCase(), productId, JSON.stringify([{ product_id: productId }])]);
  if (o) return true;
  const g = await one(`SELECT id FROM m_grants WHERE email = $1 AND product_id = $2 LIMIT 1`, [email.toLowerCase(), productId]);
  return !!g;
}

// Prova de compra para criar conta ou mudar a palavra-passe: n.º do pedido pago (no e-mail) ou código dado pelo admin
async function proofOk(email, code, productId) {
  const c = clean(code, 40).toUpperCase().replace(/\s+/g, "");
  if (!c) return false;
  const o = await one(
    `SELECT id FROM orders WHERE upper(id) = $1 AND lower(customer_email) = $2 AND status = 'paid' AND (product_id = $3 OR items @> $4::text::jsonb)`,
    [c, email, productId, JSON.stringify([{ product_id: productId }])]);
  if (o) return true;
  const g = await one(`SELECT id FROM m_grants WHERE email = $1 AND product_id = $2 AND upper(code) = $3`, [email, productId, c]);
  return !!g;
}

/* ---------------- utilidades ---------------- */
function ytId(input) {
  const s = String(input || "").trim();
  if (!s) return "";
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const h = u.hostname.replace(/^www\.|^m\./, "");
    if (h === "youtu.be") return (u.pathname.slice(1).split("/")[0] || "").slice(0, 11);
    if (h.endsWith("youtube.com") || h.endsWith("youtube-nocookie.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
      const m = u.pathname.match(/\/(embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[2];
    }
  } catch (_) {}
  return "";
}

function publicMember(m) {
  return m ? { id: m.id, name: m.name, email: m.email, avatar: m.avatar_url || "" } : null;
}

async function courseView(member, admin) {
  const c = await getCourse();
  const cfg = c.config || {};
  const email = member ? member.email : "";
  const role = await roleOf(member);
  const access = admin || role === "suporte" || (member ? await hasAccess(email, cfg.product_id) : false);
  const community = admin || !!role || (member ? await hasAccess(email, cfg.community_product_id) : false);
  const mods = await q(`SELECT * FROM m_modules WHERE course_id = $1 ORDER BY position, id`, [c.id]);
  const lessons = mods.length ? await q(`SELECT * FROM m_lessons WHERE module_id = ANY($1::int[]) ORDER BY position, id`, ["{" + mods.map((m) => m.id).join(",") + "}"]) : [];
  const done = member ? new Set((await q(`SELECT lesson_id FROM m_progress WHERE member_id = $1`, [member.id])).map((r) => r.lesson_id)) : new Set();
  const locked = {};
  for (const m of mods) if (Number(m.product_id) > 0 && !admin) locked[m.id] = !(member && (await hasAccess(member.email, Number(m.product_id))));
  // Bloqueado pelo mentor: os alunos veem o título, mas não o conteúdo
  const mlock = {};
  for (const m of mods) if (m.mentor_lock && !admin) mlock[m.id] = true;
  return {
    course: { title: c.title, tagline: cfg.tagline || "", hero_url: cfg.hero_url || "", community_checkout: cfg.community_checkout || "",
      community_price: Number(cfg.community_price) || 0, support_whatsapp: cfg.support_whatsapp || "",
      ...(admin ? { product_id: cfg.product_id || 0, community_product_id: cfg.community_product_id || 0, mentor_emails: cfg.mentor_emails || "" } : {}) },
    access, community, admin, role,
    modules: mods.map((m) => ({
      id: m.id, title: m.title, subtitle: m.subtitle, cover_url: m.cover_url, banner_url: m.banner_url, position: m.position,
      product_id: Number(m.product_id) || 0, locked: !!locked[m.id], unlock_url: m.unlock_url || "", unlock_price: Number(m.unlock_price) || 0,
      mentor_lock: !!m.mentor_lock, mlock: !!mlock[m.id],
      lessons: lessons.filter((l) => l.module_id === m.id).map((l) => ({
        id: l.id, title: l.title, position: l.position, duration: l.duration, has_video: !!l.youtube_id, done: done.has(l.id),
        mentor_lock: !!l.mentor_lock, mlock: !admin && !!(l.mentor_lock || mlock[m.id]),
        ...(access && !locked[m.id] && !mlock[m.id] && !(l.mentor_lock && !admin) ? { body: l.body, youtube_id: l.youtube_id } : {}),
      })),
    })),
  };
}

async function needAdmin(req) {
  if (!(await isAdmin(req))) throw Object.assign(new Error("Só o administrador pode fazer isto."), { status: 403 });
}

/* ---------------- handler ---------------- */
export default wrap(async (req, res) => {
  await setup();
  const qs = query(req);
  const a = qs.a;
  const ip = clientIp(req);

  if (a === "me" && req.method === "GET") {
    const member = await currentMember(req);
    const admin = await isAdmin(req);
    if (!member && !admin) return send(res, 200, { member: null, admin: false });
    const g = admin ? await getSettings() : null;
    return send(res, 200, { member: publicMember(member), admin_avatar: g ? g.mb_admin_avatar || "" : "", ...(await courseView(member, admin)) });
  }

  if ((a === "signup" || a === "reset") && req.method === "POST") {
    if (await limited("mb_proof:" + ip, 12, 3600)) return fail(res, 429, "Muitas tentativas seguidas. Espera um pouco e tenta outra vez.");
    await hit("mb_proof:" + ip);
    const b = await readJson(req);
    const email = clean(b.email, 160).toLowerCase();
    const name = clean(b.name, 80);
    const pw = String(b.password || "");
    if (!isEmail(email)) return fail(res, 400, "Escreve o e-mail que usaste na compra.");
    if (pw.length < 8) return fail(res, 400, "A palavra-passe tem de ter pelo menos 8 caracteres.");
    const c = await getCourse();
    if (!(await proofOk(email, b.code, (c.config || {}).product_id))) {
      return fail(res, 400, "Não encontrámos uma compra paga com esse e-mail e esse n.º de pedido. Confirma os dados no e-mail de confirmação (o pedido começa por MD-).");
    }
    const existing = await one(`SELECT * FROM m_members WHERE email = $1`, [email]);
    let m;
    if (existing) {
      if (existing.blocked) return fail(res, 403, "Este acesso está bloqueado. Fala com o suporte.");
      [m] = await q(`UPDATE m_members SET pw_hash = $1, name = COALESCE(NULLIF($2,''), name), last_login = now() WHERE id = $3 RETURNING *`, [hashPassword(pw), name, existing.id]);
    } else {
      if (a === "reset") return fail(res, 404, "Ainda não tens conta. Cria a tua conta primeiro.");
      if (name.length < 2) return fail(res, 400, "Escreve o teu nome.");
      [m] = await q(`INSERT INTO m_members (email, name, pw_hash, proof, last_login) VALUES ($1,$2,$3,$4, now()) RETURNING *`,
        [email, name, hashPassword(pw), clean(b.code, 40).toUpperCase()]);
    }
    await clearHits("mb_proof:" + ip);
    res.setHeader("Set-Cookie", makeCookie(req, MEMBER_COOKIE, m.id + "." + pwv(m.pw_hash)));
    return send(res, 200, { ok: true, member: publicMember(m) });
  }

  if (a === "login" && req.method === "POST") {
    if (await limited("mb_login:" + ip, 10, 900)) return fail(res, 429, "Muitas tentativas. Espera 15 minutos e tenta outra vez.");
    const b = await readJson(req);
    const email = clean(b.email, 160).toLowerCase();
    const m = await one(`SELECT * FROM m_members WHERE email = $1`, [email]);
    let ok = false;
    try { ok = !!m && passwordOk(String(b.password || ""), m.pw_hash); } catch (_) { ok = false; }
    if (!ok) { await hit("mb_login:" + ip); return fail(res, 401, "E-mail ou palavra-passe errados."); }
    if (m.blocked) return fail(res, 403, "Este acesso está bloqueado. Fala com o suporte.");
    await clearHits("mb_login:" + ip);
    await q(`UPDATE m_members SET last_login = now() WHERE id = $1`, [m.id]);
    res.setHeader("Set-Cookie", makeCookie(req, MEMBER_COOKIE, m.id + "." + pwv(m.pw_hash)));
    return send(res, 200, { ok: true, member: publicMember(m) });
  }

  if (a === "logout" && req.method === "POST") {
    res.setHeader("Set-Cookie", [killCookie(MEMBER_COOKIE), killCookie(ADMIN_COOKIE)]);
    return send(res, 200, { ok: true });
  }

  // Entrada do administrador: a mesma palavra-passe do painel MidasPay
  // Entrada direta a partir do painel MidasPay (link de uso único criado pela conta-dona)
  if (a === "sso" && req.method === "GET") {
    const s = await getSettings();
    const t = String(query(req).t || "");
    const ok = t && s.sso_hash && Number(s.sso_exp) > Date.now() && crypto.createHash("sha256").update(t).digest("hex") === s.sso_hash;
    if (!ok) { res.statusCode = 302; res.setHeader("Location", "/#/admin"); return res.end(); }
    await setSettings({ sso_hash: "", sso_exp: 0 });
    res.setHeader("Set-Cookie", makeCookie(req, ADMIN_COOKIE, "admin." + Number(s.session_v || 1)));
    res.statusCode = 302; res.setHeader("Location", "/?editar=1#/inicio"); return res.end();
  }
  if (a === "admin_login" && req.method === "POST") {
    if (await limited("mb_admin:" + ip, 8, 900)) return fail(res, 429, "Muitas tentativas. Espera 15 minutos.");
    const b = await readJson(req);
    const s = await getSettings();
    let ok = false;
    try { ok = passwordOk(String(b.password || ""), s.admin_pw_hash || ""); } catch (e) { return fail(res, 500, e.message); }
    if (!ok) { await hit("mb_admin:" + ip); return fail(res, 401, "Palavra-passe errada."); }
    await clearHits("mb_admin:" + ip);
    res.setHeader("Set-Cookie", makeCookie(req, ADMIN_COOKIE, "admin." + Number(s.session_v || 1)));
    return send(res, 200, { ok: true });
  }

  /* ----- teste A/B da página de links (público, só contadores anónimos) ----- */
  if (a === "ab_hit" || a === "ab_stats") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    if (!abReady) {
      await q(`CREATE TABLE IF NOT EXISTS m_ab (test TEXT NOT NULL, variant TEXT NOT NULL, ev TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (test, variant, ev))`);
      if (!process.env.MIDAS_TEST_PGLITE) await q(`ALTER TABLE m_ab ENABLE ROW LEVEL SECURITY`);
      abReady = true;
    }
    if (a === "ab_stats") return send(res, 200, { rows: await q(`SELECT variant, ev, n FROM m_ab WHERE test = 'bio' ORDER BY variant, ev`) });
    if (req.method !== "POST") return fail(res, 405, "Usa POST.");
    if (await limited("mb_ab:" + ip, 120, 3600)) return send(res, 200, { ok: false });
    await hit("mb_ab:" + ip);
    let b = {};
    try { b = JSON.parse((await readRaw(req)).toString("utf8") || "{}"); } catch (_) { b = {}; }
    const ev = ["view", "aula", "link"].includes(b.ev) ? b.ev : "";
    const ok = (v) => v === "a" || v === "b";
    if (!ev || !ok(b.foto) || !ok(b.logo)) return fail(res, 400, "Dados inválidos.");
    for (const v of ["foto-" + b.foto, "logo-" + b.logo, "combo-" + b.foto + b.logo]) {
      await q(`INSERT INTO m_ab (test, variant, ev, n) VALUES ('bio', $1, $2, 1) ON CONFLICT (test, variant, ev) DO UPDATE SET n = m_ab.n + 1`, [v, ev]);
    }
    return send(res, 200, { ok: true });
  }
  /* ----- a partir daqui é preciso sessão ----- */
  const member = await currentMember(req);
  const admin = await isAdmin(req);
  if (!member && !admin) return fail(res, 401, "Sessão terminada. Entra novamente.");

  if (a === "progress" && req.method === "POST") {
    if (!member) return send(res, 200, { ok: true });
    const b = await readJson(req);
    const id = Number(b.lesson_id) || 0;
    if (b.done) await q(`INSERT INTO m_progress (member_id, lesson_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [member.id, id]);
    else await q(`DELETE FROM m_progress WHERE member_id = $1 AND lesson_id = $2`, [member.id, id]);
    return send(res, 200, { ok: true });
  }

  if (a === "profile" && req.method === "POST") {
    if (!member) return fail(res, 400, "Entra como aluno para mudar o perfil.");
    const b = await readJson(req);
    const name = clean(b.name, 80);
    let m = member;
    if (name.length >= 2) [m] = await q(`UPDATE m_members SET name = $1 WHERE id = $2 RETURNING *`, [name, member.id]);
    if (b.new_password) {
      let ok = false;
      try { ok = passwordOk(String(b.password || ""), member.pw_hash); } catch (_) {}
      if (!ok) return fail(res, 400, "A palavra-passe atual não está certa.");
      if (String(b.new_password).length < 8) return fail(res, 400, "A nova palavra-passe tem de ter pelo menos 8 caracteres.");
      [m] = await q(`UPDATE m_members SET pw_hash = $1 WHERE id = $2 RETURNING *`, [hashPassword(String(b.new_password)), member.id]);
      res.setHeader("Set-Cookie", makeCookie(req, MEMBER_COOKIE, m.id + "." + pwv(m.pw_hash)));
    }
    return send(res, 200, { ok: true, member: publicMember(m) });
  }

  /* ----- comunidade (chat de grupo ao estilo WhatsApp) ----- */
  if (a === "chat" || a.startsWith("chat_")) {
    const c = await getCourse();
    const cfg = c.config || {};
    const owner = await isOwner(req);
    const role = owner ? "dono" : await roleOf(member);
    const allowed = owner || !!role || (member && (await hasAccess(member.email, cfg.community_product_id)));
    if (!allowed) return fail(res, 402, "A comunidade é um acesso à parte.");
    if (!owner && member && member.chat_banned && !role) return fail(res, 403, "Foste removido do grupo por um administrador. Se achas que foi engano, fala com o suporte.");
    const mentors = String(cfg.mentor_emails || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
    return handleChat(a, req, res, { member: owner ? null : member, owner, role, mentors, course: c, qs });
  }

  /* ----- produtos extra (order bumps, upsells e outros do Código Drop) ----- */
  if (a === "products" && req.method === "GET") {
    const c = await getCourse();
    const cfg = c.config || {};
    const cks = await q(`SELECT id, slug, product_id, config FROM checkouts WHERE active AND slug ~ '(^|-)codigo-drop$' ORDER BY id`);
    const ids = new Set();
    for (const k of cks) {
      ids.add(Number(k.product_id));
      const kc = k.config || {};
      for (const x of Array.isArray(kc.bumps) ? kc.bumps : []) if (x.active !== false) ids.add(Number(x.product_id));
      for (const f of ["upsell_product_id", "downsell_product_id"]) if (Number(kc[f])) ids.add(Number(kc[f]));
    }
    ids.delete(Number(cfg.product_id) || 0); ids.delete(0); ids.delete(NaN);
    const list = ids.size ? await q(`SELECT id, name, description, price, image_url, delivery_url, delivery_note FROM products WHERE active AND id = ANY($1::int[]) ORDER BY id`, ["{" + [...ids].join(",") + "}"]) : [];
    const mods = await q(`SELECT id, product_id FROM m_modules WHERE course_id = $1 AND product_id > 0`, [c.id]);
    const out = [];
    for (const p of list) {
      const owned = admin || (member ? await hasAccess(member.email, p.id) : false);
      const ck = cks.find((k) => Number(k.product_id) === p.id) || (await one(`SELECT slug FROM checkouts WHERE active AND product_id = $1 ORDER BY id LIMIT 1`, [p.id]));
      const mod = mods.find((m) => Number(m.product_id) === p.id);
      const isCom = p.id === Number(cfg.community_product_id);
      out.push({
        id: p.id, name: p.name, description: p.description || "", price: p.price, image_url: p.image_url || "", owned,
        checkout: ck ? "https://checkout.codedropstudio.online/c/" + ck.slug : "",
        open: isCom ? "#/comunidade" : mod ? "#/modulo/" + mod.id : "",
        ...(owned ? { url: p.delivery_url || "", note: p.delivery_note || "" } : {}),
      });
    }
    return send(res, 200, { products: out });
  }

  /* ----- administração (modo editor) ----- */
  // Bloquear/desbloquear vários módulos e aulas de uma vez (só admin): { modules: {id: true|false}, lessons: {id: true|false} }
  if (a === "lock_bulk" && req.method === "POST") {
    await needAdmin(req);
    const c = await getCourse();
    const b = await readJson(req);
    let n = 0;
    for (const [id, v] of Object.entries(b.modules || {})) n += (await q(`UPDATE m_modules SET mentor_lock = $1 WHERE id = $2 AND course_id = $3 RETURNING id`, [!!v, Number(id) || 0, c.id])).length;
    for (const [id, v] of Object.entries(b.lessons || {})) n += (await q(`UPDATE m_lessons SET mentor_lock = $1 WHERE id = $2 AND module_id IN (SELECT id FROM m_modules WHERE course_id = $3) RETURNING id`, [!!v, Number(id) || 0, c.id])).length;
    return send(res, 200, { ok: true, updated: n });
  }
  if (a === "module_save" && req.method === "POST") {
    await needAdmin(req);
    const c = await getCourse();
    const b = await readJson(req);
    const title = clean(b.title, 120);
    if (title.length < 2) return fail(res, 400, "Escreve o título do módulo.");
    const vals = [title, clean(b.subtitle, 200), safeUrl(b.cover_url), safeUrl(b.banner_url), b.mentor_lock === "1" || b.mentor_lock === true];
    if (b.id) {
      await q(`UPDATE m_modules SET title=$1, subtitle=$2, cover_url=$3, banner_url=$4, mentor_lock=$5 WHERE id=$6 AND course_id=$7`, [...vals, Number(b.id), c.id]);
      if ("product_id" in b) await q(`UPDATE m_modules SET product_id=$1, unlock_url=$2, unlock_price=$3 WHERE id=$4 AND course_id=$5`, [Math.max(0, Number(b.product_id) || 0), safeUrl(b.unlock_url), Math.max(0, Math.round(Number(b.unlock_price) || 0)), Number(b.id), c.id]);
    } else {
      const mx = await one(`SELECT COALESCE(MAX(position),0)::int AS p FROM m_modules WHERE course_id=$1`, [c.id]);
      await q(`INSERT INTO m_modules (course_id, position, title, subtitle, cover_url, banner_url, mentor_lock, product_id, unlock_url, unlock_price) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [c.id, mx.p + 1, ...vals, Math.max(0, Number(b.product_id) || 0), safeUrl(b.unlock_url), Math.max(0, Math.round(Number(b.unlock_price) || 0))]);
    }
    return send(res, 200, await courseView(member, true));
  }
  if (a === "module_del" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    await q(`DELETE FROM m_modules WHERE id = $1`, [Number(b.id) || 0]);
    return send(res, 200, await courseView(member, true));
  }
  if (a === "lesson_save" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    const title = clean(b.title, 160);
    if (title.length < 2) return fail(res, 400, "Escreve o título da aula.");
    const yt = String(b.youtube || "").trim();
    const vid = ytId(yt);
    if (yt && !vid) return fail(res, 400, "Esse link do YouTube não é válido. Copia o link do vídeo (youtube.com/watch… ou youtu.be/…).");
    const body = String(b.body || "").slice(0, 20000);
    const dur = clean(b.duration, 12);
    const ml = b.mentor_lock === "1" || b.mentor_lock === true;
    if (b.id) {
      await q(`UPDATE m_lessons SET title=$1, body=$2, youtube_id=$3, duration=$4, mentor_lock=$5 WHERE id=$6`, [title, body, vid, dur, ml, Number(b.id)]);
    } else {
      const mod = await one(`SELECT id FROM m_modules WHERE id = $1`, [Number(b.module_id) || 0]);
      if (!mod) return fail(res, 400, "Escolhe o módulo.");
      const mx = await one(`SELECT COALESCE(MAX(position),0)::int AS p FROM m_lessons WHERE module_id=$1`, [mod.id]);
      await q(`INSERT INTO m_lessons (module_id, position, title, body, youtube_id, duration, mentor_lock) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [mod.id, mx.p + 1, title, body, vid, dur, ml]);
    }
    return send(res, 200, await courseView(member, true));
  }
  if (a === "lesson_del" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    await q(`DELETE FROM m_lessons WHERE id = $1`, [Number(b.id) || 0]);
    return send(res, 200, await courseView(member, true));
  }
  if (a === "move" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    const dir = b.dir === "up" ? -1 : 1;
    const table = b.kind === "module" ? "m_modules" : "m_lessons";
    const parent = b.kind === "module" ? "course_id" : "module_id";
    const row = await one(`SELECT id, ${parent} AS parent FROM ${table} WHERE id = $1`, [Number(b.id) || 0]);
    if (row) {
      const list = await q(`SELECT id FROM ${table} WHERE ${parent} = $1 ORDER BY position, id`, [row.parent]);
      const ids = list.map((r) => r.id);
      const i = ids.indexOf(row.id), j = i + dir;
      if (j >= 0 && j < ids.length) { [ids[i], ids[j]] = [ids[j], ids[i]]; }
      for (let k = 0; k < ids.length; k++) await q(`UPDATE ${table} SET position = $1 WHERE id = $2`, [k + 1, ids[k]]);
    }
    return send(res, 200, await courseView(member, true));
  }
  if (a === "course_save" && req.method === "POST") {
    await needAdmin(req);
    const c = await getCourse();
    const b = await readJson(req);
    const cfg = { ...(c.config || {}) };
    if ("tagline" in b) cfg.tagline = clean(b.tagline, 300);
    if ("hero_url" in b) cfg.hero_url = safeUrl(b.hero_url);
    if ("community_checkout" in b) cfg.community_checkout = safeUrl(b.community_checkout);
    if ("community_price" in b) cfg.community_price = Math.max(0, Math.round(Number(b.community_price) || 0));
    if ("support_whatsapp" in b) cfg.support_whatsapp = String(b.support_whatsapp || "").replace(/\D/g, "").slice(0, 15);
    if ("product_id" in b) cfg.product_id = Number(b.product_id) || 0;
    if ("community_product_id" in b) cfg.community_product_id = Number(b.community_product_id) || 0;
    if ("mentor_emails" in b) cfg.mentor_emails = String(b.mentor_emails || "").toLowerCase().split(/[\s,;]+/).filter((e) => isEmail(e)).slice(0, 10).join(", ");
    const title = clean(b.title, 120) || c.title;
    await q(`UPDATE m_courses SET title = $1, config = $2::text::jsonb WHERE id = $3`, [title, JSON.stringify(cfg), c.id]);
    return send(res, 200, await courseView(member, true));
  }
  /* ----- equipa (administradores, suporte e admins do grupo) ----- */
  if (a === "team" && req.method === "GET") {
    await needAdmin(req);
    const c = await getCourse();
    const mentors = String((c.config || {}).mentor_emails || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
    const rows = await q(`SELECT id, name, email, role, avatar_url, last_login, pw_hash LIKE 's1:%' AS active FROM m_members WHERE role <> '' OR email = ANY($1::text[]) ORDER BY created_at`, ["{" + mentors.map((e) => '"' + e.replace(/"/g, "") + '"').join(",") + "}"]);
    return send(res, 200, { team: rows.map((r) => ({ ...r, role: r.role || "admin", via_mentor: !r.role })), roles: ROLES });
  }
  if (a === "team_add" && req.method === "POST") {
    await needAdmin(req);
    if (await limited("mb_team:" + ip, 30, 3600)) return fail(res, 429, "Muitos convites seguidos. Espera um pouco.");
    await hit("mb_team:" + ip);
    const b = await readJson(req);
    const email = clean(b.email, 160).toLowerCase(), name = clean(b.name, 80), role = String(b.role || "");
    if (!isEmail(email)) return fail(res, 400, "Escreve um e-mail válido.");
    if (!ROLES[role]) return fail(res, 400, "Escolhe a função.");
    if (role === "admin" && !(await isOwner(req))) return fail(res, 403, "Só o dono pode criar administradores.");
    const c = await getCourse();
    const cfg = c.config || {};
    let m = await one(`SELECT * FROM m_members WHERE email = $1`, [email]);
    if (m) [m] = await q(`UPDATE m_members SET role = $1, chat_banned = false, blocked = false WHERE id = $2 RETURNING *`, [role, m.id]);
    else {
      if (name.length < 2) return fail(res, 400, "Escreve o nome da pessoa.");
      // Conta sem palavra-passe: a pessoa cria a sua com o código do convite
      [m] = await q(`INSERT INTO m_members (email, name, pw_hash, proof, role) VALUES ($1,$2,$3,'convite',$4) RETURNING *`, [email, name, "!convite:" + rid(8), role]);
    }
    let code = "";
    const active = String(m.pw_hash || "").startsWith("s1:");
    if (!active) {
      code = "EQ-" + rid(4).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6).padEnd(6, "8");
      await q(`INSERT INTO m_grants (email, product_id, code, note) VALUES ($1,$2,$3,$4)`, [email, cfg.product_id || 0, code, "Equipa: " + ROLES[role]]);
    }
    const site = siteUrl(req);
    const link = active ? site + "/aluno" : site + "/criar-conta?email=" + encodeURIComponent(email) + "&pedido=" + encodeURIComponent(code);
    let mail = { skipped: true };
    if (b.send !== false) {
      const first = (m.name || name).split(" ")[0];
      const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1a1a1a">
<p style="font-size:13px;color:#0E7A58;font-weight:700;margin:0 0 6px">Equipa Código Drop</p>
<h1 style="font-size:24px;margin:0 0 12px">Olá ${esc(first)}, foste adicionado à equipa</h1>
<p style="font-size:15px;line-height:1.6;color:#444">O Adelmo Jorge adicionou-te à área de membros do Código Drop como <b>${esc(ROLES[role])}</b>.</p>
<p style="font-size:15px;line-height:1.6;color:#444">${active ? "Entra com o teu e-mail e a tua palavra-passe de sempre." : `Cria a tua palavra-passe com este e-mail (<b>${esc(email)}</b>) e o código <b>${esc(code)}</b>.`}</p>
<p style="margin:22px 0"><a href="${esc(link)}" style="background:#06cf9c;color:#03140c;text-decoration:none;font-weight:800;padding:13px 20px;border-radius:10px;display:inline-block">${active ? "Entrar na área de membros" : "Criar a minha conta"}</a></p></div>`;
      mail = await sendEmail({ to: email, subject: "Foste adicionado à equipa do Código Drop", html, fromName: "Código Drop", fromAddr: MB_FROM }).catch((e) => ({ error: e.message }));
    }
    return send(res, 200, { ok: true, id: m.id, code, link, active, email_sent: !!(mail && (mail.id || mail.ok)) && !mail.skipped });
  }
  if (a === "team_role" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    const role = String(b.role || "");
    if (role && !ROLES[role]) return fail(res, 400, "Função inválida.");
    const t = await one(`SELECT id, role FROM m_members WHERE id = $1`, [Number(b.id) || 0]);
    if (!t) return fail(res, 404, "Pessoa não encontrada.");
    if ((role === "admin" || t.role === "admin") && !(await isOwner(req))) return fail(res, 403, "Só o dono pode mudar administradores.");
    if (member && member.id === t.id) return fail(res, 400, "Não podes mudar a tua própria função.");
    await q(`UPDATE m_members SET role = $1 WHERE id = $2`, [role, t.id]);
    return send(res, 200, { ok: true });
  }

  if (a === "members" && req.method === "GET") {
    await needAdmin(req);
    const c = await getCourse();
    const cfg = c.config || {};
    const rows = await q(`SELECT m.id, m.email, m.name, m.blocked, m.last_login, m.created_at, m.role, m.chat_banned,
      (SELECT COUNT(*)::int FROM m_progress p WHERE p.member_id = m.id) AS done FROM m_members m ORDER BY m.created_at DESC LIMIT 500`);
    const grants = await q(`SELECT id, email, product_id, code, note, created_at FROM m_grants ORDER BY created_at DESC LIMIT 300`);
    const buyers = await q(`SELECT DISTINCT ON (lower(customer_email)) lower(customer_email) AS email, customer_name AS name, id AS order_id, paid_at
      FROM orders WHERE status = 'paid' AND customer_email <> '' AND (product_id = $1 OR items @> $2::text::jsonb)
      ORDER BY lower(customer_email), paid_at DESC LIMIT 500`, [cfg.product_id || 0, JSON.stringify([{ product_id: cfg.product_id || 0 }])]);
    const prods = await q(`SELECT id, name, price FROM products ORDER BY id`);
    const total = await one(`SELECT COUNT(*)::int AS n FROM m_lessons l JOIN m_modules mo ON mo.id = l.module_id WHERE mo.course_id = $1`, [c.id]);
    const withCom = new Set();
    for (const r of rows) if (await hasAccess(r.email, cfg.community_product_id)) withCom.add(r.id);
    return send(res, 200, {
      members: rows.map((r) => ({ ...r, community: withCom.has(r.id) })),
      grants, buyers, products: prods, lessons_total: total ? total.n : 0,
      product_id: cfg.product_id || 0, community_product_id: cfg.community_product_id || 0,
    });
  }
  if (a === "grant" && req.method === "POST") {
    await needAdmin(req);
    const c = await getCourse();
    const cfg = c.config || {};
    const b = await readJson(req);
    const email = clean(b.email, 160).toLowerCase();
    if (!isEmail(email)) return fail(res, 400, "Escreve um e-mail válido.");
    const pid = b.what === "comunidade" ? cfg.community_product_id : cfg.product_id;
    const code = "AC-" + rid(4).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6).padEnd(6, "7");
    await q(`INSERT INTO m_grants (email, product_id, code, note) VALUES ($1,$2,$3,$4)`, [email, pid, code, clean(b.note, 200)]);
    return send(res, 200, { ok: true, code, email });
  }
  if (a === "grant_del" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    await q(`DELETE FROM m_grants WHERE id = $1`, [Number(b.id) || 0]);
    return send(res, 200, { ok: true });
  }
  if (a === "member_block" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    await q(`UPDATE m_members SET blocked = $1 WHERE id = $2`, [!!b.blocked, Number(b.id) || 0]);
    return send(res, 200, { ok: true });
  }
  if (a === "member_del" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    const m = await one(`SELECT id, email FROM m_members WHERE id = $1`, [Number(b.id) || 0]);
    if (!m) return fail(res, 404, "Aluno não encontrado.");
    if (member && member.id === m.id) return fail(res, 400, "Não podes apagar a tua própria conta.");
    await q(`DELETE FROM m_grants WHERE email = $1`, [String(m.email).toLowerCase()]);
    await q(`DELETE FROM m_members WHERE id = $1`, [m.id]);
    return send(res, 200, { ok: true });
  }
  // Pré-visualização: envia o e-mail de acesso que o aluno recebe após pagar (pedido fictício, nada fica gravado)
  if (a === "preview_access_email" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    const to = clean(b.to, 160).toLowerCase();
    if (!isEmail(to)) return fail(res, 400, "E-mail inválido.");
    const c = await getCourse();
    const pid = Number((c.config || {}).product_id) || 0;
    const products = await q(`SELECT id, name, price, delivery, delivery_url, delivery_note FROM products WHERE id = $1`, [pid]);
    if (!products.length) return fail(res, 404, "Produto do curso não encontrado.");
    const now = new Date().toISOString();
    const order = { id: "MD-EXEMPLO", token: rid(18), customer_name: clean(b.name, 80) || "Adelmo Jorge", customer_email: to, customer_phone: "", total: products[0].price, items: [{ product_id: pid, name: products[0].name, price: products[0].price, bump: false }], status: "paid", created_at: now, paid_at: now };
    const r = await sendEmail({ to, ...accessEmail({ site: "https://checkout.codedropstudio.online", order, products, brand: { from: MB_FROM, name: "Código Drop", logo: "https://membros.codedropstudio.online/membros/img/avatar-codedrop.png", banner: "https://membros.codedropstudio.online/membros/img/email-capa-codedrop.png", site: "https://membros.codedropstudio.online", support: (await getSettings()).support_whatsapp ? "https://wa.me/" + String((await getSettings()).support_whatsapp).replace(/\D/g, "") : "", color: "#040806", accent: "#48F1AC", ink: "#04130c" } }) });
    if (r && r.skipped) return fail(res, 400, "O envio de e-mails não está configurado.");
    if (r && r.ok === false) return fail(res, 502, r.error || "O e-mail não foi enviado.");
    return send(res, 200, { ok: true });
  }
  // Foto de perfil (aluno, ou o mentor quando entra como administrador). Corpo = imagem já reduzida no navegador.
  if (a === "avatar" && req.method === "POST") {
    const member = await currentMember(req);
    const admin = !member && (await isAdmin(req));
    if (!member && !admin) return fail(res, 401, "Entra na tua conta.");
    if (await limited("mb_avatar:" + (member ? member.id : "admin"), 20, 3600)) return fail(res, 429, "Muitas mudanças de foto seguidas. Espera um pouco.");
    await hit("mb_avatar:" + (member ? member.id : "admin"));
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    let url = "";
    if (mime !== "application/json") {
      if (!IMG_TYPES[mime]) return fail(res, 415, "Envia uma imagem JPG, PNG ou WebP.");
      const data = await readRaw(req);
      if (data.length < 100) return fail(res, 400, "Imagem vazia.");
      if (data.length > 600 * 1024) return fail(res, 413, "A foto é demasiado grande. Escolhe outra.");
      const id = "pub_" + rid(12);
      await q(`INSERT INTO files (id, mime, data, size) VALUES ($1,$2,$3,$4)`, [id, mime, data.toString("base64"), data.length]);
      url = "/api/p?a=file&id=" + id;
    }
    // Apaga a foto anterior para não acumular ficheiros
    const old = member ? member.avatar_url : (await getSettings()).mb_admin_avatar;
    const oldId = String(old || "").match(/id=(pub_[\w-]+)/);
    if (oldId) await q(`DELETE FROM files WHERE id = $1`, [oldId[1]]).catch(() => {});
    if (member) { const [m] = await q(`UPDATE m_members SET avatar_url = $1 WHERE id = $2 RETURNING *`, [url, member.id]); return send(res, 200, { ok: true, avatar: url, member: publicMember(m) }); }
    await setSettings({ mb_admin_avatar: url });
    return send(res, 200, { ok: true, avatar: url });
  }
  // Lembrete para quem pagou o curso e ainda não criou conta (link da área de membros oficial)
  if (a === "remind_pending" && req.method === "POST") {
    await needAdmin(req);
    const b = await readJson(req);
    const c = await getCourse();
    const cfg = c.config || {};
    const pid = Number(cfg.product_id) || 0;
    const buyers = await q(`SELECT DISTINCT ON (lower(customer_email)) lower(customer_email) AS email, customer_name AS name, id AS order_id
      FROM orders WHERE status = 'paid' AND customer_email <> '' AND (product_id = $1 OR items @> $2::text::jsonb)
      ORDER BY lower(customer_email), paid_at DESC`, [pid, JSON.stringify([{ product_id: pid }])]);
    const have = new Set((await q(`SELECT email FROM m_members`)).map((r) => String(r.email).toLowerCase()));
    const pending = buyers.filter((x) => !have.has(x.email) && isEmail(x.email));
    const site = "https://membros.codedropstudio.online";
    const e = (t) => String(t || "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
    const build = (x) => {
      const first = String(x.name || "").trim().split(/\s+/)[0] || "Olá";
      const link = site + "/criar-conta?email=" + encodeURIComponent(x.email) + "&pedido=" + encodeURIComponent(x.order_id);
      const wa = cfg.support_whatsapp ? "https://wa.me/" + cfg.support_whatsapp : "";
      const subject = first + ", o teu acesso ao Código Drop está à tua espera";
      const html = `<div style="background:#040806;padding:28px 12px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:520px;margin:0 auto;background:#0c1611;border:1px solid #1d2e26;border-radius:16px;padding:28px 24px;color:#EEF5F1">` +
        `<div style="font-weight:800;font-size:18px;margin-bottom:22px">CÓDIGO <span style="color:#48F1AC">DROP</span></div>` +
        `<p style="font-size:16px;margin:0 0 14px">Olá ${e(first)},</p>` +
        `<p style="font-size:15px;line-height:1.6;color:#c9d6cf;margin:0 0 14px">O teu pagamento do <b style="color:#fff">Código Drop</b> foi confirmado, mas ainda não criaste a tua conta na área de membros. É lá que estão todas as aulas.</p>` +
        `<p style="font-size:15px;line-height:1.6;color:#c9d6cf;margin:0 0 22px">Leva menos de 1 minuto: o teu e-mail e o n.º do pedido (<b style="color:#fff">${e(x.order_id)}</b>) já vão preenchidos. Só tens de escrever o teu nome e escolher uma palavra-passe.</p>` +
        `<p style="text-align:center;margin:0 0 22px"><a href="${e(link)}" style="display:inline-block;background:#48F1AC;color:#03140c;text-decoration:none;font-weight:800;font-size:16px;padding:15px 26px;border-radius:12px">Criar a minha conta</a></p>` +
        `<p style="font-size:14px;line-height:1.6;color:#97aaa1;margin:0 0 10px">Depois disso, entras sempre em <a href="${site}" style="color:#48F1AC">membros.codedropstudio.online</a> com o teu e-mail e a tua palavra-passe. Também podes instalar a área de membros como app no telemóvel.</p>` +
        (wa ? `<p style="font-size:14px;line-height:1.6;color:#97aaa1;margin:0 0 10px">Alguma dúvida? <a href="${e(wa)}" style="color:#48F1AC">Fala connosco no WhatsApp</a>.</p>` : "") +
        `<p style="font-size:15px;margin:22px 0 0">Até já,<br><b>Adelmo Jorge</b> · Código Drop</p></div></div>`;
      const text = `Olá ${first},\n\nO teu pagamento do Código Drop foi confirmado, mas ainda não criaste a tua conta na área de membros.\n\nCria a tua conta aqui (o e-mail e o n.º do pedido ${x.order_id} já vão preenchidos):\n${link}\n\nDepois entras sempre em membros.codedropstudio.online.\n\nAté já,\nAdelmo Jorge · Código Drop`;
      return { subject, html, text };
    };
    if (b.dry) return send(res, 200, { count: pending.length, preview: pending.length ? build(pending[0]) : null, to: pending.map((x) => x.email) });
    const results = [];
    for (const x of pending) {
      const m = build(x);
      let r;
      try { r = await sendEmail({ to: x.email, ...m, fromName: "Código Drop" }); } catch (err) { r = { ok: false, error: err.message }; }
      results.push({ email: x.email, ok: !!(r && r.ok !== false && !r.skipped), error: r && (r.error || (r.skipped ? "envio de e-mails não configurado" : "")) });
    }
    return send(res, 200, { count: pending.length, sent: results.filter((r) => r.ok).length, results });
  }
  if (a === "upload" && req.method === "POST") {
    await needAdmin(req);
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (!IMG_TYPES[mime]) return fail(res, 415, "Envia uma imagem JPG, PNG ou WebP.");
    const data = await readRaw(req);
    if (data.length < 100) return fail(res, 400, "Imagem vazia.");
    const id = "pub_" + rid(12);
    await q(`INSERT INTO files (id, mime, data, size) VALUES ($1,$2,$3,$4)`, [id, mime, data.toString("base64"), data.length]);
    return send(res, 200, { ok: true, url: "/api/p?a=file&id=" + id });
  }

  return fail(res, 404, "Ação desconhecida.");
});
