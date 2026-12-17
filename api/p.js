// API pública da Midas (usada pelo checkout)
import { q, one, getSettings, expireOld } from "./_lib/db.js";
import { send, fail, readJson, readRaw, query, siteUrl, orderId, rid, clean, normPhone, isEmail, wrap } from "./_lib/util.js";
import { fire } from "./_lib/hooks.js";
import { sendEmail, saleEmail } from "./_lib/email.js";

const PROOF_TYPES = { "image/jpeg": 1, "image/png": 1, "image/webp": 1, "image/heic": 1, "application/pdf": 1 };

async function loadCheckout(slug) {
  const c = await one(
    `SELECT c.*, p.name AS p_name, p.description AS p_description, p.price AS p_price, p.image_url AS p_image, p.pixels AS p_pixels, p.active AS p_active
       FROM checkouts c JOIN products p ON p.id = c.product_id WHERE c.slug = $1`, [String(slug || "").toLowerCase()]);
  if (!c || !c.active || !c.p_active || !(c.p_price > 0)) return null;
  const cfg = c.config || {};
  const bumpCfg = (Array.isArray(cfg.bumps) ? cfg.bumps : []).filter((b) => b.active !== false);
  let bumps = [];
  if (bumpCfg.length) {
    const ids = bumpCfg.map((b) => Number(b.product_id)).filter(Boolean);
    const prods = ids.length ? await q(`SELECT id, name, price, image_url, active FROM products WHERE id = ANY($1::int[])`, ["{" + ids.join(",") + "}"]) : [];
    bumps = bumpCfg.map((b) => {
      const p = prods.find((x) => x.id === Number(b.product_id));
      if (!p || !p.active) return null;
      const price = Number(b.price) > 0 ? Math.round(Number(b.price)) : p.price;
      if (!(price > 0)) return null;
      return { product_id: p.id, name: p.name, title: b.title || p.name, description: b.description || "", image_url: b.image_url || p.image_url || "", price, regular_price: p.price > price ? p.price : 0 };
    }).filter(Boolean);
  }
  return { c, cfg, bumps };
}

function publicOrder(o, s) {
  return {
    id: o.id, token: o.token, status: o.status, total: o.total, items: o.items,
    customer_name: o.customer_name, expires_at: o.expires_at, created_at: o.created_at,
    entity: s.entity, reference: s.reference,
  };
}

