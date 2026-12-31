// Regras de negócio partilhadas: confirmar pagamentos, entregar acessos, saldo e pagamentos automáticos.
import { q, one, getSettings, producerSettings } from "./db.js";
import { siteUrl } from "./util.js";
import { fire } from "./hooks.js";
import { sendEmail, accessEmail, approvedEmail, brandFromCheckout } from "./email.js";
import { capi, orderCustom } from "./meta.js";
import { listPayments, ackPayment, ppEnabled } from "./proxypay.js";
import { sendAccessWhatsApp } from "./whatsapp.js";

export async function deliverAccess(site, order) {
  const ids = (order.items || []).map((i) => Number(i.product_id)).filter(Boolean);
  if (!ids.length) return;
  const products = await q(`SELECT id, name, delivery, delivery_url, delivery_note FROM products WHERE id = ANY($1::int[])`, ["{" + ids.join(",") + "}"]);
  const useful = products.filter((p) => p.delivery === "area" || p.delivery_url || p.delivery_note);
  if (!useful.length) return;
  // E-mail e WhatsApp em paralelo: se um falhar, o outro segue na mesma. Cada envio fica registado no pedido.
  const ck = order.checkout_id ? await one(`SELECT config FROM checkouts WHERE id = $1`, [order.checkout_id]).catch(() => null) : null;
  const brand = brandFromCheckout(ck && ck.config);
  const log = (channel, to, ok, detail) => q(`INSERT INTO delivery_log (order_id, channel, to_addr, ok, detail) VALUES ($1,$2,$3,$4,$5)`, [order.id, channel, to || "", !!ok, String(detail || "").slice(0, 300)]).catch(() => {});
  const [em, wa] = await Promise.all([
    order.customer_email
      ? sendEmail({ to: order.customer_email, ...accessEmail({ site, order, products: useful, brand }) }).then((r) => (r.skipped ? { ok: false, error: "envio de e-mails não configurado" } : r)).catch((e) => ({ ok: false, error: e.message }))
      : Promise.resolve({ ok: false, error: "o cliente não deixou e-mail" }),
    sendAccessWhatsApp(site, order, useful).catch((e) => ({ ok: false, status: "erro · " + e.message })),
  ]);
  await log("email", order.customer_email, em.ok, em.ok ? "enviado" : em.error || "falhou");
  if (wa) await log("whatsapp", order.customer_phone, wa.ok, wa.status);
  return { email: em, whatsapp: wa };
}

// Confirma um pedido (manual pelo dono ou automático pela ProxyPay). Idempotente.
export async function markPaid(req, id, { txn = "" } = {}) {
  const [o] = await q(
    `UPDATE orders SET status = 'paid', paid_at = now(), cancelled_at = NULL, refunded_at = NULL, pay_txn = CASE WHEN $2 <> '' THEN $2 ELSE pay_txn END
      WHERE id = $1 AND status <> 'paid' RETURNING *`, [id, String(txn || "")]);
  if (!o) return null;
  const s = await producerSettings(o.producer_id);
  const site = siteUrl(req);
  const p = s._producer || {};
  const tell = o.producer_id !== 1 || o.pay_method === "proxypay";
  await Promise.all([
    deliverAccess(site, o).catch((e) => console.error("acesso", e.message)),
    fire("order.paid", o),
    capi({ event: "Purchase", eventId: "pur_" + o.id, order: o, tracking: o.tracking || {}, customData: orderCustom(o, s), url: (o.tracking || {}).url, settings: s }),
    tell && s.notify_email ? sendEmail({ to: s.notify_email, ...approvedEmail({ site, order: o, net: o.total - o.fee - o.commission, producerName: (p.name || "").split(" ")[0] }) }) : null,
  ]);
  return o;
}

// Saldo de um produtor: líquido = valor pago − taxa MidasPay − comissão do afiliado
export async function finance(pid) {
  const g = await getSettings();
  const days = Math.max(0, Number(g.release_days) || 0);
  const r = await one(
    `SELECT
       COALESCE(SUM(total) FILTER (WHERE status='paid'),0)::bigint AS gross,
       COALESCE(SUM(fee) FILTER (WHERE status='paid'),0)::bigint AS fees,
       COALESCE(SUM(commission) FILTER (WHERE status='paid'),0)::bigint AS commissions,
       COALESCE(SUM(total - fee - commission) FILTER (WHERE status='paid'),0)::bigint AS net,
       COALESCE(SUM(total - fee - commission) FILTER (WHERE status='paid' AND paid_at <= now() - ($2 || ' days')::interval),0)::bigint AS released,
       COUNT(*) FILTER (WHERE status='paid')::int AS sales
     FROM orders WHERE producer_id = $1`, [pid, String(days)]);
  const w = await one(
    `SELECT COALESCE(SUM(amount) FILTER (WHERE status IN ('requested','paid')),0)::bigint AS out,
            COALESCE(SUM(amount) FILTER (WHERE status = 'paid'),0)::bigint AS paid,
            COALESCE(SUM(amount) FILTER (WHERE status = 'requested'),0)::bigint AS requested
       FROM withdrawals WHERE kind = 'producer' AND producer_id = $1`, [pid]);
  const n = (x) => Number(x) || 0;
  return {
    gross: n(r.gross), fees: n(r.fees), commissions: n(r.commissions), net: n(r.net), sales: r.sales,
    available: Math.max(0, n(r.released) - n(w.out)), pending: Math.max(0, n(r.net) - n(r.released)),
    withdrawn: n(w.paid), requested: n(w.requested), release_days: days,
    withdraw_min: Number(g.withdraw_min) || 0, withdraw_fee: Number(g.withdraw_fee) || 0,
  };
}

// Pagamento recebido pela ProxyPay: encontra o pedido pela referência e confirma
export async function applyProxyPayment(req, pay) {
  const ref = String(pay.reference_id || "").replace(/\D/g, "");
  if (!ref) return { ok: false, reason: "sem referência" };
  const o = await one(`SELECT id, total, status FROM orders WHERE pay_ref = $1 ORDER BY created_at DESC LIMIT 1`, [ref]);
  if (!o) return { ok: false, reason: "pedido não encontrado" };
  if (o.status === "paid") return { ok: true, already: true };
  if (Math.round(Number(pay.amount) || 0) + 1 < o.total) {
    await q(`UPDATE orders SET notes = trim(notes || E'\\n' || $2) WHERE id = $1`, [o.id, `ProxyPay: pagamento de ${pay.amount} Kz abaixo do total (transação ${pay.id}).`]);
    return { ok: false, reason: "valor inferior" };
  }
  await markPaid(req, o.id, { txn: String(pay.id || pay.transaction_id || "") });
  return { ok: true };
}

// Plano B ao webhook: lê os pagamentos pendentes na ProxyPay e confirma-os (no máximo 1× a cada 20 s)
let lastSync = 0;
export async function syncProxyPay(req) {
  if (!ppEnabled() || Date.now() - lastSync < 20000) return 0;
  lastSync = Date.now();
  let n = 0;
  try {
    const list = (await listPayments()) || [];
    for (const pay of list) {
      const r = await applyProxyPayment(req, pay);
      // Só tira da fila os pagamentos que são nossos (a conta ProxyPay pode servir outros sistemas)
      if (r.ok) { await ackPayment(pay.id).catch(() => {}); if (!r.already) n++; }
    }
  } catch (e) { console.error("ProxyPay sync", e.message); }
  return n;
}
