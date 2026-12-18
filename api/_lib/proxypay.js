// ProxyPay (https://developer.proxypay.co.ao): referências Multicaixa únicas por pedido, com confirmação automática.
// Liga-se só com as variáveis PROXYPAY_API_KEY e PROXYPAY_ENTITY na Vercel (PROXYPAY_SANDBOX=1 para testes).
import crypto from "node:crypto";

const base = () => process.env.PROXYPAY_BASE || (process.env.PROXYPAY_SANDBOX ? "https://api.sandbox.proxypay.co.ao" : "https://api.proxypay.co.ao");
const headers = (json) => ({
  Authorization: `Token ${process.env.PROXYPAY_API_KEY}`,
  Accept: "application/vnd.proxypay.v2+json",
  ...(json ? { "Content-Type": "application/json" } : {}),
});

export const ppEnabled = () => !!(process.env.PROXYPAY_API_KEY && process.env.PROXYPAY_ENTITY);
export const ppEntity = () => String(process.env.PROXYPAY_ENTITY || "");

async function call(method, path, body) {
  const r = await fetch(base() + path, { method, headers: headers(!!body), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(9000) });
  const text = await r.text();
  if (!r.ok) throw Object.assign(new Error(`ProxyPay ${r.status}: ${text.slice(0, 200)}`), { status: 502 });
  try { return text ? JSON.parse(text) : null; } catch { return text; }
}

// Cria uma referência com o valor exato do pedido, válida até ao fim do prazo
export async function createReference({ amount, expiresAt, orderId, callbackUrl }) {
  const id = await call("POST", "/reference_ids");
  const ref = String(id).replace(/\D/g, "");
  if (!ref) throw new Error("ProxyPay: não devolveu um ID de referência.");
  const fields = { order_id: String(orderId) };
  if (callbackUrl) fields.callback_url = callbackUrl;
  await call("PUT", `/references/${ref}`, {
    amount: (Math.round(Number(amount) * 100) / 100).toFixed(2),
    end_datetime: new Date(expiresAt).toISOString().slice(0, 10),
    custom_fields: fields,
  });
  return { entity: ppEntity(), reference: ref };
}

export async function deleteReference(ref) {
  try { await call("DELETE", `/references/${encodeURIComponent(ref)}`); } catch (_) {}
}

export const listPayments = () => call("GET", "/payments?n=100");
export const ackPayment = (id) => call("DELETE", `/payments/${encodeURIComponent(id)}`);

// A assinatura X-Signature é o HMAC-SHA256 (hex) do corpo, com a chave da API
export function validSignature(raw, sig) {
  const key = process.env.PROXYPAY_API_KEY || "";
  if (!key || !sig) return false;
  const a = Buffer.from(crypto.createHmac("sha256", key).update(raw).digest("hex"));
  const b = Buffer.from(String(sig).trim().toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
