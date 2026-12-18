// Área do aluno MidasPay (/aluno): todos os produtos comprados, num só sítio.
// Conta de aluno = a mesma da área Código Drop (tabela m_members e cookie mb_s), por isso quem já tem conta lá entra aqui.
import crypto from "node:crypto";
import { q, one, limited, hit, clearHits } from "./_lib/db.js";
import { clientIp, hashPassword, passwordOk } from "./_lib/auth.js";
import { send, fail, readJson, query, clean, isEmail, wrap } from "./_lib/util.js";
import { courseForProduct, courseTree, hasAccess } from "./_lib/courses.js";

const MEMBER_COOKIE = "mb_s";
const TTL = 60 * 60 * 24 * 30;

function secret() {
  const base = process.env.SESSION_SECRET || (process.env.ADMIN_PASSWORD || "") + "|" + (process.env.DATABASE_URL || process.env.POSTGRES_URL || "");
  return crypto.createHash("sha256").update("membros:" + base).digest();
}
const sign = (p) => crypto.createHmac("sha256", secret()).update(p).digest("base64url");
const pwv = (hash) => crypto.createHash("sha256").update(String(hash)).digest("hex").slice(0, 10);
const secure = (req) => ((req.headers["x-forwarded-proto"] || "").includes("https") ? "; Secure" : "");
function makeCookie(req, m) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const p = m.id + "." + pwv(m.pw_hash) + "." + exp;
  return `${MEMBER_COOKIE}=${p}.${sign(p)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL}${secure(req)}`;
}
const killCookie = () => `${MEMBER_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

async function currentMember(req) {
  const raw = req.headers.cookie || "";
  const c = raw.split(/;\s*/).find((x) => x.startsWith(MEMBER_COOKIE + "="));
  if (!c) return null;
  const tok = c.slice(MEMBER_COOKIE.length + 1);
  const i = tok.lastIndexOf(".");
  if (i < 0) return null;
  const p = tok.slice(0, i), sig = tok.slice(i + 1);
  const exp = sign(p);
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  const parts = p.split(".");
  if (Number(parts[2]) < Date.now() / 1000) return null;
  const m = await one(`SELECT * FROM m_members WHERE id = $1`, [Number(parts[0]) || 0]);
  if (!m || m.blocked || pwv(m.pw_hash) !== parts[1]) return null;
  return m;
}

// Prova de compra: n.º de um pedido pago com este e-mail, ou um código de acesso dado pelo produtor
async function proofOk(email, code) {
  const c = clean(code, 40).toUpperCase().replace(/\s+/g, "");
  if (!c) return false;
  const o = await one(`SELECT id FROM orders WHERE upper(id) = $1 AND lower(customer_email) = $2 AND status = 'paid'`, [c, email]);
  if (o) return true;
  const g = await one(`SELECT id FROM m_grants WHERE email = $1 AND upper(code) = $2`, [email, c]);
  return !!g;
}

async function library(email) {
  const e = email.toLowerCase();
  const ids = new Set();
  const orders = await q(`SELECT product_id, items FROM orders WHERE lower(customer_email) = $1 AND status = 'paid'`, [e]);
  for (const o of orders) { if (o.product_id) ids.add(o.product_id); for (const it of o.items || []) if (it.product_id) ids.add(Number(it.product_id)); }
  for (const g of await q(`SELECT product_id FROM m_grants WHERE email = $1`, [e])) ids.add(g.product_id);
  if (!ids.size) return [];
  const prods = await q(`SELECT p.id, p.name, p.description, p.image_url, p.type, p.delivery, p.delivery_url, p.delivery_note, p.producer_id,
      COALESCE(NULLIF(pr.business_name,''), pr.name) AS producer_name, pr.settings->>'support_whatsapp' AS pr_whatsapp
    FROM products p LEFT JOIN producers pr ON pr.id = p.producer_id WHERE p.id = ANY($1::int[]) ORDER BY p.id`, ["{" + [...ids].join(",") + "}"]);
  const out = [];
  for (const p of prods) {
    const c = await courseForProduct(p.id);
    let lessons = 0, done = 0;
    if (c) {
      const r = await one(`SELECT COUNT(l.id)::int AS n,
          COUNT(pr.lesson_id) FILTER (WHERE pr.member_id = (SELECT id FROM m_members WHERE email = $2))::int AS d
        FROM m_lessons l JOIN m_modules m ON m.id = l.module_id LEFT JOIN m_progress pr ON pr.lesson_id = l.id AND pr.member_id = (SELECT id FROM m_members WHERE email = $2)
        WHERE m.course_id = $1`, [c.id, e]);
      lessons = r.n; done = r.d;
    }
    out.push({
      id: p.id, name: p.name, description: p.description, image_url: p.image_url, type: p.type, producer: p.producer_name,
      kind: c && lessons ? "course" : p.delivery_url ? "link" : "note",
      link: p.delivery_url || "", note: p.delivery_note || "", hero_url: c ? (c.config || {}).hero_url || "" : "",
      lessons, done, whatsapp: p.pr_whatsapp || "",
    });
  }
  return out;
}

export default wrap(async (req, res) => {
  const qs = query(req);
  const a = qs.a;
  const ip = clientIp(req);

  if (a === "me" && req.method === "GET") {
    const m = await currentMember(req);
    if (!m) return send(res, 200, { member: null });
    return send(res, 200, { member: { id: m.id, name: m.name, email: m.email }, library: await library(m.email) });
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
    if (!(await proofOk(email, b.code))) return fail(res, 400, "Não encontrámos uma compra paga com esse e-mail e esse n.º de pedido. Confirma os dados no e-mail de confirmação (o pedido começa por MD-).");
    const existing = await one(`SELECT * FROM m_members WHERE email = $1`, [email]);
    let m;
    if (existing) {
      if (existing.blocked) return fail(res, 403, "Este acesso está bloqueado. Fala com o suporte.");
      [m] = await q(`UPDATE m_members SET pw_hash = $1, name = COALESCE(NULLIF($2,''), name), last_login = now() WHERE id = $3 RETURNING *`, [hashPassword(pw), name, existing.id]);
    } else {
      if (name.length < 2) return fail(res, 400, "Escreve o teu nome.");
      [m] = await q(`INSERT INTO m_members (email, name, pw_hash, proof, last_login) VALUES ($1,$2,$3,$4, now()) RETURNING *`, [email, name, hashPassword(pw), clean(b.code, 40).toUpperCase()]);
    }
    await clearHits("mb_proof:" + ip);
    res.setHeader("Set-Cookie", makeCookie(req, m));
    return send(res, 200, { ok: true });
  }

  if (a === "check" && req.method === "POST") {
    // Diz se o e-mail já tem conta (para mostrar "entrar" ou "criar conta")
    if (await limited("mb_check:" + ip, 30, 3600)) return send(res, 200, { exists: false });
    await hit("mb_check:" + ip);
    const b = await readJson(req);
    const m = await one(`SELECT id FROM m_members WHERE email = $1`, [clean(b.email, 160).toLowerCase()]);
    return send(res, 200, { exists: !!m });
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
    res.setHeader("Set-Cookie", makeCookie(req, m));
    return send(res, 200, { ok: true });
  }

  if (a === "logout" && req.method === "POST") {
    res.setHeader("Set-Cookie", killCookie());
    return send(res, 200, { ok: true });
  }

  const m = await currentMember(req);
  if (!m) return fail(res, 401, "Sessão terminada. Entra novamente.");

  if (a === "course" && req.method === "GET") {
    const pid = Number(qs.product) || 0;
    if (!(await hasAccess(m.email, pid))) return fail(res, 403, "Não tens acesso a este produto com este e-mail.");
    const c = await courseForProduct(pid);
    if (!c) return fail(res, 404, "Este produto ainda não tem aulas.");
    const done = new Set((await q(`SELECT lesson_id FROM m_progress WHERE member_id = $1`, [m.id])).map((r) => r.lesson_id));
    const p = await one(`SELECT p.name, p.image_url, COALESCE(NULLIF(pr.business_name,''), pr.name) AS producer FROM products p LEFT JOIN producers pr ON pr.id = p.producer_id WHERE p.id = $1`, [pid]);
    return send(res, 200, { product: { id: pid, ...p }, course: await courseTree(c, { withContent: true, doneSet: done }) });
  }
  if (a === "progress" && req.method === "POST") {
    const b = await readJson(req);
    const id = Number(b.lesson_id) || 0;
    if (b.done) await q(`INSERT INTO m_progress (member_id, lesson_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [m.id, id]);
    else await q(`DELETE FROM m_progress WHERE member_id = $1 AND lesson_id = $2`, [m.id, id]);
    return send(res, 200, { ok: true });
  }
  if (a === "profile" && req.method === "POST") {
    const b = await readJson(req);
    const name = clean(b.name, 80);
    let mm = m;
    if (name.length >= 2) [mm] = await q(`UPDATE m_members SET name = $1 WHERE id = $2 RETURNING *`, [name, m.id]);
    if (b.new_password) {
      let ok = false;
      try { ok = passwordOk(String(b.password || ""), m.pw_hash); } catch (_) {}
      if (!ok) return fail(res, 400, "A palavra-passe atual não está certa.");
      if (String(b.new_password).length < 8) return fail(res, 400, "A nova palavra-passe tem de ter pelo menos 8 caracteres.");
      [mm] = await q(`UPDATE m_members SET pw_hash = $1 WHERE id = $2 RETURNING *`, [hashPassword(String(b.new_password)), m.id]);
      res.setHeader("Set-Cookie", makeCookie(req, mm));
    }
    return send(res, 200, { ok: true, member: { id: mm.id, name: mm.name, email: mm.email } });
  }

  return fail(res, 404, "Ação desconhecida.");
});
