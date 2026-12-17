import crypto from "node:crypto";

const COOKIE = "midas_session";
const TTL = 60 * 60 * 24 * 14; // 14 dias

function secret() {
  const base = process.env.SESSION_SECRET || (process.env.ADMIN_PASSWORD || "") + "|" + (process.env.DATABASE_URL || process.env.POSTGRES_URL || "");
  return crypto.createHash("sha256").update("midas:" + base).digest();
}

function sign(payload) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function passwordStrength(p = process.env.ADMIN_PASSWORD || "") {
  let score = 0;
  if (p.length >= 10) score++;
  if (p.length >= 14) score++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
  if (/\d/.test(p)) score++;
  if (/[^A-Za-z0-9]/.test(p)) score++;
  return score; // 0 a 5
}

export function clientIp(req) {
  return String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim().slice(0, 64) || "?";
}

// Palavra-passe definida no painel (recuperação): guardada só como hash scrypt com sal
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(String(pw), salt, 32);
  return "s1:" + salt.toString("base64url") + ":" + h.toString("base64url");
}
function scryptOk(input, stored) {
  const [v, salt, h] = String(stored).split(":");
  if (v !== "s1" || !salt || !h) return false;
  const a = crypto.scryptSync(String(input || ""), Buffer.from(salt, "base64url"), 32);
  const b = Buffer.from(h, "base64url");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export const sha256 = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");

export function passwordOk(input, stored = "") {
  if (stored) return scryptOk(input, stored);
  const real = process.env.ADMIN_PASSWORD || "";
  if (!real) throw Object.assign(new Error("Define a variável ADMIN_PASSWORD na Vercel para entrar no painel."), { status: 500 });
  const a = crypto.createHash("sha256").update(String(input || "")).digest();
  const b = crypto.createHash("sha256").update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

export function sessionCookie(req, version = 1) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const payload = "admin." + exp + "." + version;
  const token = payload + "." + sign(payload);
  const secure = (req.headers["x-forwarded-proto"] || "").includes("https") ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL}${secure}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export function isAuthed(req, version = 1) {
  const raw = req.headers.cookie || "";
  const m = raw.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  if (!m) return false;
  const token = m.slice(COOKIE.length + 1);
  const i = token.lastIndexOf(".");
  if (i < 0) return false;
  const payload = token.slice(0, i), sig = token.slice(i + 1);
  let expected;
  try { expected = sign(payload); } catch { return false; }
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  const [, exp, v] = payload.split(".");
  return Number(exp) > Date.now() / 1000 && Number(v || 1) === Number(version);
}
