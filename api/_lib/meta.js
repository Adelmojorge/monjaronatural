// MidasPay · Meta (Facebook): API de Conversões e leitura de gastos dos anúncios
import crypto from "node:crypto";
import { q, getSettings } from "./db.js";

export const GRAPH = process.env.META_GRAPH_URL || "https://graph.facebook.com/v26.0";

const sha = (v) => crypto.createHash("sha256").update(String(v)).digest("hex");
const norm = (v) => String(v || "").trim().toLowerCase();

// UTMs no formato "nome|id" (padrão recomendado nos anúncios)
export function splitNameId(v) {
  const s = String(v || "").trim();
  if (!s) return { name: "", id: "" };
  const i = s.lastIndexOf("|");
  if (i > 0 && /^\d{5,}$/.test(s.slice(i + 1).trim())) return { name: s.slice(0, i).trim(), id: s.slice(i + 1).trim() };
  return { name: s, id: /^\d{8,}$/.test(s) ? s : "" };
}

export function utmParts(utm = {}) {
  return {
    source: String(utm.utm_source || (utm.fbclid ? "facebook" : "")).slice(0, 60),
    campaign: splitNameId(utm.utm_campaign),
    adset: splitNameId(utm.utm_medium),
    ad: splitNameId(utm.utm_content),
  };
}

// Valor em Kz convertido para a moeda enviada à Meta
export function money(kz, s) {
  const rate = Number(s.fx_rate) || 0;
  const cur = (s.meta_currency || (Number(s.fx_rate) > 0 ? "USD" : "")).toUpperCase();
  if (cur && cur !== "AOA" && rate > 0) return { value: Math.round((kz / rate) * 100) / 100, currency: cur };
  return { value: Math.round(kz), currency: "AOA" };
}

export function userData(o = {}, t = {}) {
  const ud = {};
  const email = norm(o.customer_email);
  if (email) ud.em = [sha(email)];
  const phone = String(o.customer_phone || "").replace(/\D/g, "");
  if (phone) { ud.ph = [sha("244" + phone.replace(/^244/, ""))]; ud.external_id = [sha("244" + phone.replace(/^244/, ""))]; }
  const parts = norm(o.customer_name).split(/\s+/).filter(Boolean);
  if (parts.length) ud.fn = [sha(parts[0])];
  if (parts.length > 1) ud.ln = [sha(parts[parts.length - 1])];
  ud.country = [sha("ao")];
  if (t.ip) ud.client_ip_address = t.ip;
  if (t.ua) ud.client_user_agent = t.ua;
  if (t.fbp) ud.fbp = t.fbp;
  if (t.fbc) ud.fbc = t.fbc;
  if (!ud.external_id && t.sid) ud.external_id = [sha(t.sid)];
  return ud;
}

// Envia um evento à API de Conversões. Nunca lança erro (não pode estragar uma venda).
export async function capi({ event, eventId, order = null, tracking = {}, customData = {}, url = "", settings = null }) {
  const s = settings || (await getSettings());
  if (!s.meta_pixel_id || !s.meta_capi_token) return { skipped: true };
  const body = {
    data: [{
      event_name: event,
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId,
      action_source: "website",
      event_source_url: url || tracking.url || undefined,
      user_data: userData(order || {}, tracking),
      custom_data: customData,
    }],
  };
  if (s.meta_test_code) body.test_event_code = s.meta_test_code;
  let ok = false, detail = "";
  try {
    const r = await fetch(`${GRAPH}/${encodeURIComponent(s.meta_pixel_id)}/events?access_token=${encodeURIComponent(s.meta_capi_token)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(7000),
    });
    const j = await r.json().catch(() => ({}));
    ok = r.ok;
    detail = ok ? `recebido (${j.events_received ?? 1})` : String((j.error && (j.error.error_user_msg || j.error.message)) || r.status).slice(0, 240);
  } catch (e) { detail = "sem resposta: " + String(e.message).slice(0, 120); }
  q(`INSERT INTO capi_log (event, order_id, ok, detail, producer_id) VALUES ($1,$2,$3,$4,$5)`, [event, order ? order.id : null, ok, detail, Number(s._pid) || (order && order.producer_id) || 1]).catch(() => {});
  if (Math.random() < 0.03) q(`DELETE FROM capi_log WHERE at < now() - interval '30 days'`).catch(() => {});
  return { ok, detail };
}

export function orderCustom(o, s, extra = {}) {
  const m = money(o.total, s);
  const items = Array.isArray(o.items) ? o.items : [];
  return {
    ...m,
    order_id: o.id,
    content_type: "product",
    content_ids: items.map((i) => String(i.product_id)),
    content_name: items.map((i) => i.name).join(" + "),
    num_items: items.length || 1,
    ...extra,
  };
}

// ---------- Gastos dos anúncios (Marketing API, só leitura) ----------
export async function adAccountInfo(s) {
  if (!s.meta_ads_token || !s.meta_ad_account) return null;
  const act = "act_" + String(s.meta_ad_account).replace(/^act_/, "").replace(/\D/g, "");
  const r = await fetch(`${GRAPH}/${act}?fields=name,currency,account_status&access_token=${encodeURIComponent(s.meta_ads_token)}`, { signal: AbortSignal.timeout(8000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error("Meta: " + ((j.error && j.error.message) || r.status)), { status: 502 });
  return j;
}

export async function insights(s, level, since, until) {
  if (!s.meta_ads_token || !s.meta_ad_account) return null;
  const act = "act_" + String(s.meta_ad_account).replace(/^act_/, "").replace(/\D/g, "");
  const f = { campaign: "campaign_id,campaign_name", adset: "campaign_id,campaign_name,adset_id,adset_name", ad: "campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name" }[level];
  const params = new URLSearchParams({
    level, fields: `${f},spend,impressions,inline_link_clicks`, limit: "500",
    time_range: JSON.stringify({ since, until }), access_token: s.meta_ads_token,
  });
  const out = [];
  let url = `${GRAPH}/${act}/insights?${params}`;
  for (let page = 0; url && page < 5; page++) {
    const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error("Meta: " + ((j.error && j.error.message) || r.status)), { status: 502 });
    out.push(...(j.data || []));
    url = j.paging && j.paging.next;
  }
  return out;
}
