// API pública da Midas (usada pelo checkout)
import { q, one, getSettings, expireOld, limited, hit } from "./_lib/db.js";
import { clientIp } from "./_lib/auth.js";
import { capi, money, orderCustom, utmParts } from "./_lib/meta.js";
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
      pixels: (({ facebook = "", tiktok = "", google = "", google_conversion = "", custom_head = "" }) => ({ facebook: facebook || s.meta_pixel_id || "", tiktok, google, google_conversion, custom_head }))(c.p_pixels || {}),
      business_name: s.business_name,
      reference_hours: Number(s.reference_hours) || 24,
    });
  }

  if (a === "order" && req.method === "POST") {
    const ip = clientIp(req);
    if (await limited("order:" + ip, 15, 3600)) return fail(res, 429, "Muitos pedidos seguidos a partir desta ligação. Espera um pouco e tenta outra vez.");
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
    if (await limited("orderphone:" + phone, 6, 3600)) return fail(res, 429, "Já fizeste vários pedidos com este número. Usa a referência que já recebeste ou espera um pouco.");
    await hit("order:" + ip); await hit("orderphone:" + phone);
    const chosen = new Set((Array.isArray(b.bumps) ? b.bumps : []).map(Number));
    const items = [{ product_id: c.product_id, name: c.p_name, price: c.p_price, bump: false }];
    for (const x of bumps) if (chosen.has(x.product_id)) items.push({ product_id: x.product_id, name: x.name, price: x.price, bump: true });
    const total = items.reduce((t, i) => t + i.price, 0);
    const s = await getSettings();
    const hours = Math.min(168, Math.max(1, Number(s.reference_hours) || 24));
    const utm = {};
    if (b.utm && typeof b.utm === "object") for (const [k, v] of Object.entries(b.utm).slice(0, 12)) utm[clean(k, 40)] = clean(v, 200);
    const tb = b.tracking && typeof b.tracking === "object" ? b.tracking : {};
    const tracking = {
      ip, ua: clean(req.headers["user-agent"], 400), fbp: clean(tb.fbp, 120), fbc: clean(tb.fbc, 400), sid: clean(tb.sid, 60),
      url: clean(tb.url, 500), first: tb.first && typeof tb.first === "object" ? Object.fromEntries(Object.entries(tb.first).slice(0, 10).map(([k, v]) => [clean(k, 40), clean(v, 200)])) : {},
    };
    const id = orderId(), token = rid(18);
    // Afiliado (link com ?ref=CODIGO)
    let affId = null, commission = 0;
    const ref = clean(b.ref, 40).toLowerCase();
    if (ref) {
      const af = await one(`SELECT id, commission_pct FROM affiliates WHERE code = $1 AND status = 'active'`, [ref]);
      if (af) { affId = af.id; commission = Math.round((total * af.commission_pct) / 100); }
    }
    const [o] = await q(
      `INSERT INTO orders (id, token, checkout_id, product_id, customer_name, customer_phone, customer_email, items, total, utm, expires_at, affiliate_id, commission, tracking)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::text::jsonb,$9,$10::text::jsonb, now() + ($11 || ' hours')::interval, $12, $13, $14::text::jsonb) RETURNING *`,
      [id, token, c.id, c.product_id, name, phone, email, JSON.stringify(items), total, JSON.stringify(utm), String(hours), affId, commission, JSON.stringify(tracking)]);
    await Promise.all([
      fire("order.created", o),
      capi({ event: "GerouReferencia", eventId: "ref_" + o.id, order: o, tracking, customData: orderCustom(o, s), url: tracking.url, settings: s }),
    ]);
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
    if (await limited("proof:" + clientIp(req), 20, 3600)) return fail(res, 429, "Muitos envios seguidos. Espera um pouco e tenta outra vez.");
    await hit("proof:" + clientIp(req));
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
      capi({ event: "AddPaymentInfo", eventId: "api_" + u.id, order: u, tracking: u.tracking || {}, customData: orderCustom(u, s), url: (u.tracking || {}).url, settings: s }),
    ]);
    let redirect = "";
    const ck = u.checkout_id ? await one(`SELECT config FROM checkouts WHERE id = $1`, [u.checkout_id]) : null;
    if (ck && ck.config && ck.config.redirect_url) redirect = ck.config.redirect_url;
    return send(res, 200, { ok: true, status: u.status, redirect });
  }

  // ---------- Rastreamento (funil) ----------
  if (a === "tracking" && req.method === "GET") {
    const s = await getSettings();
    const fx = Number(s.fx_rate) || 0, cur = (s.meta_currency || (fx > 0 ? "USD" : "")).toUpperCase();
    return send(res, 200, { pixel_id: s.meta_pixel_id || "", currency: cur && cur !== "AOA" && fx > 0 ? cur : "AOA", fx: cur && cur !== "AOA" && fx > 0 ? fx : 1 }, { "Cache-Control": "public, max-age=300" });
  }
  if (a === "ev" && req.method === "POST") {
    const ip = clientIp(req);
    if (await limited("ev:" + ip, 240, 3600)) return send(res, 200, { ok: false });
    await hit("ev:" + ip);
    const b = await readJson(req);
    const ALLOWED = ["PageView", "ViewContent", "InitiateCheckout"];
    const event = ALLOWED.includes(b.event) ? b.event : null;
    if (!event) return fail(res, 400, "Evento desconhecido.");
    const page = ["vsl", "checkout", "upsell", "downsell", "obrigado"].includes(b.page) ? b.page : "";
    const utm = b.utm && typeof b.utm === "object" ? b.utm : {};
    const sid = clean(b.sid, 60);
    if (event === "PageView" && page) {
      const u = utmParts(utm);
      await q(`INSERT INTO visits (sid, page, source, campaign, adset, ad) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
        [sid, page, clean(u.source, 60), clean(u.campaign.id || u.campaign.name, 160), clean(u.adset.id || u.adset.name, 160), clean(u.ad.id || u.ad.name, 160)]).catch(() => {});
    }
    const s = await getSettings();
    const tracking = { ip, ua: clean(req.headers["user-agent"], 400), fbp: clean(b.fbp, 120), fbc: clean(b.fbc, 400), sid, url: clean(b.url, 500) };
    const cd = Number(b.value) > 0 ? { ...money(Number(b.value), s), content_name: clean(b.content_name, 120) } : (b.content_name ? { content_name: clean(b.content_name, 120) } : {});
    await capi({ event, eventId: clean(b.event_id, 80), tracking, customData: cd, url: tracking.url, settings: s });
    return send(res, 200, { ok: true });
  }

  // ---------- Afiliados (público) ----------
  if (a === "brand" && req.method === "GET") {
    const s = await getSettings();
    return send(res, 200, { business_name: s.business_name, affiliate_pct: Number(s.affiliate_pct) || 30 });
  }
  if (a === "affiliate_apply" && req.method === "POST") {
    const ip = clientIp(req);
    if (await limited("aff:" + ip, 5, 3600)) return fail(res, 429, "Muitos pedidos seguidos. Tenta mais tarde.");
    const b = await readJson(req);
    const name = clean(b.name, 120), phone = normPhone(b.phone), email = clean(b.email, 160).toLowerCase(), channel = clean(b.channel, 300);
    if (name.length < 3) return fail(res, 400, "Escreve o teu nome completo.");
    if (!/^9\d{8}$/.test(phone)) return fail(res, 400, "Confirma o número de telefone (9 dígitos, começa por 9).");
    if (email && !isEmail(email)) return fail(res, 400, "Confirma o teu e-mail.");
    const dup = await one(`SELECT id FROM affiliates WHERE phone = $1`, [phone]);
    if (dup) return fail(res, 409, "Este número já tem um pedido de afiliado. Fala connosco pelo WhatsApp se precisares de ajuda.");
    await hit("aff:" + ip);
    const s = await getSettings();
    const base = (name.split(/\s+/)[0] || "aliado").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) || "aliado";
    const code = base + Math.floor(100 + Math.random() * 900);
    await q(`INSERT INTO affiliates (code, token, name, phone, email, channel, commission_pct) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [code, rid(18), name, phone, email, channel, Number(s.affiliate_pct) || 30]);
    return send(res, 200, { ok: true });
  }
  if (a === "affiliate" && req.method === "GET") {
    const af = await one(`SELECT * FROM affiliates WHERE token = $1`, [String(qs.k || "")]);
    if (!af) return fail(res, 404, "Link de afiliado inválido.");
    if (af.status !== "active") return send(res, 200, { status: af.status, name: af.name });
    const st = await one(`SELECT COUNT(*) FILTER (WHERE status='paid')::int AS sales,
        COALESCE(SUM(commission) FILTER (WHERE status='paid' AND commission_paid_at IS NULL),0)::bigint AS due,
        COALESCE(SUM(commission) FILTER (WHERE status='paid' AND commission_paid_at IS NOT NULL),0)::bigint AS paid_out,
        COALESCE(SUM(commission) FILTER (WHERE status IN ('pending','review')),0)::bigint AS waiting
      FROM orders WHERE affiliate_id = $1`, [af.id]);
    const recent = await q(`SELECT o.created_at, o.total, o.commission, o.status, o.commission_paid_at, p.name AS product
      FROM orders o LEFT JOIN products p ON p.id = o.product_id WHERE o.affiliate_id = $1 ORDER BY o.created_at DESC LIMIT 30`, [af.id]);
    const cks = await q(`SELECT c.slug, p.name, p.price FROM checkouts c JOIN products p ON p.id=c.product_id WHERE c.active AND p.active AND p.price > 0 ORDER BY c.id`);
    const s = await getSettings();
    return send(res, 200, {
      status: af.status, name: af.name, code: af.code, commission_pct: af.commission_pct, business_name: s.business_name, site: siteUrl(req),
      sales: st.sales, due: Number(st.due), paid_out: Number(st.paid_out), waiting: Number(st.waiting),
      recent: recent.map((r) => ({ ...r, status: r.status === "paid" ? (r.commission_paid_at ? "pago" : "a receber") : r.status === "cancelled" || r.status === "expired" ? "sem venda" : "a aguardar" })),
      links: cks,
    });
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
