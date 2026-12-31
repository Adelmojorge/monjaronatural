// API pública da Midas (usada pelo checkout)
import { q, one, getSettings, producerSettings, feeFor, expireOld, limited, hit } from "./_lib/db.js";
import { clientIp } from "./_lib/auth.js";
import { capi, money, orderCustom, utmParts } from "./_lib/meta.js";
import { send, fail, readJson, readRaw, query, siteUrl, orderId, rid, clean, normPhone, isEmail, wrap } from "./_lib/util.js";
import { fire } from "./_lib/hooks.js";
import { browserPixels } from "./_lib/integrations.js";
import { sendEmail, saleEmail, orderReceivedEmail, brandFromCheckout } from "./_lib/email.js";
import { ppEnabled, createReference, validSignature } from "./_lib/proxypay.js";
import { quizPublic } from "./_lib/quiz.js";
import { applyProxyPayment, syncProxyPay } from "./_lib/orders.js";

const PROOF_TYPES = { "image/jpeg": 1, "image/png": 1, "image/webp": 1, "image/heic": 1, "application/pdf": 1 };

// Para onde vai o cliente depois de enviar o comprovativo: página própria, ou upsell → downsell.
// Se o pedido já tem o produto do upsell (por ex. comprado como order bump), não o voltamos a oferecer.
async function afterPurchase(cfg, producerId, items) {
  if (cfg.redirect_url) return cfg.redirect_url;
  const has = new Set((items || []).map((i) => Number(i.product_id)));
  const page = async (id) => {
    if (!id || has.has(Number(id))) return "";
    const r = await one(`SELECT p.sales_url, (SELECT k.slug FROM checkouts k WHERE k.product_id = p.id AND k.active ORDER BY k.id LIMIT 1) AS slug
      FROM products p WHERE p.id = $1 AND p.producer_id = $2 AND p.active AND p.price > 0`, [id, producerId]);
    return r ? (r.sales_url || (r.slug ? `/p/${r.slug}` : "")) : "";
  };
  const up = await page(cfg.upsell_product_id);
  const down = await page(cfg.downsell_product_id);
  if (!up) return down ? down + (down.includes("?") ? "&" : "?") + "oferta=2" : "";
  return up + (up.includes("?") ? "&" : "?") + "oferta=1" + (down ? "&nao=" + encodeURIComponent(down + (down.includes("?") ? "&" : "?") + "oferta=2") : "");
}

async function loadCheckout(slug) {
  const c = await one(
    `SELECT c.*, p.name AS p_name, p.description AS p_description, p.price AS p_price, p.image_url AS p_image, p.pixels AS p_pixels, p.active AS p_active,
            p.type AS p_type, p.guarantee_days AS p_guarantee, pr.status AS pr_status, COALESCE(NULLIF(pr.business_name,''), pr.name) AS pr_name
       FROM checkouts c JOIN products p ON p.id = c.product_id LEFT JOIN producers pr ON pr.id = c.producer_id WHERE c.slug = $1`, [String(slug || "").toLowerCase()]);
  if (!c || !c.active || !c.p_active || !(c.p_price > 0)) return null;
  if (c.pr_status && c.pr_status !== "active") return null;
  const cfg = c.config || {};
  const bumpCfg = (Array.isArray(cfg.bumps) ? cfg.bumps : []).filter((b) => b.active !== false);
  let bumps = [];
  if (bumpCfg.length) {
    const ids = bumpCfg.map((b) => Number(b.product_id)).filter(Boolean);
    const prods = ids.length ? await q(`SELECT id, name, price, image_url, active FROM products WHERE id = ANY($1::int[]) AND producer_id = $2`, ["{" + ids.join(",") + "}", c.producer_id]) : [];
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
    id: o.id, token: o.token, status: o.status, total: o.total, items: o.items, discount: o.discount || 0, coupon: o.coupon || "",
    customer_name: o.customer_name, expires_at: o.expires_at, created_at: o.created_at,
    entity: o.pay_entity || s.entity, reference: o.pay_ref || s.reference, auto: o.pay_method === "proxypay",
  };
}

