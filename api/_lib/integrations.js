// Integrações da MidasPay: Utmify, pixels extra (Meta/TikTok/Google) com escolha de produtos.
import { q } from "./db.js";
import { capi, orderCustom } from "./meta.js";

export const KINDS = {
  utmify: { name: "Utmify", secret: true },
  meta: { name: "Pixel da Meta", secret: false },
  tiktok: { name: "Pixel do TikTok", secret: false },
  google: { name: "Google Analytics / Ads", secret: false },
};

const orderProducts = (o) => {
  const ids = (Array.isArray(o.items) ? o.items : []).map((i) => Number(i.product_id)).filter(Boolean);
  return ids.length ? ids : [Number(o.product_id)].filter(Boolean);
};
export const applies = (it, productIds) => !(it.products || []).length || productIds.some((id) => it.products.includes(Number(id)));

export async function listActive(pid, productIds = null) {
  const rows = await q(`SELECT * FROM integrations WHERE producer_id = $1 AND active ORDER BY id`, [Number(pid) || 1]).catch(() => []);
  return productIds ? rows.filter((r) => applies(r, productIds)) : rows;
}

// Pixels de navegador para uma página/checkout de um produto (null = só os de "todos os produtos")
export async function browserPixels(pid, productId) {
  const rows = await listActive(pid, productId ? [productId] : []);
  const pick = (k, f) => rows.filter((r) => r.kind === k && (productId || !(r.products || []).length)).map(f).filter(Boolean);
  return {
    facebook: pick("meta", (r) => String(r.config.pixel_id || "").replace(/\D/g, "")),
    tiktok: pick("tiktok", (r) => String(r.config.pixel_id || "").replace(/[^A-Za-z0-9]/g, "")),
    google: pick("google", (r) => String(r.config.tag_id || "").replace(/[^A-Za-z0-9-]/g, "")),
    utmify: rows.some((r) => r.kind === "utmify"),
  };
}

// ---------- Utmify ----------
const UTM_STATUS = { "order.created": "waiting_payment", "order.proof_submitted": "waiting_payment", "order.paid": "paid", "order.cancelled": "refused", "order.refunded": "refunded" };
const utc = (d) => (d ? new Date(d).toISOString().replace("T", " ").slice(0, 19) : null);

export function utmifyPayload(o, it, { test = false, event = "order.paid" } = {}) {
  const fx = Number(it.config.fx) || 0;
  const cents = (kz) => Math.max(0, Math.round(((Number(kz) || 0) / (fx || 1)) * 100));
  const items = Array.isArray(o.items) && o.items.length ? o.items : [{ product_id: o.product_id, name: "Produto", price: o.total }];
  const bumpSum = items.filter((i) => i.bump).reduce((t, i) => t + (Number(i.price) || 0), 0);
  const utm = o.utm || {};
  const pick = (k) => (utm[k] ? String(utm[k]).slice(0, 300) : null);
  const total = Number(o.total) || 0, fee = Number(o.fee) || 0, comm = Number(o.commission) || 0;
  const net = Math.max(total - fee - comm, 0) || total;
  const phone = String(o.customer_phone || "").replace(/\D/g, "");
  return {
    orderId: String(o.id), platform: "MidasPay", paymentMethod: it.config.method || "pix",
    status: UTM_STATUS[event] || (o.status === "paid" ? "paid" : o.status === "refunded" ? "refunded" : ["cancelled", "expired"].includes(o.status) ? "refused" : "waiting_payment"),
    createdAt: utc(o.created_at || Date.now()),
    approvedDate: event === "order.paid" || o.status === "paid" ? utc(o.paid_at || Date.now()) : null,
    refundedAt: event === "order.refunded" ? utc(o.refunded_at || Date.now()) : null,
    customer: {
      name: String(o.customer_name || "Cliente").slice(0, 120), email: String(o.customer_email || "").slice(0, 160),
      phone: phone ? (phone.startsWith("244") ? phone : "244" + phone) : null, document: null, country: "AO",
      ip: (o.tracking && o.tracking.ip) || undefined,
    },
    products: items.map((i) => ({
      id: String(i.product_id), name: String(i.name || "Produto").slice(0, 160), planId: null, planName: null, quantity: 1,
      priceInCents: cents(i.bump ? i.price : total - bumpSum),
    })),
    trackingParameters: { src: pick("src"), sck: pick("sck"), utm_source: pick("utm_source"), utm_campaign: pick("utm_campaign"), utm_medium: pick("utm_medium"), utm_content: pick("utm_content"), utm_term: pick("utm_term") },
    commission: { totalPriceInCents: cents(total), gatewayFeeInCents: cents(fee), userCommissionInCents: cents(net), currency: "USD" },
    ...(test ? { isTest: true } : {}),
  };
}

export async function sendUtmify(it, payload) {
  try {
    const r = await fetch(process.env.UTMIFY_URL || "https://api.utmify.com.br/api-credentials/orders", {
      method: "POST", headers: { "Content-Type": "application/json", "x-api-token": it.secret }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000),
    });
    const t = await r.text();
    let msg = t.slice(0, 160);
    try { const j = JSON.parse(t); msg = j.message || j.error || (j.OK || j.ok ? "recebido" : msg); if (Array.isArray(msg)) msg = msg.join("; "); } catch (_) {}
    return { ok: r.ok, status: `${r.ok ? "ok" : "erro " + r.status} · ${payload.status}${r.ok ? "" : " · " + String(msg).slice(0, 120)}` };
  } catch (e) { return { ok: false, status: "erro · sem resposta: " + String(e.message).slice(0, 80) }; }
}

// ---------- Disparo em cada evento do pedido ----------
const META_EV = { "order.created": ["GerouReferencia", "ref_", true], "order.proof_submitted": ["AddPaymentInfo", "api_", false], "order.paid": ["Purchase", "pur_", false] };

export async function runIntegrations(event, o, settings) {
  const list = await listActive(o.producer_id, orderProducts(o));
  if (!list.length) return;
  settings = settings || {};
  await Promise.all(list.map(async (it) => {
    let status = "";
    if (it.kind === "utmify" && it.secret && UTM_STATUS[event]) {
      status = (await sendUtmify(it, utmifyPayload(o, it, { event }))).status;
    } else if (it.kind === "meta" && it.secret && META_EV[event]) {
      const [name, pre] = META_EV[event];
      const s = { ...(settings || {}), meta_pixel_id: String(it.config.pixel_id || ""), meta_capi_token: it.secret, meta_test_code: it.config.test_code || "", _pid: o.producer_id };
      const r = await capi({ event: name, eventId: pre + o.id, order: o, tracking: o.tracking || {}, customData: orderCustom(o, s), url: (o.tracking || {}).url, settings: s });
      status = r.skipped ? "" : `${r.ok ? "ok" : "erro"} · ${name}${r.ok ? "" : " · " + r.detail}`;
    }
    if (status) await q(`UPDATE integrations SET last_status = $1, last_at = now() WHERE id = $2`, [status.slice(0, 240), it.id]).catch(() => {});
  }));
}
