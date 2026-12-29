// Envio dos acessos pelo WhatsApp oficial da MidasPay (WhatsApp Business Platform / Cloud API da Meta).
// Usa um modelo de mensagem aprovado pela Meta (categoria Utilidade) com 4 variáveis:
//   {{1}} primeiro nome · {{2}} n.º do pedido · {{3}} produto(s) · {{4}} link da página de acesso
import { getSettings, setSettings } from "./db.js";
import { GRAPH } from "./meta.js";

export const waReady = (g) => !!(g.wa_on && g.wa_phone_id && g.wa_token && g.wa_template);
export const waPhone = (p) => {
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 9 && d.startsWith("9")) d = "244" + d;
  return d.length >= 11 ? d : "";
};

export async function sendTemplate(g, to, params) {
  const body = {
    messaging_product: "whatsapp", to, type: "template",
    template: { name: g.wa_template, language: { code: g.wa_lang || "pt_PT" },
      components: [{ type: "body", parameters: params.map((t) => ({ type: "text", text: String(t).slice(0, 900) })) }] },
  };
  try {
    const r = await fetch(`${GRAPH}/${encodeURIComponent(g.wa_phone_id)}/messages`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + g.wa_token }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return { ok: true, status: "enviado" };
    const e = j.error || {};
    return { ok: false, status: "erro · " + String((e.error_data && e.error_data.details) || e.message || r.status).slice(0, 180) };
  } catch (e) { return { ok: false, status: "erro · sem resposta: " + String(e.message).slice(0, 80) }; }
}

export async function sendAccessWhatsApp(site, order, products) {
  const g = await getSettings();
  if (!waReady(g)) return null;
  const to = waPhone(order.customer_phone);
  if (!to) return null;
  const first = String(order.customer_name || "").trim().split(/\s+/)[0] || "cliente";
  const names = products.map((p) => p.name).join(" + ") || "o teu produto";
  const link = `${site}/acesso?o=${encodeURIComponent(order.id)}&t=${encodeURIComponent(order.token)}`;
  const r = await sendTemplate(g, to, [first, order.id, names, link]);
  await setSettings({ wa_last: `${r.status} · pedido ${order.id} · ${new Date().toISOString()}` }).catch(() => {});
  return r;
}
