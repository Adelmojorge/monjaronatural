// Contas de produtor da MidasPay: sessão, entrada e registo.
// A conta-dona (id 1) continua a entrar com a palavra-passe de sempre (ADMIN_PASSWORD ou a definida no painel).
import crypto from "node:crypto";
import { q, one, getSettings, setSettings } from "./db.js";
import { passwordOk, hashPassword, passwordStrength } from "./auth.js";

const COOKIE = "midas_session";
const TTL = 60 * 60 * 24 * 14; // 14 dias

function secret() {
  const base = process.env.SESSION_SECRET || (process.env.ADMIN_PASSWORD || "") + "|" + (process.env.DATABASE_URL || process.env.POSTGRES_URL || "");
  return crypto.createHash("sha256").update("midas:" + base).digest();
}
const sign = (payload) => crypto.createHmac("sha256", secret()).update(payload).digest("base64url");

export function producerCookie(req, pid, version) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  // O dono mantém o formato antigo ("admin.…") para não perder sessões abertas
  const payload = (Number(pid) === 1 ? "admin" : "p" + Number(pid)) + "." + exp + "." + (Number(version) || 1);
  const token = payload + "." + sign(payload);
  const secure = (req.headers["x-forwarded-proto"] || "").includes("https") ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL}${secure}`;
}

function readSession(req) {
  const raw = req.headers.cookie || "";
  const m = raw.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  if (!m) return null;
  const token = m.slice(COOKIE.length + 1);
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const payload = token.slice(0, i), sig = token.slice(i + 1);
  let expected;
  try { expected = sign(payload); } catch { return null; }
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const [who, exp, v] = payload.split(".");
  if (!(Number(exp) > Date.now() / 1000)) return null;
  const pid = who === "admin" ? 1 : /^p\d+$/.test(who) ? Number(who.slice(1)) : 0;
  return pid ? { pid, v: Number(v || 1) } : null;
}

// Devolve o produtor com sessão válida (ou null)
export async function currentProducer(req) {
  const s = readSession(req);
  if (!s) return null;
  const p = await one(`SELECT * FROM producers WHERE id = $1`, [s.pid]);
  if (!p || p.status === "blocked") return null;
  if (p.id === 1) {
    const g = await getSettings();
    if (Number(g.session_v || 1) !== s.v) return null;
  } else if (Number(p.session_v || 1) !== s.v) return null;
  return p;
}

export async function sessionVersion(p) {
  if (p.id === 1) return Number((await getSettings()).session_v || 1);
  return Number(p.session_v || 1);
}

export async function bumpSession(p) {
  if (p.id === 1) {
    const g = await getSettings();
    const v = (Number(g.session_v) || 1) + 1;
    await setSettings({ session_v: v });
    return v;
  }
  const [r] = await q(`UPDATE producers SET session_v = session_v + 1 WHERE id = $1 RETURNING session_v`, [p.id]);
  return r.session_v;
}

// Verifica e-mail + palavra-passe. E-mail vazio = dono (entrada antiga, só palavra-passe).
export async function checkLogin(email, password) {
  const e = String(email || "").trim().toLowerCase();
  const owner = await one(`SELECT * FROM producers WHERE id = 1`);
  if (!e || (owner && owner.email === e)) {
    const g = await getSettings();
    if (passwordOk(password, g.admin_pw_hash)) return owner;
    if (!e) return null;
  }
  const p = await one(`SELECT * FROM producers WHERE lower(email) = $1 AND id <> 1`, [e]);
  if (!p || !p.pw_hash) return null;
  let ok = false;
  try { ok = passwordOk(password, p.pw_hash); } catch (_) { ok = false; }
  return ok ? p : null;
}

export async function setPassword(p, pw) {
  if (p.id === 1) {
    const g = await getSettings();
    const v = (Number(g.session_v) || 1) + 1;
    await setSettings({ admin_pw_hash: hashPassword(pw), admin_pw_score: passwordStrength(pw), reset_hash: "", reset_exp: 0, session_v: v });
    return v;
  }
  const [r] = await q(`UPDATE producers SET pw_hash = $1, reset_hash = '', reset_exp = 0, session_v = session_v + 1 WHERE id = $2 RETURNING session_v`, [hashPassword(pw), p.id]);
  return r.session_v;
}

export function publicProducer(p) {
  if (!p) return null;
  return {
    id: p.id, email: p.email, name: p.name, business_name: p.business_name, phone: p.phone, role: p.role, status: p.status,
    owner: p.role === "owner", created_at: p.created_at, bank: p.bank || {}, avatar_url: p.avatar_url || "",
  };
}
