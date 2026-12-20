import crypto from "node:crypto";

export const MAX_UPLOAD = 4 * 1024 * 1024; // limite do corpo de pedido na Vercel ~4.5 MB

export function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

export function fail(res, status, message) {
  return send(res, status, { error: message });
}

export async function readRaw(req, limit = MAX_UPLOAD) {
  // Lê sempre o stream (não tocar em req.body: na Vercel é preguiçoso e consumiria o stream).
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error("Ficheiro demasiado grande (máx. 4 MB)."), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

export async function readJson(req) {
  const raw = await readRaw(req, 1024 * 1024);
  if (!raw.length) return {};
  try { return JSON.parse(raw.toString("utf8")); }
  catch { throw Object.assign(new Error("JSON inválido."), { status: 400 }); }
}

export function query(req) {
  const u = new URL(req.url, "http://x");
  return Object.fromEntries(u.searchParams.entries());
}

export function siteUrl(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const proto = req.headers["x-forwarded-proto"] || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export const rid = (n = 16) => crypto.randomBytes(n).toString("base64url");

export function orderId() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  const b = crypto.randomBytes(6);
  for (const x of b) s += a[x % a.length];
  return "MD-" + s;
}

export const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";

export function clean(s, max = 200) {
  return String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

export function slugify(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export function normPhone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("00244")) d = d.slice(5);
  else if (d.startsWith("244") && d.length === 12) d = d.slice(3);
  return d;
}

export const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || ""));

export function safeUrl(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  if (s.startsWith("//")) return "";
  if (s.startsWith("/")) return s.slice(0, 500);
  try { const x = new URL(s); return /^https?:$/.test(x.protocol) ? x.toString().slice(0, 500) : ""; } catch { return ""; }
}

export function wrap(handler) {
  return async (req, res) => {
    try { await handler(req, res); }
    catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      fail(res, status, status >= 500 && !e.status ? "Erro interno. Tenta novamente." : e.message);
    }
  };
}