// Cupão válido para este checkout? Devolve { code, discount } ou um erro legível
async function applyCoupon(c, code, subtotal) {
  const k = String(code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30);
  if (!k) return { code: "", discount: 0 };
  const cp = await one(`SELECT * FROM coupons WHERE producer_id = $1 AND upper(code) = $2`, [c.producer_id, k]);
  const bad = (m) => { throw Object.assign(new Error(m), { status: 400 }); };
  if (!cp || !cp.active) bad("Este cupão não existe ou já não está ativo.");
  if (cp.expires_at && new Date(cp.expires_at) < new Date()) bad("Este cupão já expirou.");
  if (cp.max_uses > 0 && cp.uses >= cp.max_uses) bad("Este cupão já foi usado o número máximo de vezes.");
  if (cp.product_id && cp.product_id !== c.product_id) bad("Este cupão não é válido para este produto.");
  const base = cp.product_id ? c.p_price : subtotal;
  let discount = cp.kind === "fixed" ? cp.value : Math.round((base * cp.value) / 100);
  discount = Math.max(0, Math.min(discount, subtotal - 100));
  return { code: cp.code, discount, id: cp.id, label: cp.kind === "fixed" ? `-${cp.value} Kz` : `-${cp.value}%` };
}

export default wrap(async (req, res) => {
  const a = query(req).a;
  const qs = query(req);

  if (a === "checkout" && req.method === "GET") {
    const r = await loadCheckout(qs.slug);
    if (!r) return fail(res, 404, "Este checkout não existe ou está desativado.");
    const { c, cfg, bumps } = r;
    q(`UPDATE checkouts SET visits = visits + 1 WHERE id = $1`, [c.id]).catch(() => {});
    const s = await producerSettings(c.producer_id);
    const redirect = await afterPurchase(cfg, c.producer_id, []);
    const ip = await browserPixels(c.producer_id, c.product_id);
    const hasCoupons = cfg.coupons !== false && !!(await one(`SELECT 1 FROM coupons WHERE producer_id = $1 AND active LIMIT 1`, [c.producer_id]));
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
        redirect_url: redirect,
        footer_note: cfg.footer_note || "",
        ask_email: cfg.ask_email !== false,
        accent: cfg.accent || "",
      },
      bumps,
      coupons: hasCoupons,
      seller: { name: /(^|-)codigo-drop$/.test(c.slug) ? "Código Drop" : (c.pr_name || s.business_name), whatsapp: s.support_whatsapp || "", email: s.support_email || "" },
      auto_pay: ppEnabled(),
      pixels: (({ facebook = "", tiktok = "", google = "", google_conversion = "", custom_head = "" }) => {
        const j = (...l) => [...new Set(l.flatMap((x) => String(x || "").split(/[,\s]+/)).filter(Boolean))].join(",");
        return { facebook: j(facebook || s.meta_pixel_id, ...ip.facebook), tiktok: j(tiktok, ...ip.tiktok), google: j(google, ...ip.google), google_conversion, custom_head };
      })(c.p_pixels || {}),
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
    const subtotal = items.reduce((t, i) => t + i.price, 0);
    const cp = await applyCoupon(c, b.coupon, subtotal);
    const total = subtotal - cp.discount;
    const s = await producerSettings(c.producer_id);
    const g = await getSettings();
    const producer = s._producer;
    const hours = Math.min(168, Math.max(1, Number(g.reference_hours) || 24));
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
    const fee = feeFor(total, producer, g);
    const ref = clean(b.ref, 40).toLowerCase();
    if (ref) {
      const af = await one(`SELECT id, commission_pct FROM affiliates WHERE code = $1 AND status = 'active' AND producer_id = $2`, [ref, c.producer_id]);
      if (af) { affId = af.id; commission = Math.min(total - fee, Math.round((total * af.commission_pct) / 100)); }
    }
    // Referência única ProxyPay (confirmação automática). Se falhar, usa a referência manual da plataforma.
    let pay = { method: "manual", entity: "", ref: "" };
    if (ppEnabled()) {
      try {
        const r2 = await createReference({ amount: total, expiresAt: Date.now() + hours * 36e5, orderId: id, callbackUrl: `${siteUrl(req)}/api/p?a=proxypay` });
        pay = { method: "proxypay", entity: r2.entity, ref: r2.reference };
      } catch (e) { console.error("ProxyPay", e.message); }
    }
    const [o] = await q(
      `INSERT INTO orders (id, token, checkout_id, product_id, customer_name, customer_phone, customer_email, items, total, utm, expires_at, affiliate_id, commission, tracking,
         producer_id, discount, coupon, fee, pay_method, pay_entity, pay_ref)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::text::jsonb,$9,$10::text::jsonb, now() + ($11 || ' hours')::interval, $12, $13, $14::text::jsonb, $15, $16, $17, $18, $19, $20, $21) RETURNING *`,
      [id, token, c.id, c.product_id, name, phone, email, JSON.stringify(items), total, JSON.stringify(utm), String(hours), affId, commission, JSON.stringify(tracking),
       c.producer_id, cp.discount, cp.code, fee, pay.method, pay.entity, pay.ref]);
    if (cp.id) await q(`UPDATE coupons SET uses = uses + 1 WHERE id = $1`, [cp.id]);
    const base = r.cfg.domain ? "https://" + r.cfg.domain : siteUrl(req);
    await Promise.all([
      email ? sendEmail({ to: email, ...orderReceivedEmail({ site: siteUrl(req), order: o, link: `${base}/c/${c.slug}?o=${o.id}&t=${o.token}`, entity: o.pay_entity || s.entity, reference: o.pay_ref || s.reference, auto: o.pay_method === "proxypay", hours, brand: brandFromCheckout(c.config) }) })
        .then((x) => q(`INSERT INTO delivery_log (order_id, channel, to_addr, ok, detail) VALUES ($1,'pedido',$2,$3,$4)`, [o.id, email, !!x.ok, x.ok ? "pedido recebido" : x.error || "não enviado"])).catch(() => {}) : null,
      fire("order.created", o),
      capi({ event: "GerouReferencia", eventId: "ref_" + o.id, order: o, tracking, customData: orderCustom(o, s), url: tracking.url, settings: s }),
    ]);
    return send(res, 200, publicOrder(o, s));
  }

  if (a === "order" && req.method === "GET") {
    await expireOld();
    let o = await one(`SELECT * FROM orders WHERE id = $1`, [String(qs.id || "")]);
    if (!o || o.token !== qs.t) return fail(res, 404, "Pedido não encontrado.");
    if (o.pay_method === "proxypay" && o.status !== "paid") {
      if (await syncProxyPay(req)) o = await one(`SELECT * FROM orders WHERE id = $1`, [o.id]);
    }
    const s = await getSettings();
    return send(res, 200, publicOrder(o, s));
  }

  if (a === "coupon" && req.method === "POST") {
    const ip = clientIp(req);
    if (await limited("coupon:" + ip, 30, 3600)) return fail(res, 429, "Demasiadas tentativas. Espera um pouco.");
    await hit("coupon:" + ip);
    const b = await readJson(req);
    const r = await loadCheckout(b.slug);
    if (!r) return fail(res, 404, "Este checkout não existe ou está desativado.");
    const chosen = new Set((Array.isArray(b.bumps) ? b.bumps : []).map(Number));
    const subtotal = r.c.p_price + r.bumps.filter((x) => chosen.has(x.product_id)).reduce((t, x) => t + x.price, 0);
    const cp = await applyCoupon(r.c, b.code, subtotal);
    return send(res, 200, { code: cp.code, discount: cp.discount, label: cp.label });
  }

  // ---------- ProxyPay: aviso de pagamento (webhook) ----------
  if (a === "proxypay" && req.method === "POST") {
    const raw = await readRaw(req, 64 * 1024);
    if (!validSignature(raw, req.headers["x-signature"])) return fail(res, 401, "Assinatura inválida.");
    let pay = {};
    try { pay = JSON.parse(raw.toString("utf8")); } catch { return fail(res, 400, "JSON inválido."); }
    const r = await applyProxyPayment(req, pay);
    return send(res, 200, { ok: true, result: r.ok ? "confirmado" : r.reason });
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
    const g = await getSettings();
    const s = await producerSettings(u.producer_id);
    const site = siteUrl(req);
    const prod = await one(`SELECT name FROM products WHERE id = $1`, [u.product_id]);
    // A MidasPay (dono) confirma o pagamento; o produtor é avisado de que a venda está em análise
    const mail = saleEmail({ site, order: u, productName: prod ? prod.name : "Produto", seller: u.producer_id !== 1 ? s.business_name : "" });
    const prodMail = u.producer_id !== 1 && s.notify_email ? saleEmail({ site, order: u, productName: prod ? prod.name : "Produto", producerNote: "O cliente enviou o comprovativo. A MidasPay está a confirmar o pagamento: assim que for aprovado, o acesso é enviado ao cliente e recebes outro e-mail." }) : null;
    await Promise.all([
      g.notify_email ? sendEmail({ to: g.notify_email, ...mail }) : null,
      prodMail ? sendEmail({ to: s.notify_email, ...prodMail, subject: "⏳ Comprovativo recebido: " + mail.subject.replace(/^💰 Venda realizada: /, "") }) : null,
      fire("order.proof_submitted", u),
      capi({ event: "AddPaymentInfo", eventId: "api_" + u.id, order: u, tracking: u.tracking || {}, customData: orderCustom(u, s), url: (u.tracking || {}).url, settings: s }),
    ]);
    const ck = u.checkout_id ? await one(`SELECT config, producer_id FROM checkouts WHERE id = $1`, [u.checkout_id]) : null;
    const redirect = ck ? await afterPurchase(ck.config || {}, ck.producer_id, u.items) : "";
    return send(res, 200, { ok: true, status: u.status, redirect: redirect || "none" });
  }

  // ---------- Rastreamento (funil) ----------
  if (a && a.startsWith("quiz")) { if (await quizPublic(a, { req, res, qs })) return; }
  if (a === "tracking" && req.method === "GET") {
    let pid = 1, prodId = null;
    if (qs.quiz) { const z = await one(`SELECT producer_id FROM quizzes WHERE slug = $1`, [clean(qs.quiz, 80).toLowerCase()]); if (z) pid = z.producer_id; }
    if (qs.slug) { const ck = await one(`SELECT producer_id, product_id FROM checkouts WHERE slug = $1`, [clean(qs.slug, 80).toLowerCase()]); if (ck) { pid = ck.producer_id; prodId = ck.product_id; } }
    const s = await producerSettings(pid);
    const ip = await browserPixels(pid, prodId);
    const fx = Number(s.fx_rate) || 0, cur = (s.meta_currency || (fx > 0 ? "USD" : "")).toUpperCase();
    return send(res, 200, { pixel_id: s.meta_pixel_id || "", extra: { facebook: ip.facebook, tiktok: ip.tiktok, google: ip.google }, utmify: ip.utmify, currency: cur && cur !== "AOA" && fx > 0 ? cur : "AOA", fx: cur && cur !== "AOA" && fx > 0 ? fx : 1 }, { "Cache-Control": "public, max-age=300" });
  }
  if (a === "ev" && req.method === "POST") {
    const ip = clientIp(req);
    if (await limited("ev:" + ip, 240, 3600)) return send(res, 200, { ok: false });
    await hit("ev:" + ip);
    const b = await readJson(req);
    const ALLOWED = ["PageView", "ViewContent", "InitiateCheckout"];
    const event = ALLOWED.includes(b.event) ? b.event : null;
    if (!event) return fail(res, 400, "Evento desconhecido.");
    const page = ["vsl", "checkout", "upsell", "downsell", "obrigado", "quiz"].includes(b.page) ? b.page : "";
    const utm = b.utm && typeof b.utm === "object" ? b.utm : {};
    const sid = clean(b.sid, 60);
    let pid = 1;
    if (page === "checkout" && b.slug) {
      const ck = await one(`SELECT producer_id FROM checkouts WHERE slug = $1`, [clean(b.slug, 80).toLowerCase()]);
      if (ck) pid = ck.producer_id;
    }
    if (page === "quiz" && b.slug) {
      const z = await one(`SELECT producer_id FROM quizzes WHERE slug = $1`, [clean(b.slug, 80).toLowerCase()]);
      if (z) pid = z.producer_id;
    }
    if (event === "PageView" && page) {
      const u = utmParts(utm);
      await q(`INSERT INTO visits (sid, page, source, campaign, adset, ad, producer_id) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
        [sid, page, clean(u.source, 60), clean(u.campaign.id || u.campaign.name, 160), clean(u.adset.id || u.adset.name, 160), clean(u.ad.id || u.ad.name, 160), pid]).catch(() => {});
    }
    const s = await producerSettings(pid);
    const tracking = { ip, ua: clean(req.headers["user-agent"], 400), fbp: clean(b.fbp, 120), fbc: clean(b.fbc, 400), sid, url: clean(b.url, 500) };
    const cd = Number(b.value) > 0 ? { ...money(Number(b.value), s), content_name: clean(b.content_name, 120) } : (b.content_name ? { content_name: clean(b.content_name, 120) } : {});
    await capi({ event, eventId: clean(b.event_id, 80), tracking, customData: cd, url: tracking.url, settings: s });
    return send(res, 200, { ok: true });
  }

  // ---------- Afiliados (público) ----------
  if (a === "brand" && req.method === "GET") {
    const pid = Number(qs.p) || 1;
    const pr = await one(`SELECT id, status FROM producers WHERE id = $1`, [pid]);
    if (!pr || pr.status !== "active") return fail(res, 404, "Programa de afiliados não encontrado.");
    const s = await producerSettings(pid);
    const prods = await q(`SELECT p.name, p.price, p.image_url, p.aff_pct FROM products p WHERE p.producer_id = $1 AND p.active AND p.price > 0 AND p.marketplace ORDER BY p.id LIMIT 12`, [pid]);
    return send(res, 200, { business_name: s.business_name, affiliate_pct: Number(s.affiliate_pct) || 30, products: prods });
  }
  if (a === "market" && req.method === "GET") {
    const rows = await q(`SELECT p.id, p.name, p.description, p.price, p.image_url, p.type, p.category, p.producer_id, p.aff_pct, p.sales_url,
        COALESCE(NULLIF(pr.business_name,''), pr.name) AS producer_name, pr.settings->>'affiliate_pct' AS pr_pct,
        (SELECT c.slug FROM checkouts c WHERE c.product_id = p.id AND c.active ORDER BY c.id LIMIT 1) AS slug,
        (SELECT COUNT(*)::int FROM orders o WHERE o.product_id = p.id AND o.status = 'paid') AS sales
      FROM products p JOIN producers pr ON pr.id = p.producer_id
      WHERE p.marketplace AND p.active AND p.price > 0 AND pr.status = 'active' ORDER BY sales DESC, p.id DESC LIMIT 200`);
    const g = await getSettings();
    return send(res, 200, rows.filter((r) => r.slug).map((r) => {
      const pct = r.aff_pct || Number(r.producer_id === 1 ? g.affiliate_pct : r.pr_pct) || 30;
      return { id: r.id, name: r.name, description: r.description, price: r.price, image_url: r.image_url, type: r.type, category: r.category, producer_id: r.producer_id,
        producer_name: r.producer_name, slug: r.slug, sales_url: r.sales_url || `/p/${r.slug}`, commission_pct: pct, commission: Math.round((r.price * pct) / 100), hot: r.sales >= 10 };
    }), { "Cache-Control": "public, max-age=60" });
  }
  if (a === "affiliate_apply" && req.method === "POST") {
    const ip = clientIp(req);
    if (await limited("aff:" + ip, 5, 3600)) return fail(res, 429, "Muitos pedidos seguidos. Tenta mais tarde.");
    const b = await readJson(req);
    const name = clean(b.name, 120), phone = normPhone(b.phone), email = clean(b.email, 160).toLowerCase(), channel = clean(b.channel, 300);
    if (name.length < 3) return fail(res, 400, "Escreve o teu nome completo.");
    if (!/^9\d{8}$/.test(phone)) return fail(res, 400, "Confirma o número de telefone (9 dígitos, começa por 9).");
    if (email && !isEmail(email)) return fail(res, 400, "Confirma o teu e-mail.");
    const pid = Number(b.producer_id) || 1;
    const pr = await one(`SELECT id, status FROM producers WHERE id = $1`, [pid]);
    if (!pr || pr.status !== "active") return fail(res, 404, "Este programa de afiliados não está disponível.");
    const dup = await one(`SELECT id FROM affiliates WHERE phone = $1 AND producer_id = $2`, [phone, pid]);
    if (dup) return fail(res, 409, "Este número já tem um pedido de afiliado para este produtor. Fala connosco pelo WhatsApp se precisares de ajuda.");
    await hit("aff:" + ip);
    const s = await producerSettings(pid);
    const pp = Number(b.product_id) ? await one(`SELECT aff_pct FROM products WHERE id = $1 AND producer_id = $2 AND marketplace`, [Number(b.product_id), pid]) : null;
    const base = (name.split(/\s+/)[0] || "aliado").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) || "aliado";
    const code = base + Math.floor(100 + Math.random() * 900);
    await q(`INSERT INTO affiliates (code, token, name, phone, email, channel, commission_pct, producer_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [code, rid(18), name, phone, email, channel, (pp && pp.aff_pct) || Number(s.affiliate_pct) || 30, pid]);
    if (s.notify_email) sendEmail({ to: s.notify_email, subject: `Novo pedido de afiliado: ${name}`, html: `<p><b>${name}</b> (+244 ${phone}) quer ser teu afiliado.</p><p>${channel ? "Onde vai divulgar: " + channel : ""}</p><p><a href="${siteUrl(req)}/midas#/afiliados">Aprovar no painel</a></p>` }).catch(() => {});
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
    const cks = await q(`SELECT c.slug, p.name, p.price FROM checkouts c JOIN products p ON p.id=c.product_id WHERE c.producer_id = $1 AND c.active AND p.active AND p.price > 0 ORDER BY c.id`, [af.producer_id]);
    const s = await producerSettings(af.producer_id);
    const g = await getSettings();
    const released = await one(`SELECT COALESCE(SUM(commission),0)::bigint AS v FROM orders WHERE affiliate_id = $1 AND status='paid' AND commission_paid_at IS NULL AND paid_at <= now() - ($2 || ' days')::interval`, [af.id, String(Number(g.release_days) || 0)]);
    const wreq = await one(`SELECT COALESCE(SUM(amount),0)::bigint AS v FROM withdrawals WHERE kind='affiliate' AND affiliate_id = $1 AND status='requested'`, [af.id]);
    return send(res, 200, {
      main_page: af.producer_id === 1, bank: af.bank || {}, can_withdraw: af.producer_id !== 1, withdraw_min: Number(g.withdraw_min) || 0,
      available: Math.max(0, Number(released.v) - Number(wreq.v)), requested: Number(wreq.v),
      status: af.status, name: af.name, code: af.code, commission_pct: af.commission_pct, business_name: s.business_name, site: siteUrl(req),
      sales: st.sales, due: Number(st.due), paid_out: Number(st.paid_out), waiting: Number(st.waiting),
      recent: recent.map((r) => ({ ...r, status: r.status === "paid" ? (r.commission_paid_at ? "pago" : "a receber") : r.status === "cancelled" || r.status === "expired" ? "sem venda" : "a aguardar" })),
      links: cks,
    });
  }

  if (a === "affiliate_withdraw" && req.method === "POST") {
    const b = await readJson(req);
    const af = await one(`SELECT * FROM affiliates WHERE token = $1 AND status = 'active'`, [String(b.k || "")]);
    if (!af) return fail(res, 404, "Link de afiliado inválido.");
    if (af.producer_id === 1) return fail(res, 400, "As comissões deste programa são pagas diretamente pelo produtor.");
    const iban = String(b.iban || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 34), holder = clean(b.holder, 120);
    if (!/^AO\d{23}$/.test(iban) && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return fail(res, 400, "Confirma o IBAN (em Angola começa por AO06 e tem 25 caracteres).");
    if (holder.length < 3) return fail(res, 400, "Escreve o nome do titular da conta.");
    const g = await getSettings();
    const released = await one(`SELECT COALESCE(SUM(commission),0)::bigint AS v FROM orders WHERE affiliate_id = $1 AND status='paid' AND commission_paid_at IS NULL AND paid_at <= now() - ($2 || ' days')::interval`, [af.id, String(Number(g.release_days) || 0)]);
    const wreq = await one(`SELECT COALESCE(SUM(amount),0)::bigint AS v FROM withdrawals WHERE kind='affiliate' AND affiliate_id = $1 AND status='requested'`, [af.id]);
    const amount = Number(released.v) - Number(wreq.v);
    if (amount <= 0) return fail(res, 400, "Ainda não tens comissões disponíveis para levantar.");
    if (amount < (Number(g.withdraw_min) || 0)) return fail(res, 400, `O mínimo para levantar é ${String(g.withdraw_min).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} Kz.`);
    const bank = { iban, holder };
    await q(`UPDATE affiliates SET bank = $1::text::jsonb WHERE id = $2`, [JSON.stringify(bank), af.id]);
    await q(`INSERT INTO withdrawals (kind, producer_id, affiliate_id, amount, bank) VALUES ('affiliate',$1,$2,$3,$4::text::jsonb)`, [af.producer_id, af.id, amount, JSON.stringify(bank)]);
    return send(res, 200, { ok: true, amount });
  }

  // Página de acesso de um pedido pago (link enviado pelo WhatsApp)
  if (a === "access" && req.method === "GET") {
    if (await limited("acc:" + clientIp(req), 60, 600)) return fail(res, 429, "Muitos pedidos. Espera um pouco.");
    await hit("acc:" + clientIp(req));
    const o = await one(`SELECT id, token, status, items, customer_name, customer_email FROM orders WHERE id = $1`, [String(qs.o || "").slice(0, 40)]);
    if (!o || !qs.t || o.token !== String(qs.t)) return fail(res, 404, "Não encontrámos este pedido. Confirma o link que recebeste.");
    if (o.status !== "paid") return fail(res, 409, "O pagamento deste pedido ainda não foi confirmado.");
    const ids = (o.items || []).map((i) => Number(i.product_id)).filter(Boolean);
    const prods = ids.length ? await q(`SELECT id, name, image_url, delivery, delivery_url, delivery_note FROM products WHERE id = ANY($1::int[])`, ["{" + ids.join(",") + "}"]) : [];
    const site = siteUrl(req);
    res.setHeader("Cache-Control", "no-store");
    return send(res, 200, {
      order: o.id, name: String(o.customer_name || "").split(" ")[0], email: o.customer_email || "",
      products: prods.map((p) => ({
        name: p.name, image_url: p.image_url || "", note: p.delivery_note || "",
        url: p.delivery === "area" ? `${site}/aluno?e=${encodeURIComponent(o.customer_email || "")}&o=${encodeURIComponent(o.id)}` : p.delivery_url || "",
        area: p.delivery === "area",
      })),
    });
  }

  // Página de vendas automática de um produto (/p/:slug do checkout)
  if (a === "product_page" && req.method === "GET") {
    const p = await one(`SELECT p.id, p.name, p.description, p.price, p.image_url, p.gallery, p.headline, p.benefits, p.guarantee_days, p.type, p.sales_url, p.testimonials, p.faq,
        c.slug, c.producer_id, COALESCE(NULLIF(pr.business_name,''), pr.name) AS seller, pr.status AS pr_status
      FROM checkouts c JOIN products p ON p.id = c.product_id LEFT JOIN producers pr ON pr.id = c.producer_id
      WHERE c.slug = $1 AND c.active AND p.active`, [String(qs.slug || "").toLowerCase().slice(0, 80)]);
    if (!p || (p.pr_status && p.pr_status !== "active")) return fail(res, 404, "Este produto não existe ou não está à venda.");
    const s = await producerSettings(p.producer_id);
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    return send(res, 200, {
      name: p.name, description: p.description, price: p.price, image_url: p.image_url, gallery: Array.isArray(p.gallery) ? p.gallery : [],
      headline: p.headline, benefits: String(p.benefits || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12),
      guarantee_days: p.guarantee_days, type: p.type, checkout: "/c/" + p.slug, seller: p.seller || s.business_name || "",
      whatsapp: s.support_whatsapp || "",
      testimonials: Array.isArray(p.testimonials) ? p.testimonials : [], faq: Array.isArray(p.faq) ? p.faq : [],
    });
  }

  if (a === "file" && req.method === "GET") {
    const id = String(qs.id || "");
    if (!id.startsWith("pub_")) return fail(res, 404, "Ficheiro não encontrado.");
    const f = await one(`SELECT mime, data FROM files WHERE id = $1`, [id]);
    if (!f) return fail(res, 404, "Ficheiro não encontrado.");
    if (f.mime.startsWith("moved:")) {
      res.statusCode = 301; res.setHeader("Location", f.mime.slice(6)); res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.end();
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", f.mime);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.end(Buffer.from(f.data, "base64"));
  }

  return fail(res, 404, "Ação desconhecida.");
});
