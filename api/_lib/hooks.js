import crypto from "node:crypto";
import { q } from "./db.js";

export const EVENTS = ["order.created", "order.proof_submitted", "order.paid", "order.cancelled"];

export function orderPayload(o) {
  return {
    id: o.id, status: o.status, total: o.total, currency: "AOA",
    customer: { name: o.customer_name, phone: o.customer_phone, email: o.customer_email },
    items: o.items, utm: o.utm, product_id: o.product_id, checkout_id: o.checkout_id,
    created_at: o.created_at, proof_at: o.proof_at, paid_at: o.paid_at, cancelled_at: o.cancelled_at,
  };
}

export async function fire(event, order) {
  let hooks = [];
  try { hooks = await q(`SELECT * FROM webhooks WHERE active = true`); } catch { return; }
  hooks = hooks.filter((h) => (h.events || []).includes(event));
  if (!hooks.length) return;
  const body = JSON.stringify({ event, sent_at: new Date().toISOString(), data: orderPayload(order) });
  await Promise.all(hooks.map(async (h) => {
    let status;
    try {
      const sig = crypto.createHmac("sha256", h.secret).update(body).digest("hex");
      const r = await fetch(h.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Midas-Event": event, "X-Midas-Signature": sig, "User-Agent": "Midas-Webhooks/1.0" },
        body, signal: AbortSignal.timeout(6000),
      });
      status = `${r.status} · ${event}`;
    } catch (e) {
      status = `erro · ${event} · ${String(e.message).slice(0, 60)}`;
    }
    await q(`UPDATE webhooks SET last_status = $1, last_at = now() WHERE id = $2`, [status, h.id]).catch(() => {});
  }));
}

export async function testHook(h) {
  const body = JSON.stringify({ event: "test", sent_at: new Date().toISOString(), data: { message: "Teste de webhook da Midas" } });
  const sig = crypto.createHmac("sha256", h.secret).update(body).digest("hex");
  try {
    const r = await fetch(h.url, { method: "POST", headers: { "Content-Type": "application/json", "X-Midas-Event": "test", "X-Midas-Signature": sig }, body, signal: AbortSignal.timeout(6000) });
    const status = `${r.status} · test`;
    await q(`UPDATE webhooks SET last_status = $1, last_at = now() WHERE id = $2`, [status, h.id]);
    return status;
  } catch (e) {
    const status = `erro · test · ${String(e.message).slice(0, 60)}`;
    await q(`UPDATE webhooks SET last_status = $1, last_at = now() WHERE id = $2`, [status, h.id]);
    return status;
  }
}