export default wrap(async (req, res) => {
  const a = query(req).a;
  const qs = query(req);

  if (a === "checkout" && req.method === "GET") {
    const r = await loadCheckout(qs.slug);
    if (!r) return fail(res, 404, "Este checkout não existe ou está desativado.");
    const { c, cfg, bumps } = r;
    q(`UPDATE checkouts SET visits = visits + 1 WHERE id = $1`, [c.id]).catch(() => {});
    const s = await getSettings();
    return send(res, 200, {
      slug: c.slug,
      product: { id: c.product_id, name: c.p_name, description: c.p_description, price: c.p_price, image_url: c.p_image },
      config: {
        title: cfg.title || c.p_name,
        subtitle: cfg.subtitle || "",
        banner_url: cfg.banner_url || "",
        badges: Array.isArray(cfg.badges) ? cfg.badges.slice(0, 4) : [],
        guarantee_days: Number(cfg.guarantee_days) || 0,
        cta_text: cfg.cta_text || "Gerar a minha referência",
        redirect_url: cfg.redirect_url || "",
        footer_note: cfg.footer_note || "",
        ask_email: cfg.ask_email !== false,
      },
      bumps,
      pixels: (({ facebook = "", tiktok = "", google = "", google_conversion = "", custom_head = "" }) => ({ facebook, tiktok, google, google_conversion, custom_head }))(c.p_pixels || {}),
      business_name: s.business_name,
      reference_hours: Number(s.reference_hours) || 24,
    });
  }

  if (a === "order" && req.method === "POST") {
    const b = await readJson(req);
    const r = await loadCheckout(b.slug);
    if (!r) return fail(res, 404, "Este checkout não existe ou está desativado.");
    const { c, bumps } = r;
    const name = clean(b.name, 120);
    const phone = normPhone(b.phone);
    const email = clean(b.email, 160).toLowerCase();
    if (name.length < 3) return fail(res, 400, "Escreve o teu nome completo.");
    if (!/^9\d{8}$/.test(phone)) return fail(res, 400, "Confirma o número de telefone (9 dígitos, começa por 9).");
    if (r.cfg.ask_email !== false && !isEmail(email)) return fail(res, 400, "Confirma o teu e-mail: é para lá que enviamos o acesso.");
    const chosen = new Set((Array.isArray(b.bumps) ? b.bumps : []).map(Number));
    const items = [{ product_id: c.product_id, name: c.p_name, price: c.p_price, bump: false }];
    for (const x of bumps) if (chosen.has(x.product_id)) items.push({ product_id: x.product_id, name: x.name, price: x.price, bump: true });
    const total = items.reduce((t, i) => t + i.price, 0);
    const s = await getSettings();
    const hours = Math.min(168, Math.max(1, Number(s.reference_hours) || 24));
    const utm = {};
    if (b.utm && typeof b.utm === "object") for (const [k, v] of Object.entries(b.utm).slice(0, 12)) utm[clean(k, 40)] = clean(v, 200);
    const id = orderId(), token = rid(18);
    const [o] = await q(
      `INSERT INTO orders (id, token, checkout_id, product_id, customer_name, customer_phone, customer_email, items, total, utm, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::text::jsonb,$9,$10::text::jsonb, now() + ($11 || ' hours')::interval) RETURNING *`,
      [id, token, c.id, c.product_id, name, phone, email, JSON.stringify(items), total, JSON.stringify(utm), String(hours)]);
    await fire("order.created", o);
    return send(res, 200, publicOrder(o, s));
  }

  if (a === "order" && req.method === "GET") {
    await expireOld();
    const o = await one(`SELECT * FROM orders WHERE id = $1`, [String(qs.id || "")]);
    if (!o || o.token !== qs.t) return fail(res, 404, "Pedido não encontrado.");
    const s = await getSettings();
    return send(res, 200, publicOrder(o, s));
  }

  if (a === "proof" && req.method === "POST") {
    const o = await one(`SELECT * FROM orders WHERE id = $1`, [String(qs.id || "")]);
    if (!o || o.token !== qs.t) return fail(res, 404, "Pedido não encontrado.");
    if (o.status === "paid") return fail(res, 409, "Este pedido já está pago.");
    if (o.status === "cancelled") return fail(res, 409, "Este pedido foi cancelado. Faz um pedido novo.");
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (!PROOF_TYPES[mime]) return fail(res, 415, "Envia uma imagem (JPG, PNG) ou um PDF.");
    const data = await readRaw(req);
    if (data.length < 200) return fail(res, 400, "O ficheiro parece vazio. Tenta novamente.");
    const fid = "prf_" + rid(12);
    await q(`INSERT INTO files (id, mime, data, size) VALUES ($1, $2, $3, $4)`, [fid, mime, data.toString("base64"), data.length]);
    const [u] = await q(`UPDATE orders SET proof_file = $1, proof_at = now(), status = 'review' WHERE id = $2 RETURNING *`, [fid, o.id]);
    const s = await getSettings();
    const site = siteUrl(req);
    const prod = await one(`SELECT name FROM products WHERE id = $1`, [u.product_id]);
    const mail = saleEmail({ site, order: u, productName: prod ? prod.name : "Produto" });
    await Promise.all([
      s.notify_email ? sendEmail({ to: s.notify_email, ...mail }) : null,
      fire("order.proof_submitted", u),
    ]);
    let redirect = "";
    const ck = u.checkout_id ? await one(`SELECT config FROM checkouts WHERE id = $1`, [u.checkout_id]) : null;
    if (ck && ck.config && ck.config.redirect_url) redirect = ck.config.redirect_url;
    return send(res, 200, { ok: true, status: u.status, redirect });
  }

  if (a === "file" && req.method === "GET") {
    const id = String(qs.id || "");
    if (!id.startsWith("pub_")) return fail(res, 404, "Ficheiro não encontrado.");
    const f = await one(`SELECT mime, data FROM files WHERE id = $1`, [id]);
    if (!f) return fail(res, 404, "Ficheiro não encontrado.");
    res.statusCode = 200;
    res.setHeader("Content-Type", f.mime);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.end(Buffer.from(f.data, "base64"));
  }

  return fail(res, 404, "Ação desconhecida.");
});
