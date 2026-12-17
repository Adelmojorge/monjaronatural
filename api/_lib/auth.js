import crypto from "node:crypto";

const COOKIE = "midas_session";
const TTL = 60 * 60 * 24 * 30; // 30 dias

function secret() {
  const base = process.env.SESSION_SECRET || (process.env.ADMIN_PASSWORD || "") + "|" + (process.env.DATABASE_URL || process.env.POSTGRES_URL || "");
  return crypto.createHash("sha256").update("midas:" + base).digest();
}

function sign(payload) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function passwordOk(input) {
  const real = process.env.ADMIN_PASSWORD || "";
  if (!real) throw Object.assign(new Error("Define a variável ADMIN_PASSWORD na Vercel para entrar no painel."), { status: 500 });
  const a = crypto.createHash("sha256").update(String(input || "")).digest();
  const b = crypto.createHash("sha256").update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

export function sessionCookie(req) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const payload = "admin." + exp;
  const token = payload + "." + sign(payload);
  const secure = (req.headers["x-forwarded-proto"] || "").includes("https") ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL}${secure}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

export function isAuthed(req) {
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
  const exp = Number(payload.split(".")[1]);
  return exp > Date.now() / 1000;
}
