// API do painel MidasPay (protegida por sessão). Cada produtor só vê e altera o que é seu.
// A conta-dona (role "owner") vê ainda a área "Plataforma": confirmar pagamentos, produtores, saques e taxas.
import { q, one, getSettings, setSettings, producerSettings, setProducerSettings, expireOld, limited, hit, clearHits } from "./_lib/db.js";
import { send, fail, readJson, readRaw, query, siteUrl, rid, clean, slugify, safeUrl, isEmail, normPhone, kz, wrap } from "./_lib/util.js";
import { passwordOk, passwordStrength, clientIp, sha256 } from "./_lib/auth.js";
import { currentProducer, producerCookie, checkLogin, setPassword, bumpSession, publicProducer } from "./_lib/account.js";
import { hashPassword } from "./_lib/auth.js";
import { fire, testHook, EVENTS } from "./_lib/hooks.js";
import { sendEmail, recoveryEmail, saleEmail, resetEmail, welcomeEmail, brandFromCheckout } from "./_lib/email.js";
import { capi, adAccountInfo, insights, entityStatus, setEntityStatus, utmParts } from "./_lib/meta.js";
const dstr = (d) => d.toISOString().slice(0, 10);
import { markPaid, finance, syncProxyPay, deliverAccess } from "./_lib/orders.js";
import { saveImage, saveFile, moveOldImages, blobOn } from "./_lib/files.js";
import { KINDS, utmifyPayload, sendUtmify } from "./_lib/integrations.js";
import { sendTemplate, waPhone } from "./_lib/whatsapp.js";
import { ppEnabled, ppEntity } from "./_lib/proxypay.js";
import { quizAdmin } from "./_lib/quiz.js";
import { courseForProduct, courseTree, ytId } from "./_lib/courses.js";

function resendHelp(err, to) {
  if (/own email|testing emails|verify a domain/i.test(err || "")) {
    return `O Resend só envia para o e-mail da tua conta Resend até verificares um domínio. Não foi possível enviar para ${to}.`;
  }
  return "O Resend recusou o envio" + (err ? `: ${err}` : ". Confirma a chave e o remetente.");
}

const clearCookie = () => `midas_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
const STATUSES = ["pending", "review", "paid", "cancelled", "expired", "refunded"];
const TYPES = ["curso", "ebook", "mentoria", "comunidade", "evento", "servico", "assinatura", "outro"];
const DELIVERY = ["area", "link", "manual"];
const ORDER_COLS = `o.id, o.token, o.checkout_id, o.product_id, o.producer_id, o.customer_name, o.customer_phone, o.customer_email, o.items, o.total, o.status,
  (o.proof_file IS NOT NULL) AS has_proof, o.utm, o.notes, o.recovery_count, o.recovered_at, o.expires_at, o.proof_at, o.paid_at, o.cancelled_at, o.refunded_at, o.created_at,
  o.affiliate_id, o.commission, o.discount, o.coupon, o.fee, o.pay_method, o.pay_entity, o.pay_ref,
  (SELECT name FROM affiliates af WHERE af.id = o.affiliate_id) AS affiliate_name,
  (SELECT COALESCE(NULLIF(business_name,''), name) FROM producers pr WHERE pr.id = o.producer_id) AS producer_name,
  p.name AS product_name, c.slug AS checkout_slug, c.config->>'domain' AS checkout_domain`;

function cleanPixels(px = {}) {
  return {
    facebook: clean(px.facebook, 40).replace(/[^0-9,\s]/g, ""),
    facebook_token: clean(px.facebook_token, 400),
    tiktok: clean(px.tiktok, 40).replace(/[^A-Za-z0-9,\s]/g, ""),
    google: clean(px.google, 80).replace(/[^A-Za-z0-9\-/,\s]/g, ""),
    google_conversion: clean(px.google_conversion, 120).replace(/[^A-Za-z0-9\-/_]/g, ""),
    custom_head: String(px.custom_head || "").slice(0, 8000),
  };
}

// Domínio próprio do checkout (ex.: checkout.codedropstudio.online), usado nos links de recuperação e partilha
const cleanHost = (h) => {
  const v = String(h || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v) ? v.slice(0, 120) : "";
};
const checkoutBase = (req, domain) => (domain ? "https://" + domain : siteUrl(req));
function cleanCheckoutConfig(cfg = {}) {
  return {
    domain: cleanHost(cfg.domain),
    // Marca nos e-mails ao cliente (em vez da MidasPay)
    brand: clean(cfg.brand, 60),
    brand_logo: safeUrl(cfg.brand_logo),
    brand_banner: safeUrl(cfg.brand_banner),
    brand_site: safeUrl(cfg.brand_site),
    brand_support: safeUrl(cfg.brand_support),
    brand_from: /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(String(cfg.brand_from || "").trim()) ? String(cfg.brand_from).trim().slice(0, 120) : "",
    brand_color: /^#[0-9a-f]{6}$/i.test(cfg.brand_color || "") ? cfg.brand_color : "",
    brand_accent: /^#[0-9a-f]{6}$/i.test(cfg.brand_accent || "") ? cfg.brand_accent : "",
    brand_ink: /^#[0-9a-f]{6}$/i.test(cfg.brand_ink || "") ? cfg.brand_ink : "",
    title: clean(cfg.title, 120),
    subtitle: clean(cfg.subtitle, 220),
    banner_url: safeUrl(cfg.banner_url),
    badges: (Array.isArray(cfg.badges) ? cfg.badges : String(cfg.badges || "").split(",")).map((b) => clean(b, 30)).filter(Boolean).slice(0, 4),
    guarantee_days: Math.max(0, Math.min(365, Number(cfg.guarantee_days) || 0)),
    cta_text: clean(cfg.cta_text, 60),
    redirect_url: safeUrl(cfg.redirect_url),
    footer_note: clean(cfg.footer_note, 240),
    ask_email: cfg.ask_email !== false,
    coupons: cfg.coupons !== false,
    accent: /^#[0-9a-f]{6}$/i.test(cfg.accent || "") ? cfg.accent : "",
    upsell_product_id: Number(cfg.upsell_product_id) || 0,
    downsell_product_id: Number(cfg.upsell_product_id) ? Number(cfg.downsell_product_id) || 0 : 0,
    bumps: (Array.isArray(cfg.bumps) ? cfg.bumps : []).slice(0, 3).map((b) => ({
      product_id: Number(b.product_id) || 0,
      title: clean(b.title, 80),
      description: clean(b.description, 200),
      price: Math.max(0, Math.round(Number(b.price) || 0)),
      image_url: safeUrl(b.image_url),
      active: b.active !== false,
    })).filter((b) => b.product_id),
  };
}

function cleanBank(b = {}) {
  const iban = String(b.iban || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 34);
  return { iban, holder: clean(b.holder, 120), bank: clean(b.bank, 60), express: normPhone(b.express || "").slice(0, 9) };
}
const ibanOk = (iban) => /^AO\d{23}$/.test(iban) || /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban);

export default wrap(async (req, res) => {
  const qs = query(req);
  const a = qs.a;
  const M = req.method;
  const ip = clientIp(req);

  // ---------- Entrar / criar conta ----------
  if (a === "login" && M === "POST") {
    if (await limited("login:" + ip, 8, 900)) return fail(res, 429, "Demasiadas tentativas. Por segurança, espera 15 minutos e tenta outra vez.");
    const b = await readJson(req);
    const p = await checkLogin(b.email, b.password);
    if (!p) {
      await hit("login:" + ip);
      await new Promise((r) => setTimeout(r, 700));
      return fail(res, 401, b.email ? "E-mail ou palavra-passe errados." : "Palavra-passe incorreta.");
    }
    if (p.status === "blocked") return fail(res, 403, "Esta conta está suspensa. Fala com o suporte da MidasPay.");
    await clearHits("login:" + ip);
    await q(`UPDATE producers SET last_login = now() WHERE id = $1`, [p.id]);
    const v = p.id === 1 ? Number((await getSettings()).session_v || 1) : Number(p.session_v || 1);
    return send(res, 200, { ok: true }, { "Set-Cookie": producerCookie(req, p.id, v) });
  }
  if (a === "register" && M === "POST") {
    const g = await getSettings();
    if (g.signup_open === false) return fail(res, 403, "As inscrições de novos produtores estão fechadas de momento.");
    if (await limited("register:" + ip, 5, 3600)) return fail(res, 429, "Muitas contas criadas a partir desta ligação. Tenta mais tarde.");
    const b = await readJson(req);
    const name = clean(b.name, 100), email = clean(b.email, 160).toLowerCase(), phone = normPhone(b.phone), biz = clean(b.business_name, 80);
    const pw = String(b.password || "");
    if (name.length < 3 || !/\s/.test(name)) return fail(res, 400, "Escreve o teu nome e apelido.");
    if (!isEmail(email)) return fail(res, 400, "Confirma o teu e-mail.");
    if (phone && !/^9\d{8}$/.test(phone)) return fail(res, 400, "O WhatsApp tem 9 dígitos e começa por 9.");
    if (pw.length < 8) return fail(res, 400, "A palavra-passe precisa de pelo menos 8 caracteres.");
    if (await one(`SELECT id FROM producers WHERE lower(email) = $1`, [email])) return fail(res, 409, "Já existe uma conta com este e-mail. Entra ou recupera a palavra-passe.");
    await hit("register:" + ip);
    const [p] = await q(`INSERT INTO producers (email, name, business_name, phone, pw_hash, status, last_login) VALUES ($1,$2,$3,$4,$5,$6, now()) RETURNING *`,
      [email, name, biz || name, phone, hashPassword(pw), g.signup_review ? "pending" : "active"]);
    sendEmail({ to: email, ...welcomeEmail({ site: siteUrl(req), name }) }).catch(() => {});
    if (g.notify_email) sendEmail({ to: g.notify_email, subject: `Novo produtor na MidasPay: ${biz || name}`, html: `<p><b>${name}</b> (${email}${phone ? ", " + phone : ""}) criou uma conta de produtor${g.signup_review ? " e aguarda aprovação" : ""}.</p>` }).catch(() => {});
    return send(res, 200, { ok: true }, { "Set-Cookie": producerCookie(req, p.id, 1) });
  }
  if (a === "logout") return send(res, 200, { ok: true }, { "Set-Cookie": clearCookie() });

  // ---------- Recuperar a palavra-passe (link por e-mail, 30 min, uso único) ----------
  if (a === "reset_request" && M === "POST") {
    if (await limited("reset:" + ip, 3, 3600) || await limited("reset:all", 12, 3600)) return fail(res, 429, "Já pediste vários links. Espera uma hora e verifica o teu e-mail (e a pasta de spam).");
    await hit("reset:" + ip); await hit("reset:all");
    const b = await readJson(req);
    const email = clean(b.email, 160).toLowerCase();
    const s = await getSettings();
    const base = process.env.VERCEL ? (process.env.SITE_URL || siteUrl(req)).replace(/\/$/, "") : siteUrl(req);
    const owner = await one(`SELECT email FROM producers WHERE id = 1`);
    const token = rid(32);
    let to = "";
    if (!email || (owner && owner.email === email)) {
      to = s.notify_email || process.env.ADMIN_EMAIL || "";
      if (!to || !process.env.RESEND_API_KEY) return fail(res, 400, "Não há e-mail de recuperação configurado. Na Vercel, muda o ADMIN_PASSWORD e volta a publicar.");
      await setSettings({ reset_hash: sha256(token), reset_exp: Date.now() + 30 * 60 * 1000 });
    } else {
      const p = await one(`SELECT id, email FROM producers WHERE lower(email) = $1 AND id <> 1`, [email]);
      if (!process.env.RESEND_API_KEY) return fail(res, 400, "O envio de e-mails ainda não está configurado. Fala com o suporte da MidasPay.");
      // Não revelamos se o e-mail existe
      if (!p) return send(res, 200, { ok: true, to: email });
      await q(`UPDATE producers SET reset_hash = $1, reset_exp = $2 WHERE id = $3`, [sha256(token), Date.now() + 30 * 60 * 1000, p.id]);
      to = p.email;
    }
    const r = await sendEmail({ to, ...resetEmail({ site: base, link: `${base}/midas?reset=${token}` }) });
    if (!r.ok) return fail(res, 502, "Não foi possível enviar o e-mail agora. Tenta daqui a pouco.");
    const [u, d] = to.split("@");
    return send(res, 200, { ok: true, to: u.slice(0, 2) + "•••" + u.slice(-1) + "@" + d });
  }
  if (a === "reset_confirm" && M === "POST") {
    if (await limited("resetc:" + ip, 10, 900)) return fail(res, 429, "Demasiadas tentativas. Espera 15 minutos.");
    const b = await readJson(req);
    const h = sha256(String(b.token || ""));
    const s = await getSettings();
    let p = null;
    if (s.reset_hash && Number(s.reset_exp) > Date.now() && h === s.reset_hash) p = await one(`SELECT * FROM producers WHERE id = 1`);
    else p = await one(`SELECT * FROM producers WHERE reset_hash = $1 AND reset_exp > $2 AND id <> 1`, [h, Date.now()]);
    if (!p) { await hit("resetc:" + ip); return fail(res, 400, "Este link já não é válido (expirou ou já foi usado). Pede um novo."); }
    const pw = String(b.password || "");
    if (p.id === 1 && (pw.length < 10 || passwordStrength(pw) < 3)) return fail(res, 400, "Usa pelo menos 10 caracteres, misturando maiúsculas, minúsculas, números ou símbolos.");
    if (pw.length < 8) return fail(res, 400, "Usa pelo menos 8 caracteres.");
    const v = await setPassword(p, pw);
    await clearHits("login:" + ip);
    return send(res, 200, { ok: true }, { "Set-Cookie": producerCookie(req, p.id, v) });
  }
  if (a === "platform_public") {
    const g = await getSettings();
    return send(res, 200, { signup_open: g.signup_open !== false, fee_pct: Number(g.platform_fee_pct) || 0, fee_fixed: Number(g.platform_fee_fixed) || 0, release_days: Number(g.release_days) || 0, whatsapp: g.platform_whatsapp || "" }, { "Cache-Control": "public, max-age=120" });
  }

  // ======================================================================
  const me = await currentProducer(req);
  if (!me) return fail(res, 401, "Sessão terminada. Entra novamente.");
  const P = me.id;
  const OWNER = me.role === "owner";
  const S0 = await producerSettings(P);
  const G = await getSettings();
  const ownerOnly = () => { if (!OWNER) throw Object.assign(new Error("Só a administração da MidasPay pode fazer isto."), { status: 403 }); };

  if (a === "logout_all" && M === "POST") {
    const v = await bumpSession(me);
    return send(res, 200, { ok: true }, { "Set-Cookie": producerCookie(req, P, v) });
  }
  if (a === "me") {
    const [prods, cks, area, paid] = await Promise.all([
      one(`SELECT COUNT(*)::int AS n FROM products WHERE producer_id = $1`, [P]),
      one(`SELECT COUNT(*)::int AS n, COALESCE(SUM(visits),0)::int AS v FROM checkouts WHERE producer_id = $1`, [P]),
      one(`SELECT COUNT(*)::int AS n FROM m_lessons l JOIN m_modules m ON m.id = l.module_id JOIN m_courses c ON c.id = m.course_id WHERE c.producer_id = $1`, [P]),
      one(`SELECT COUNT(*)::int AS n FROM orders WHERE producer_id = $1 AND status = 'paid'`, [P]),
    ]);
    const delivers = await one(`SELECT COUNT(*)::int AS n FROM products WHERE producer_id = $1 AND (delivery <> 'area' OR delivery_url <> '' OR delivery_note <> '')`, [P]);
    const bank = me.bank || {};
    return send(res, 200, {
      ok: true, producer: publicProducer(me),
      onboarding: { product: prods.n > 0, content: area.n > 0 || delivers.n > 0, checkout: cks.v > 0 || paid.n > 0, bank: !!bank.iban, first_sale: paid.n > 0 },
      platform: { fee_pct: me.fee_pct !== null && me.fee_pct !== undefined ? Number(me.fee_pct) : Number(G.platform_fee_pct) || 0, fee_fixed: OWNER ? 0 : Number(G.platform_fee_fixed) || 0, release_days: Number(G.release_days) || 0, auto_pay: ppEnabled(), whatsapp: G.platform_whatsapp || "" },
    });
  }
  if (a === "password_change" && M === "POST") {
    if (await limited("login:" + ip, 8, 900)) return fail(res, 429, "Demasiadas tentativas. Espera 15 minutos.");
    const b = await readJson(req);
    const ok = P === 1 ? passwordOk(b.current, G.admin_pw_hash) : (() => { try { return passwordOk(b.current, me.pw_hash); } catch { return false; } })();
    if (!ok) { await hit("login:" + ip); return fail(res, 400, "A palavra-passe atual está errada."); }
    const pw = String(b.password || "");
    if (pw.length < 10 || passwordStrength(pw) < 3) return fail(res, 400, "Usa pelo menos 10 caracteres, misturando maiúsculas, minúsculas, números ou símbolos.");
    const v = await setPassword(me, pw);
    return send(res, 200, { ok: true }, { "Set-Cookie": producerCookie(req, P, v) });
  }
  if (a === "profile_save" && M === "POST") {
    const b = await readJson(req);
    const name = clean(b.name, 100), phone = normPhone(b.phone);
    if (name.length < 3) return fail(res, 400, "Escreve o teu nome.");
    if (phone && !/^9\d{8}$/.test(phone)) return fail(res, 400, "O WhatsApp tem 9 dígitos e começa por 9.");
    let email = me.email;
    if (b.email !== undefined) {
      email = clean(b.email, 160).toLowerCase();
      if (!isEmail(email)) return fail(res, 400, "Confirma o e-mail.");
      const clash = await one(`SELECT id FROM producers WHERE lower(email) = $1 AND id <> $2`, [email, P]);
      if (clash) return fail(res, 409, "Já existe outra conta com este e-mail.");
    }
    const [p] = await q(`UPDATE producers SET name = $1, phone = $2, email = $3 WHERE id = $4 RETURNING *`, [name, phone, email, P]);
    return send(res, 200, publicProducer(p));
  }
  if (a === "avatar_save" && M === "POST") {
    const b = await readJson(req);
    const url = safeUrl(b.avatar_url);
    if (url && !/^\/api\/p\?a=file&id=pub_[A-Za-z0-9_-]+$/.test(url) && !/^https:\/\//.test(url)) return fail(res, 400, "Imagem inválida.");
    const [p] = await q(`UPDATE producers SET avatar_url = $1 WHERE id = $2 RETURNING *`, [url, P]);
    return send(res, 200, publicProducer(p));
  }
  // Abre a área de membros Código Drop já como administrador (só a conta-dona). Link de uso único, 2 minutos.
  if (a === "codedrop_sso" && M === "POST") {
    if (!OWNER) return fail(res, 403, "Esta área de membros pertence à conta-dona.");
    const token = rid(32);
    await setSettings({ sso_hash: sha256(token), sso_exp: Date.now() + 2 * 60 * 1000 });
    const host = process.env.MEMBROS_URL || "https://membros.codedropstudio.online";
    return send(res, 200, { url: `${host.replace(/\/$/, "")}/api/m?a=sso&t=${token}` });
  }
  if (a === "my_courses") {
    const rows = await q(`SELECT c.id, c.slug, c.title, c.config, p.id AS product_id, p.name AS product_name, p.image_url, p.delivery,
        (SELECT COUNT(*)::int FROM m_lessons l JOIN m_modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lessons,
        (SELECT COUNT(*)::int FROM m_modules m WHERE m.course_id = c.id) AS modules,
        (SELECT COUNT(DISTINCT lower(o.customer_email))::int FROM orders o WHERE o.status='paid' AND o.customer_email <> '' AND (o.product_id = p.id OR o.items @> ('[{"product_id":' || p.id || '}]')::jsonb)) AS students
      FROM m_courses c LEFT JOIN products p ON p.id = (c.config->>'product_id')::int
      WHERE c.producer_id = $1 AND (p.producer_id = $1 OR p.id IS NULL) ORDER BY c.id`, [P]);
    return send(res, 200, rows.map((r) => ({ ...r, own_area: r.slug === "codigo-drop", own_url: r.slug === "codigo-drop" ? (process.env.MEMBROS_URL || "https://membros.codedropstudio.online") : "" })));
  }

  // ---------- Estado da configuração ----------
  if (a === "health") {
    let db = true;
    try { await q("SELECT 1"); } catch { db = false; }
    return send(res, 200, {
      db, owner: OWNER,
      pw_strength: P === 1 ? (G.admin_pw_hash ? Number(G.admin_pw_score) || 0 : passwordStrength()) : 5,
      resend: !!process.env.RESEND_API_KEY, email_from: G.email_from || process.env.EMAIL_FROM || "MidasPay <onboarding@resend.dev>",
      notify_email: S0.notify_email || "", site: siteUrl(req), proxypay: ppEnabled(), proxypay_entity: ppEnabled() ? ppEntity() : "",
      proxypay_sandbox: !!process.env.PROXYPAY_SANDBOX,
    });
  }

  // ---------- Dashboard ----------
  if (a === "stats") {
    await expireOld();
    syncProxyPay(req).catch(() => {});
    const days = Math.max(1, Math.min(365, Number(qs.days) || 30));
    const since = `now() - interval '${days} days'`;
    const counts = await q(`SELECT status, COUNT(*)::int AS n, COALESCE(SUM(total),0)::bigint AS v FROM orders WHERE producer_id = $1 AND created_at >= ${since} GROUP BY status`, [P]);
    const series = await q(
      `WITH d AS (SELECT generate_series((now() AT TIME ZONE 'Africa/Luanda')::date - ${Math.min(days, 60) - 1}, (now() AT TIME ZONE 'Africa/Luanda')::date, '1 day')::date AS day)
       SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
              COALESCE((SELECT SUM(total) FROM orders WHERE producer_id = $1 AND status='paid' AND (paid_at AT TIME ZONE 'Africa/Luanda')::date = d.day),0)::bigint AS revenue,
              COALESCE((SELECT COUNT(*) FROM orders WHERE producer_id = $1 AND (created_at AT TIME ZONE 'Africa/Luanda')::date = d.day),0)::int AS orders
         FROM d ORDER BY d.day`, [P]);
    const top = await q(
      `SELECT p.name, COUNT(*)::int AS n, SUM(o.total)::bigint AS v FROM orders o JOIN products p ON p.id = o.product_id
        WHERE o.producer_id = $1 AND o.status='paid' AND o.created_at >= ${since} GROUP BY p.name ORDER BY v DESC LIMIT 5`, [P]);
    const visits = await one(`SELECT COALESCE(SUM(visits),0)::int AS v FROM checkouts WHERE producer_id = $1`, [P]);
    const prev = await one(`SELECT COALESCE(SUM(total) FILTER (WHERE status='paid'),0)::bigint AS v, COUNT(*) FILTER (WHERE status='paid')::int AS n, COUNT(*)::int AS orders
      FROM orders WHERE producer_id = $1 AND created_at >= now() - interval '${days * 2} days' AND created_at < ${since}`, [P]);
    const daily = await q(
      `WITH d AS (SELECT generate_series((now() AT TIME ZONE 'Africa/Luanda')::date - ${Math.min(days, 60) - 1}, (now() AT TIME ZONE 'Africa/Luanda')::date, '1 day')::date AS day)
       SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
              COALESCE((SELECT COUNT(*) FROM orders WHERE producer_id = $1 AND status='paid' AND (paid_at AT TIME ZONE 'Africa/Luanda')::date = d.day),0)::int AS paid,
              COALESCE((SELECT COUNT(*) FROM visits WHERE producer_id = $1 AND page = 'checkout' AND (at AT TIME ZONE 'Africa/Luanda')::date = d.day),0)::int AS visits,
              COALESCE((SELECT SUM(total) FROM orders WHERE producer_id = $1 AND status='paid' AND (paid_at AT TIME ZONE 'Africa/Luanda')::date = d.day - ${Math.min(days, 60)}),0)::bigint AS prev_revenue
         FROM d ORDER BY d.day`, [P]);
    const vis = await one(`SELECT COUNT(*)::int AS n FROM visits WHERE producer_id = $1 AND page = 'checkout' AND at >= ${since}`, [P]);
    const recent = await q(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id WHERE o.producer_id = $1 ORDER BY o.created_at DESC LIMIT 6`, [P]);
    const by = Object.fromEntries(STATUSES.map((s) => [s, { n: 0, v: 0 }]));
    for (const r of counts) by[r.status] = { n: r.n, v: Number(r.v) };
    const fin = await finance(P);
    const dmap = Object.fromEntries(daily.map((r) => [r.day, r]));
    return send(res, 200, { days, by,
      series: series.map((r) => ({ ...r, revenue: Number(r.revenue), paid: (dmap[r.day] || {}).paid || 0, visits: (dmap[r.day] || {}).visits || 0, prev_revenue: Number((dmap[r.day] || {}).prev_revenue || 0) })),
      prev: { revenue: Number(prev.v), paid: prev.n, orders: prev.orders },
      funnel: { visits: vis.n, orders: Object.values(by).reduce((t, x) => t + x.n, 0), paid: by.paid.n },
      top: top.map((t) => ({ ...t, v: Number(t.v) })), visits: visits.v, recent, balance: { available: fin.available, pending: fin.pending } });
  }

  // ---------- Meta: testes, registo e campanhas ----------
  if (a === "meta_test" && M === "POST") {
    const out = {};
    if (S0.meta_pixel_id && S0.meta_capi_token) {
      const r = await capi({ event: "PageView", eventId: "test_" + rid(6), tracking: { ip, ua: String(req.headers["user-agent"] || "") }, url: siteUrl(req) + "/", settings: S0 });
      out.capi = r.ok ? "Ligação OK: a Meta recebeu o evento de teste." : "Erro: " + r.detail;
    } else out.capi = "Falta o ID do pixel ou o token da API de Conversões.";
    if (S0.meta_ads_token && S0.meta_ad_account) {
      try {
        const acc = await adAccountInfo(S0);
        await setProducerSettings(P, { meta_currency: acc.currency || "" });
        out.ads = `Conta "${acc.name}" ligada (moeda ${acc.currency}).`;
        out.currency = acc.currency;
      } catch (e) { out.ads = e.message; }
    } else out.ads = "Falta a conta de anúncios ou o token de leitura.";
    return send(res, 200, out);
  }
  if (a === "capi_log") return send(res, 200, await q(`SELECT at, event, order_id, ok, detail FROM capi_log WHERE producer_id = $1 ORDER BY id DESC LIMIT 40`, [P]));
  if (a === "campaigns") {
    const level = ["campaign", "adset", "ad"].includes(qs.level) ? qs.level : "campaign";
    const parentLevel = { campaign: "", adset: "campaign", ad: "adset" }[level];
    const today = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
    const until = /^\d{4}-\d{2}-\d{2}$/.test(qs.until || "") ? qs.until : today;
    const since = /^\d{4}-\d{2}-\d{2}$/.test(qs.since || "") ? qs.since : new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    const taxPct = Math.max(0, Number(S0.tax_pct) || 0) / 100, unitCost = Math.max(0, Number(S0.unit_cost) || 0);
    const orders = await q(`SELECT id, status, total, utm, items, fee, commission,
        to_char(created_at AT TIME ZONE 'Africa/Luanda', 'YYYY-MM-DD') AS day, EXTRACT(HOUR FROM created_at AT TIME ZONE 'Africa/Luanda')::int AS hour
      FROM orders WHERE producer_id = $3 AND (created_at AT TIME ZONE 'Africa/Luanda')::date BETWEEN $1::date AND $2::date`, [since, until, P]);
    const vcol = { campaign: "campaign", adset: "adset", ad: "ad" }[level];
    const pcol = parentLevel ? parentLevel : "''";
    const vis = await q(`SELECT ${vcol} AS k, ${pcol} AS pk, page, to_char(at AT TIME ZONE 'Africa/Luanda', 'YYYY-MM-DD') AS day, COUNT(*)::int AS n FROM visits
      WHERE producer_id = $3 AND (at AT TIME ZONE 'Africa/Luanda')::date BETWEEN $1::date AND $2::date GROUP BY 1,2,3,4`, [since, until, P]);
    const Z = () => ({ vsl: 0, checkout: 0, orders: 0, paid: 0, revenue: 0, pending: 0, pending_n: 0, refunded: 0, refunded_n: 0, costs: 0, spend: 0, impressions: 0, clicks: 0 });
    const rows = new Map();
    const row = (k, name, parent, parentId) => {
      if (!rows.has(k)) rows.set(k, { key: k, id: /^\d{8,}$/.test(k) ? k : "", name: name || "", parent: parent || "", parent_id: parentId || "", status: "", ...Z() });
      const r = rows.get(k); if (name && !r.name) r.name = name; if (parent && !r.parent) r.parent = parent; if (parentId && !r.parent_id) r.parent_id = parentId; return r;
    };
    const days = new Map(), hours = Array.from({ length: 24 }, () => ({ orders: 0, paid: 0, revenue: 0 }));
    const dayRow = (d) => { if (!days.has(d)) days.set(d, { day: d, revenue: 0, spend: 0, paid: 0, orders: 0, costs: 0, vsl: 0 }); return days.get(d); };
    for (let d = new Date(since + "T12:00:00Z"); dstr(d) <= until; d = new Date(d.getTime() + 864e5)) dayRow(dstr(d));
    const sources = {}, placements = {}, products = {};
    const add = (m, k, o, paidCost) => {
      m[k] = m[k] || { orders: 0, paid: 0, revenue: 0, costs: 0 }; m[k].orders++;
      if (o.status === "paid") { m[k].paid++; m[k].revenue += o.total; m[k].costs += paidCost; }
    };
    for (const o of orders) {
      const u = utmParts(o.utm || {});
      const part = u[level], par = parentLevel ? u[parentLevel] : { id: "", name: "" };
      const k = part.id || part.name || "__none";
      const r = row(k, part.name, level !== "campaign" ? u.campaign.name : "", par.id || par.name);
      const cost = (Number(o.fee) || 0) + (Number(o.commission) || 0) + Math.round(o.total * taxPct) + unitCost;
      const D = dayRow(o.day);
      r.orders++; D.orders++;
      if (o.status === "paid") { r.paid++; r.revenue += o.total; r.costs += cost; D.paid++; D.revenue += o.total; D.costs += cost; hours[o.hour].paid++; hours[o.hour].revenue += o.total; }
      if (o.status === "pending" || o.status === "review") { r.pending += o.total; r.pending_n++; }
      if (o.status === "refunded") { r.refunded += o.total; r.refunded_n++; }
      hours[o.hour].orders++;
      const src = (o.utm && (o.utm.utm_source || (o.utm.fbclid ? "facebook" : ""))) || "direto";
      add(sources, src, o, cost);
      add(placements, String((o.utm && o.utm.utm_term) || "").slice(0, 60) || "sem posicionamento", o, cost);
      const items = Array.isArray(o.items) && o.items.length ? o.items : [{ name: "Produto" }];
      add(products, String(items[0].name || "Produto").slice(0, 80), o, cost);
    }
    for (const v of vis) {
      const r = row(v.k || "__none", "", "", v.pk || "");
      if (v.page === "vsl") { r.vsl += v.n; dayRow(v.day).vsl += v.n; }
      if (v.page === "checkout") r.checkout += v.n;
    }
    const spendInfo = { connected: !!(S0.meta_ads_token && S0.meta_ad_account), currency: S0.meta_currency || "", fx: Number(S0.fx_rate) || 0, error: "", can_toggle: false };
    if (spendInfo.connected) {
      const rate = spendInfo.currency && spendInfo.currency !== "AOA" ? spendInfo.fx : 1;
      try {
        const [data, daily, status] = await Promise.all([insights(S0, level, since, until), insights(S0, "account", since, until, true), entityStatus(S0, level).catch(() => null)]);
        for (const d of data || []) {
          const id = d[level + "_id"], nm = d[level + "_name"];
          const r = row(id, nm, level !== "campaign" ? d.campaign_name : "", parentLevel ? d[parentLevel + "_id"] : "");
          r.name = nm || r.name;
          r.spend += rate ? Math.round(Number(d.spend || 0) * rate) : 0;
          r.impressions += Number(d.impressions || 0);
          r.clicks += Number(d.inline_link_clicks || 0);
        }
        for (const d of daily || []) if (d.date_start) dayRow(d.date_start).spend += rate ? Math.round(Number(d.spend || 0) * rate) : 0;
        if (status) { spendInfo.can_toggle = true; for (const r of rows.values()) if (status[r.key]) r.status = status[r.key]; }
        if (spendInfo.currency && spendInfo.currency !== "AOA" && !spendInfo.fx) spendInfo.error = "Define o câmbio em Rastreamento para converter o gasto em Kz.";
      } catch (e) { spendInfo.error = e.message; }
    }
    const list = [...rows.values()].map((r) => ({ ...r, profit: r.revenue - r.costs - r.spend, name: r.key === "__none" ? "Sem UTM (orgânico, direto ou link sem parâmetros)" : (r.name || r.key) }));
    list.sort((x, y) => (y.revenue - x.revenue) || (y.spend - x.spend) || (y.orders - x.orders));
    const totals = list.reduce((t, r) => { for (const f of Object.keys(Z())) t[f] += r[f]; return t; }, Z());
    totals.profit = totals.revenue - totals.costs - totals.spend;
    return send(res, 200, { level, since, until, rows: list, totals, spend: spendInfo, sources, placements, products, hours,
      daily: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)), costs: { tax_pct: Number(S0.tax_pct) || 0, unit_cost: unitCost } });
  }
  if (a === "campaign_status" && M === "POST") {
    const b = await readJson(req);
    const id = String(b.id || "").replace(/\D/g, "");
    const to = b.status === "ACTIVE" ? "ACTIVE" : "PAUSED";
    if (!id) return fail(res, 400, "Falta o ID da campanha, conjunto ou anúncio.");
    if (!S0.meta_ads_token) return fail(res, 400, "Liga a conta de anúncios em Rastreamento.");
    const r = await setEntityStatus(S0, id, to);
    if (!r.ok) return fail(res, 400, r.error);
    return send(res, 200, { ok: true, status: to });
  }

  // ---------- Jornada de Midas ----------
  if (a === "journey") {
    const r = await one(`SELECT COALESCE(SUM(total),0)::bigint AS v, COUNT(*)::int AS n, MIN(paid_at) AS first FROM orders WHERE status='paid' AND producer_id = $1`, [P]);
    const best = await one(`SELECT COALESCE(MAX(d.v),0)::bigint AS v FROM (SELECT SUM(total) AS v FROM orders WHERE status='paid' AND producer_id = $1 GROUP BY (paid_at AT TIME ZONE 'Africa/Luanda')::date) d`, [P]);
    const today = await one(`SELECT COALESCE(SUM(total),0)::bigint AS v FROM orders WHERE status='paid' AND producer_id = $1 AND (paid_at AT TIME ZONE 'Africa/Luanda')::date = (now() AT TIME ZONE 'Africa/Luanda')::date`, [P]);
    return send(res, 200, { total: Number(r.v), sales: r.n, first_sale: r.first, best_day: Number(best.v), today: Number(today.v), seen: Array.isArray(S0.milestones_seen) ? S0.milestones_seen : [] });
  }
  if (a === "journey_seen" && M === "POST") {
    const b = await readJson(req);
    const seen = new Set(Array.isArray(S0.milestones_seen) ? S0.milestones_seen : []);
    for (const m of (Array.isArray(b.ids) ? b.ids : [])) seen.add(clean(m, 20));
    await setProducerSettings(P, { milestones_seen: [...seen] });
    return send(res, 200, { ok: true });
  }

  // ---------- Afiliados ----------
  if (a === "affiliates") {
    const rows = await q(`SELECT a.id, a.code, a.token, a.name, a.phone, a.email, a.channel, a.commission_pct, a.status, a.created_at,
        COALESCE((SELECT COUNT(*) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid'),0)::int AS sales,
        COALESCE((SELECT SUM(total) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid'),0)::bigint AS revenue,
        COALESCE((SELECT SUM(commission) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid' AND o.commission_paid_at IS NULL),0)::bigint AS due,
        COALESCE((SELECT SUM(commission) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid' AND o.commission_paid_at IS NOT NULL),0)::bigint AS paid_out
      FROM affiliates a WHERE a.producer_id = $1 ORDER BY CASE a.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, a.created_at DESC`, [P]);
    const site = siteUrl(req);
    return send(res, 200, { affiliates: rows.map((r) => ({ ...r, revenue: Number(r.revenue), due: Number(r.due), paid_out: Number(r.paid_out) })), default_pct: Number(S0.affiliate_pct) || 30, site,
      signup_url: P === 1 ? `${site}/afiliados` : `${site}/afiliados?p=${P}`, can_payout: OWNER });
  }
  if (a === "affiliate_save" && M === "POST") {
    const b = await readJson(req);
    const pct = Math.max(0, Math.min(90, Math.round(Number(b.commission_pct) || 0)));
    const status = ["pending", "active", "blocked"].includes(b.status) ? b.status : "pending";
    const [row] = await q(`UPDATE affiliates SET name=$1, phone=$2, email=$3, commission_pct=$4, status=$5 WHERE id=$6 AND producer_id=$7 RETURNING id, code, token, name, phone, email, commission_pct, status`,
      [clean(b.name, 120), clean(b.phone, 20).replace(/\D/g, ""), clean(b.email, 160), pct, status, b.id, P]);
    if (!row) return fail(res, 404, "Afiliado não encontrado.");
    return send(res, 200, row);
  }
  if (a === "affiliate_payout" && M === "POST") {
    ownerOnly();
    const b = await readJson(req);
    const r = await q(`UPDATE orders SET commission_paid_at = now() WHERE affiliate_id=$1 AND status='paid' AND commission_paid_at IS NULL RETURNING commission`, [b.id]);
    return send(res, 200, { ok: true, total: r.reduce((t, x) => t + x.commission, 0) });
  }
  if (a === "affiliate_delete" && M === "POST") {
    const b = await readJson(req);
    await q(`DELETE FROM affiliates WHERE id=$1 AND producer_id=$2`, [b.id, P]);
    return send(res, 200, { ok: true });
  }

  // ---------- Vendas ----------
  // scope=all (só o dono): pedidos de todos os produtores, para confirmar pagamentos
  const ALL = OWNER && qs.scope === "all";
  if (a === "orders") {
    await expireOld();
    syncProxyPay(req).catch(() => {});
    const where = [], params = [];
    if (!ALL) { params.push(P); where.push(`o.producer_id = $${params.length}`); }
    if (STATUSES.includes(qs.status)) { params.push(qs.status); where.push(`o.status = $${params.length}`); }
    if (qs.q) { params.push("%" + clean(qs.q, 80) + "%"); where.push(`(o.id ILIKE $${params.length} OR o.customer_name ILIKE $${params.length} OR o.customer_phone ILIKE $${params.length} OR o.customer_email ILIKE $${params.length})`); }
    if (qs.product) { params.push(Number(qs.product) || 0); where.push(`(o.product_id = $${params.length} OR o.items @> ('[{"product_id":' || $${params.length} || '}]')::jsonb)`); }
    const page = Math.max(0, Number(qs.page) || 0);
    const rows = await q(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id
      ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY o.created_at DESC LIMIT 50 OFFSET ${page * 50}`, params);
    const counts = ALL ? await q(`SELECT status, COUNT(*)::int AS n FROM orders GROUP BY status`) : await q(`SELECT status, COUNT(*)::int AS n FROM orders WHERE producer_id = $1 GROUP BY status`, [P]);
    return send(res, 200, { orders: rows, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])), can_confirm: OWNER });
  }
  if (a === "orders_csv") {
    const rows = await q(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id
      WHERE o.producer_id = $1 ORDER BY o.created_at DESC LIMIT 5000`, [P]);
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Pedido", "Data", "Estado", "Cliente", "Telefone", "E-mail", "Produto", "Cupão", "Desconto", "Total", "Taxa MidasPay", "Comissão", "Líquido", "Afiliado", "utm_source", "utm_campaign"];
    const lines = rows.map((o) => [o.id, new Date(o.created_at).toISOString(), o.status, o.customer_name, o.customer_phone, o.customer_email, (o.items || []).map((i) => i.name).join(" + "),
      o.coupon, o.discount, o.total, o.fee, o.commission, o.total - o.fee - o.commission, o.affiliate_name || "", (o.utm || {}).utm_source || "", (o.utm || {}).utm_campaign || ""].map(cell).join(";"));
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="vendas-midaspay.csv"`);
    res.setHeader("Cache-Control", "no-store");
    return res.end("\ufeff" + [head.map(cell).join(";"), ...lines].join("\n"));
  }
  const ownOrder = async (id) => {
    const o = await one(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id WHERE o.id = $1`, [id]);
    if (!o || (!OWNER && o.producer_id !== P)) throw Object.assign(new Error("Pedido não encontrado."), { status: 404 });
    return o;
  };
  if (a === "order") {
    const o = await ownOrder(String(qs.id || ""));
    const deliveries = await q(`SELECT at, channel, to_addr, ok, detail FROM delivery_log WHERE order_id = $1 ORDER BY at DESC LIMIT 10`, [o.id]).catch(() => []);
    return send(res, 200, { ...o, can_confirm: OWNER, mine: o.producer_id === P, deliveries });
  }
  if (a === "order_resend_access" && M === "POST") {
    const b = await readJson(req);
    const o = await ownOrder(String(b.id || ""));
    if (o.status !== "paid") return fail(res, 409, "Só dá para reenviar o acesso de pedidos pagos.");
    if (await limited("resend:" + o.id, 5, 3600)) return fail(res, 429, "Já reenviaste várias vezes este acesso. Espera um pouco.");
    await hit("resend:" + o.id);
    if (b.email !== undefined) {
      const em = String(b.email || "").trim().toLowerCase();
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return fail(res, 400, "Esse e-mail não parece válido.");
      if (em && em !== (o.customer_email || "").toLowerCase()) { await q(`UPDATE orders SET customer_email = $1 WHERE id = $2`, [em, o.id]); o.customer_email = em; }
    }
    const r = await deliverAccess(siteUrl(req), o);
    if (!r) return fail(res, 400, "Os produtos deste pedido não têm acesso configurado (link, nota ou área de membros).");
    return send(res, 200, { email: r.email.ok ? "enviado" : r.email.error || "falhou", whatsapp: r.whatsapp ? r.whatsapp.status : "WhatsApp desligado" });
  }
  if (a === "proof") {
    await ownOrder(String(qs.id || ""));
    const o = await one(`SELECT proof_file FROM orders WHERE id = $1`, [qs.id]);
    const f = o && o.proof_file ? await one(`SELECT mime, data FROM files WHERE id = $1`, [o.proof_file]) : null;
    if (!f) return fail(res, 404, "Este pedido não tem comprovativo.");
    res.statusCode = 200;
    res.setHeader("Content-Type", f.mime);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Disposition", `inline; filename="comprovativo-${qs.id}.${f.mime === "application/pdf" ? "pdf" : "jpg"}"`);
    return res.end(Buffer.from(f.data, "base64"));
  }
  if (a === "order_status" && M === "POST") {
    const b = await readJson(req);
    const to = b.status;
    if (!["paid", "cancelled", "pending", "review", "refunded"].includes(to)) return fail(res, 400, "Estado inválido.");
    const cur = await ownOrder(String(b.id || ""));
    // Quem recebe o dinheiro é a MidasPay: só a administração confirma, reabre ou reembolsa.
    if (!OWNER && !(to === "cancelled" && ["pending", "expired"].includes(cur.status))) return fail(res, 403, "A confirmação dos pagamentos é feita pela MidasPay. Podes cancelar apenas pedidos ainda por pagar.");
    if (to === "paid") {
      await markPaid(req, cur.id);
      return send(res, 200, { ok: true, status: "paid" });
    }
    if (to === "refunded" && cur.status !== "paid") return fail(res, 400, "Só se reembolsa uma venda paga.");
    const extra = to === "cancelled" ? ", cancelled_at = now()" : to === "refunded" ? ", refunded_at = now()" : ", paid_at = NULL, cancelled_at = NULL, refunded_at = NULL, expires_at = GREATEST(expires_at, now() + interval '24 hours')";
    const [o] = await q(`UPDATE orders SET status = $1 ${extra} WHERE id = $2 RETURNING *`, [to, cur.id]);
    if (to === "cancelled" && cur.status !== "cancelled") await fire("order.cancelled", o);
    if (to === "refunded") await fire("order.refunded", o);
    return send(res, 200, { ok: true, status: o.status });
  }
  if (a === "order_note" && M === "POST") {
    const b = await readJson(req);
    const o = await ownOrder(String(b.id || ""));
    await q(`UPDATE orders SET notes = $1 WHERE id = $2`, [clean(b.notes, 1000), o.id]);
    return send(res, 200, { ok: true });
  }

  // ---------- Recuperação ----------
  if (a === "recovery") {
    await expireOld();
    const rows = await q(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id
      WHERE o.producer_id = $1 AND o.status IN ('pending','expired') AND o.created_at >= now() - interval '30 days' ORDER BY o.created_at DESC LIMIT 200`, [P]);
    const rec = await one(`SELECT COUNT(*)::int AS n, COALESCE(SUM(total),0)::bigint AS v FROM orders WHERE producer_id = $1 AND recovered_at IS NOT NULL AND status='paid'`, [P]);
    return send(res, 200, { orders: rows, recovered: { n: rec.n, v: Number(rec.v) }, template: S0.recovery_message, entity: G.entity, reference: G.reference, site: siteUrl(req) });
  }
  if (a === "recovery_touch" && M === "POST") {
    const b = await readJson(req);
    // Ao contactar, reabre o pedido por mais 24 h para o cliente poder pagar
    await q(`UPDATE orders SET recovery_count = recovery_count + 1, recovered_at = now(),
              status = CASE WHEN status='expired' THEN 'pending' ELSE status END,
              expires_at = GREATEST(expires_at, now() + interval '24 hours') WHERE id = $1 AND producer_id = $2`, [b.id, P]);
    return send(res, 200, { ok: true });
  }
  if (a === "recovery_email" && M === "POST") {
    if (!process.env.RESEND_API_KEY) return fail(res, 400, "Configura o RESEND_API_KEY para enviar e-mails.");
    const b = await readJson(req);
    const o = await one(`SELECT o.*, p.name AS product_name, c.slug AS checkout_slug, c.config->>'domain' AS checkout_domain, c.config AS checkout_config FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id WHERE o.id=$1 AND o.producer_id=$2`, [b.id, P]);
    if (!o || !isEmail(o.customer_email)) return fail(res, 400, "Este pedido não tem e-mail válido.");
    const site = siteUrl(req);
    const link = `${checkoutBase(req, o.checkout_domain)}/c/${o.checkout_slug}?o=${o.id}&t=${o.token}`;
    await q(`UPDATE orders SET recovery_count = recovery_count + 1, recovered_at = now(), status = CASE WHEN status='expired' THEN 'pending' ELSE status END, expires_at = GREATEST(expires_at, now() + interval '24 hours') WHERE id=$1`, [o.id]);
    const r = await sendEmail({ to: o.customer_email, ...recoveryEmail({ site, order: o, productName: o.product_name || "o teu produto", link, entity: o.pay_entity || G.entity, reference: o.pay_ref || G.reference, brand: brandFromCheckout(o.checkout_config) }) });
    if (!r.ok) return fail(res, 502, resendHelp(r.error, o.customer_email));
    return send(res, 200, { ok: true });
  }

  // ---------- Produtos ----------
  const ownProduct = async (id) => {
    const p = await one(`SELECT * FROM products WHERE id = $1 AND producer_id = $2`, [Number(id) || 0, P]);
    if (!p) throw Object.assign(new Error("Produto não encontrado."), { status: 404 });
    return p;
  };
  if (a === "products") {
    // Faturação por produto: cada item do pedido conta para o seu produto (o principal fica com o total menos os order bumps)
    const stats = await q(`WITH it AS (
        SELECT o.id, o.status, o.paid_at, o.created_at, o.total, (x->>'product_id')::int AS pid, COALESCE((x->>'price')::bigint, 0) AS price,
               COALESCE((x->>'bump')::boolean, false) AS bump
          FROM orders o, jsonb_array_elements(CASE WHEN jsonb_array_length(o.items) > 0 THEN o.items
               ELSE jsonb_build_array(jsonb_build_object('product_id', o.product_id, 'price', o.total)) END) x
         WHERE o.producer_id = $1 AND o.status IN ('paid','pending','review')),
      v AS (SELECT *, CASE WHEN bump THEN price ELSE total - SUM(CASE WHEN bump THEN price ELSE 0 END) OVER (PARTITION BY id) END AS val FROM it)
      SELECT pid, COUNT(*) FILTER (WHERE status='paid')::int AS sales, COALESCE(SUM(val) FILTER (WHERE status='paid'),0)::bigint AS revenue,
        COALESCE(SUM(val) FILTER (WHERE status='paid' AND COALESCE(paid_at, created_at) > now() - interval '30 days'),0)::bigint AS revenue30,
        COUNT(*) FILTER (WHERE status='paid' AND bump)::int AS bump_sales, COALESCE(SUM(val) FILTER (WHERE status='paid' AND bump),0)::bigint AS bump_revenue,
        COUNT(*) FILTER (WHERE status IN ('pending','review'))::int AS open_n, COALESCE(SUM(val) FILTER (WHERE status IN ('pending','review')),0)::bigint AS open_v
      FROM v GROUP BY pid`, [P]);
    const st = Object.fromEntries(stats.map((r) => [r.pid, r]));
    const rows0 = await q(`SELECT p.*,
        (SELECT COUNT(*)::int FROM m_lessons l JOIN m_modules m ON m.id=l.module_id JOIN m_courses c ON c.id=m.course_id WHERE (c.config->>'product_id')::int = p.id) AS lessons,
        (SELECT slug FROM checkouts ck WHERE ck.product_id = p.id ORDER BY ck.id LIMIT 1) AS ck_slug,
        (SELECT ck.config->>'domain' FROM checkouts ck WHERE ck.product_id = p.id ORDER BY ck.id LIMIT 1) AS ck_domain,
        COALESCE((SELECT SUM(visits)::int FROM checkouts ck WHERE ck.product_id = p.id), 0) AS visits
      FROM products p WHERE p.producer_id = $1 ORDER BY p.position, p.id`, [P]);
    return send(res, 200, rows0.map((r) => {
      const x = st[r.id] || {};
      return { ...r, sales: x.sales || 0, revenue: Number(x.revenue || 0), revenue30: Number(x.revenue30 || 0), bump_sales: x.bump_sales || 0,
        bump_revenue: Number(x.bump_revenue || 0), open_n: x.open_n || 0, open_v: Number(x.open_v || 0) };
    }));
  }
  if (a === "product_save" && M === "POST") {
    const b = await readJson(req);
    const name = clean(b.name, 120);
    if (!name) return fail(res, 400, "Dá um nome ao produto.");
    const type = TYPES.includes(b.type) ? b.type : "curso";
    const delivery = DELIVERY.includes(b.delivery) ? b.delivery : "link";
    const vals = [name, clean(b.description, 600), Math.max(0, Math.round(Number(b.price) || 0)), safeUrl(b.image_url), safeUrl(b.delivery_url), clean(b.delivery_note, 1500), b.active !== false,
      type, delivery, !!b.marketplace, Math.max(0, Math.min(90, Math.round(Number(b.aff_pct) || 0))), Math.max(0, Math.min(365, Math.round(Number(b.guarantee_days ?? 7)))), clean(b.category, 40),
      safeUrl(b.sales_url), clean(b.headline, 160), String(b.benefits ?? "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, 1500),
      JSON.stringify((Array.isArray(b.gallery) ? b.gallery : []).map(safeUrl).filter(Boolean).slice(0, 6)),
      JSON.stringify((Array.isArray(b.testimonials) ? b.testimonials : []).map((t) => ({ name: clean(t && t.name, 60), text: clean(t && t.text, 400), result: clean(t && t.result, 50), photo: safeUrl(t && t.photo) })).filter((t) => t.name && t.text).slice(0, 6)),
      JSON.stringify((Array.isArray(b.faq) ? b.faq : []).map((x) => ({ q: clean(x && x.q, 160), a: String((x && x.a) ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, 800) })).filter((x) => x.q && x.a).slice(0, 8))];
    let row;
    if (b.id) {
      await ownProduct(b.id);
      [row] = await q(`UPDATE products SET name=$1, description=$2, price=$3, image_url=$4, delivery_url=$5, delivery_note=$6, active=$7, type=$8, delivery=$9, marketplace=$10, aff_pct=$11, guarantee_days=$12, category=$13,
        sales_url=$14, headline=$15, benefits=$16, gallery=$17::text::jsonb, testimonials=$18::text::jsonb, faq=$19::text::jsonb
        WHERE id=$20 AND producer_id=$21 RETURNING *`, [...vals, b.id, P]);
    } else {
      [row] = await q(`INSERT INTO products (name, description, price, image_url, delivery_url, delivery_note, active, type, delivery, marketplace, aff_pct, guarantee_days, category, sales_url, headline, benefits, gallery, testimonials, faq, position, producer_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::text::jsonb,$18::text::jsonb,$19::text::jsonb,
          (SELECT COALESCE(MAX(position), 0) + 1 FROM products WHERE producer_id = $20),$20) RETURNING *`, [...vals, P]);
      // Cria logo um checkout para o produto novo (exceto produtos só para order bump)
      if (!b.no_checkout) {
        let slug = slugify(name) || "produto";
        if (await one(`SELECT 1 FROM checkouts WHERE slug=$1`, [slug])) slug += "-" + row.id;
        await q(`INSERT INTO checkouts (slug, product_id, config, producer_id) VALUES ($1,$2,$3::text::jsonb,$4)`, [slug, row.id,
          JSON.stringify(cleanCheckoutConfig({ guarantee_days: row.guarantee_days, badges: ["Acesso imediato", "Compra segura"] })), P]);
      }
    }
    if (row.delivery === "area") await courseForProduct(row.id, { create: true, producerId: P, title: row.name });
    return send(res, 200, row);
  }
  if (a === "product_order" && M === "POST") {
    const b = await readJson(req);
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Number.isInteger).slice(0, 500);
    if (!ids.length) return fail(res, 400, "Ordem vazia.");
    await q(`UPDATE products p SET position = o.ord FROM unnest($1::int[]) WITH ORDINALITY AS o(id, ord) WHERE p.id = o.id AND p.producer_id = $2`, ["{" + ids.join(",") + "}", P]);
    return send(res, 200, { ok: true });
  }
  if (a === "product_duplicate" && M === "POST") {
    const b = await readJson(req);
    const src = await ownProduct(b.id);
    const [row] = await q(`INSERT INTO products (name, description, price, image_url, delivery_url, delivery_note, active, type, delivery, marketplace, aff_pct, guarantee_days, category, sales_url, headline, benefits, gallery, testimonials, faq, position, pixels, producer_id)
      SELECT left(name || ' (cópia)', 120), description, price, image_url, delivery_url, delivery_note, false, type, delivery, false, aff_pct, guarantee_days, category, '', headline, benefits, gallery, testimonials, faq, position, pixels, producer_id
        FROM products WHERE id = $1 AND producer_id = $2 RETURNING *`, [src.id, P]);
    const ck = await one(`SELECT config FROM checkouts WHERE product_id = $1 ORDER BY id LIMIT 1`, [src.id]);
    let slug = (slugify(row.name) || "produto") + "-" + row.id;
    await q(`INSERT INTO checkouts (slug, product_id, config, producer_id) VALUES ($1,$2,$3::text::jsonb,$4)`, [slug, row.id, JSON.stringify(Object.assign({}, ck ? ck.config : {}, { bumps: [] })), P]);
    return send(res, 200, row);
  }
  if (a === "product_delete" && M === "POST") {
    const b = await readJson(req);
    await ownProduct(b.id);
    const used = await one(`SELECT COUNT(*)::int AS n FROM orders WHERE product_id=$1`, [b.id]);
    if (used.n > 0) { await q(`UPDATE products SET active=false WHERE id=$1`, [b.id]); return send(res, 200, { ok: true, archived: true }); }
    await q(`DELETE FROM products WHERE id=$1 AND producer_id=$2`, [b.id, P]);
    return send(res, 200, { ok: true });
  }
  if (a === "pixels_save" && M === "POST") {
    const b = await readJson(req);
    await q(`UPDATE products SET pixels=$1::text::jsonb WHERE id=$2 AND producer_id=$3`, [JSON.stringify(cleanPixels(b.pixels)), b.id, P]);
    return send(res, 200, { ok: true });
  }

  // ---------- Área de membros (conteúdo do produto) ----------
  const ownCourse = async (productId) => {
    const p = await ownProduct(productId);
    const c = await courseForProduct(p.id, { create: true, producerId: P, title: p.name });
    if (c.producer_id !== P && !(OWNER && c.producer_id === 1)) throw Object.assign(new Error("Conteúdo não encontrado."), { status: 404 });
    return { p, c };
  };
  const courseOut = async (productId) => {
    const { p, c } = await ownCourse(productId);
    const fresh = await one(`SELECT * FROM m_courses WHERE id = $1`, [c.id]);
    const tree = await courseTree(fresh);
    const students = await one(`SELECT COUNT(DISTINCT lower(customer_email))::int AS n FROM orders WHERE status='paid' AND customer_email <> '' AND (product_id = $1 OR items @> $2::text::jsonb)`, [p.id, JSON.stringify([{ product_id: p.id }])]);
    return { product: { id: p.id, name: p.name, image_url: p.image_url, delivery: p.delivery }, course: tree, students: students.n };
  };
  if (a === "course") return send(res, 200, await courseOut(qs.product));
  if (a === "course_save" && M === "POST") {
    const b = await readJson(req);
    const { c } = await ownCourse(b.product_id);
    const cfg = { ...(c.config || {}) };
    if ("tagline" in b) cfg.tagline = clean(b.tagline, 300);
    if ("hero_url" in b) cfg.hero_url = safeUrl(b.hero_url);
    if ("support_whatsapp" in b) cfg.support_whatsapp = String(b.support_whatsapp || "").replace(/\D/g, "").slice(0, 15);
    await q(`UPDATE m_courses SET title = $1, config = $2::text::jsonb WHERE id = $3`, [clean(b.title, 120) || c.title, JSON.stringify(cfg), c.id]);
    return send(res, 200, await courseOut(b.product_id));
  }
  if (a === "module_save" && M === "POST") {
    const b = await readJson(req);
    const { c } = await ownCourse(b.product_id);
    const title = clean(b.title, 120);
    if (title.length < 2) return fail(res, 400, "Escreve o título do módulo.");
    const vals = [title, clean(b.subtitle, 200), safeUrl(b.cover_url)];
    if (b.id) await q(`UPDATE m_modules SET title=$1, subtitle=$2, cover_url=$3 WHERE id=$4 AND course_id=$5`, [...vals, Number(b.id), c.id]);
    else {
      const mx = await one(`SELECT COALESCE(MAX(position),0)::int AS p FROM m_modules WHERE course_id=$1`, [c.id]);
      await q(`INSERT INTO m_modules (course_id, position, title, subtitle, cover_url) VALUES ($1,$2,$3,$4,$5)`, [c.id, mx.p + 1, ...vals]);
    }
    return send(res, 200, await courseOut(b.product_id));
  }
  if (a === "module_del" && M === "POST") {
    const b = await readJson(req);
    const { c } = await ownCourse(b.product_id);
    await q(`DELETE FROM m_modules WHERE id = $1 AND course_id = $2`, [Number(b.id) || 0, c.id]);
    return send(res, 200, await courseOut(b.product_id));
  }
  if (a === "lesson_save" && M === "POST") {
    const b = await readJson(req);
    const { c } = await ownCourse(b.product_id);
    const title = clean(b.title, 160);
    if (title.length < 2) return fail(res, 400, "Escreve o título da aula.");
    const vurl = String(b.video || "").trim().slice(0, 500);
    const yt = ytId(vurl);
    if (vurl && !yt && !/^https:\/\//.test(vurl)) return fail(res, 400, "O link do vídeo tem de começar por https:// (YouTube, Vimeo, Panda, Bunny ou um ficheiro .mp4).");
    const body = String(b.body || "").slice(0, 20000);
    const vals = [title, body, yt, yt ? "" : vurl, clean(b.duration, 12), safeUrl(b.material_url)];
    if (b.id) {
      const own = await one(`SELECT l.id FROM m_lessons l JOIN m_modules m ON m.id = l.module_id WHERE l.id = $1 AND m.course_id = $2`, [Number(b.id), c.id]);
      if (!own) return fail(res, 404, "Aula não encontrada.");
      await q(`UPDATE m_lessons SET title=$1, body=$2, youtube_id=$3, video_url=$4, duration=$5, material_url=$6 WHERE id=$7`, [...vals, Number(b.id)]);
    } else {
      const mod = await one(`SELECT id FROM m_modules WHERE id = $1 AND course_id = $2`, [Number(b.module_id) || 0, c.id]);
      if (!mod) return fail(res, 400, "Escolhe o módulo.");
      const mx = await one(`SELECT COALESCE(MAX(position),0)::int AS p FROM m_lessons WHERE module_id=$1`, [mod.id]);
      await q(`INSERT INTO m_lessons (module_id, position, title, body, youtube_id, video_url, duration, material_url) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [mod.id, mx.p + 1, ...vals]);
    }
    return send(res, 200, await courseOut(b.product_id));
  }
  if (a === "lesson_del" && M === "POST") {
    const b = await readJson(req);
    const { c } = await ownCourse(b.product_id);
    await q(`DELETE FROM m_lessons WHERE id = $1 AND module_id IN (SELECT id FROM m_modules WHERE course_id = $2)`, [Number(b.id) || 0, c.id]);
    return send(res, 200, await courseOut(b.product_id));
  }
  if (a === "move" && M === "POST") {
    const b = await readJson(req);
    const { c } = await ownCourse(b.product_id);
    const dir = b.dir === "up" ? -1 : 1;
    const isMod = b.kind === "module";
    const row = isMod ? await one(`SELECT id, course_id AS parent FROM m_modules WHERE id = $1 AND course_id = $2`, [Number(b.id) || 0, c.id])
      : await one(`SELECT l.id, l.module_id AS parent FROM m_lessons l JOIN m_modules m ON m.id = l.module_id WHERE l.id = $1 AND m.course_id = $2`, [Number(b.id) || 0, c.id]);
    if (row) {
      const table = isMod ? "m_modules" : "m_lessons", parent = isMod ? "course_id" : "module_id";
      const ids = (await q(`SELECT id FROM ${table} WHERE ${parent} = $1 ORDER BY position, id`, [row.parent])).map((r) => r.id);
      const i = ids.indexOf(row.id), j = i + dir;
      if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
      for (let k = 0; k < ids.length; k++) await q(`UPDATE ${table} SET position = $1 WHERE id = $2`, [k + 1, ids[k]]);
    }
    return send(res, 200, await courseOut(b.product_id));
  }
  if (a === "students") {
    const p = await ownProduct(qs.product);
    const buyers = await q(`SELECT DISTINCT ON (lower(customer_email)) lower(customer_email) AS email, customer_name AS name, id AS order_id, paid_at, customer_phone AS phone
      FROM orders WHERE status = 'paid' AND customer_email <> '' AND (product_id = $1 OR items @> $2::text::jsonb) ORDER BY lower(customer_email), paid_at DESC LIMIT 1000`, [p.id, JSON.stringify([{ product_id: p.id }])]);
    const grants = await q(`SELECT id, email, code, note, created_at FROM m_grants WHERE product_id = $1 ORDER BY created_at DESC LIMIT 500`, [p.id]);
    const emails = [...buyers.map((x) => x.email), ...grants.map((x) => x.email)];
    const members = emails.length ? await q(`SELECT email, last_login, (SELECT COUNT(*)::int FROM m_progress pr WHERE pr.member_id = m.id) AS done FROM m_members m WHERE email = ANY($1::text[])`, ["{" + emails.map((e) => '"' + e.replace(/"/g, "") + '"').join(",") + "}"]) : [];
    const mm = Object.fromEntries(members.map((m) => [m.email, m]));
    return send(res, 200, { buyers: buyers.map((x) => ({ ...x, member: mm[x.email] || null })), grants: grants.map((x) => ({ ...x, member: mm[x.email] || null })) });
  }
  if (a === "grant" && M === "POST") {
    const b = await readJson(req);
    const p = await ownProduct(b.product_id);
    const email = clean(b.email, 160).toLowerCase();
    if (!isEmail(email)) return fail(res, 400, "Escreve um e-mail válido.");
    const code = "AC-" + rid(6).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6).padEnd(6, "7");
    await q(`INSERT INTO m_grants (email, product_id, code, note) VALUES ($1,$2,$3,$4)`, [email, p.id, code, clean(b.note, 200)]);
    return send(res, 200, { ok: true, code, email, link: `${siteUrl(req)}/aluno?e=${encodeURIComponent(email)}&o=${code}` });
  }
  if (a === "grant_del" && M === "POST") {
    const b = await readJson(req);
    await q(`DELETE FROM m_grants WHERE id = $1 AND product_id IN (SELECT id FROM products WHERE producer_id = $2)`, [Number(b.id) || 0, P]);
    return send(res, 200, { ok: true });
  }

  // ---------- Checkouts ----------
  if (a === "checkouts") {
    const rows = await q(`SELECT c.*, p.name AS product_name, p.price AS product_price,
        (SELECT COUNT(*)::int FROM orders o WHERE o.checkout_id=c.id) AS orders,
        (SELECT COUNT(*)::int FROM orders o WHERE o.checkout_id=c.id AND o.status='paid') AS paid
      FROM checkouts c JOIN products p ON p.id=c.product_id WHERE c.producer_id = $1 ORDER BY c.id`, [P]);
    return send(res, 200, rows);
  }
  if (a === "checkout_save" && M === "POST") {
    const b = await readJson(req);
    const slug = slugify(b.slug);
    if (!slug) return fail(res, 400, "Escolhe um endereço para o checkout.");
    if (!b.product_id) return fail(res, 400, "Escolhe o produto principal.");
    await ownProduct(b.product_id);
    const clash = await one(`SELECT id FROM checkouts WHERE slug=$1`, [slug]);
    if (clash && clash.id !== Number(b.id)) return fail(res, 409, "Esse endereço já está a ser usado. Escolhe outro.");
    const cfg0 = cleanCheckoutConfig(b.config);
    // Os order bumps têm de ser produtos teus
    if (cfg0.bumps.length) {
      const mine = new Set((await q(`SELECT id FROM products WHERE producer_id = $1`, [P])).map((r) => r.id));
      cfg0.bumps = cfg0.bumps.filter((x) => mine.has(x.product_id));
    }
    for (const k of ["upsell_product_id", "downsell_product_id"]) {
      if (cfg0[k] && !(await one(`SELECT 1 FROM products WHERE id = $1 AND producer_id = $2`, [cfg0[k], P]))) cfg0[k] = 0;
    }
    const cfg = JSON.stringify(cfg0);
    let row;
    if (b.id) [row] = await q(`UPDATE checkouts SET slug=$1, product_id=$2, config=$3::text::jsonb, active=$4 WHERE id=$5 AND producer_id=$6 RETURNING *`, [slug, b.product_id, cfg, b.active !== false, b.id, P]);
    else [row] = await q(`INSERT INTO checkouts (slug, product_id, config, active, producer_id) VALUES ($1,$2,$3::text::jsonb,$4,$5) RETURNING *`, [slug, b.product_id, cfg, b.active !== false, P]);
    if (!row) return fail(res, 404, "Checkout não encontrado.");
    return send(res, 200, row);
  }
  if (a === "bump_toggle" && M === "POST") {
    const b = await readJson(req);
    const c = await one(`SELECT config FROM checkouts WHERE id=$1 AND producer_id=$2`, [b.checkout_id, P]);
    if (!c) return fail(res, 404, "Checkout não encontrado.");
    const cfg = c.config || {};
    const list = Array.isArray(cfg.bumps) ? cfg.bumps : [];
    const i = Number(b.index);
    if (!list[i]) return fail(res, 404, "Order bump não encontrado.");
    list[i].active = !!b.active;
    cfg.bumps = list;
    await q(`UPDATE checkouts SET config=$1::text::jsonb WHERE id=$2`, [JSON.stringify(cfg), b.checkout_id]);
    return send(res, 200, { ok: true, active: list[i].active });
  }
  if (a === "checkout_delete" && M === "POST") {
    const b = await readJson(req);
    await q(`DELETE FROM checkouts WHERE id=$1 AND producer_id=$2`, [b.id, P]);
    return send(res, 200, { ok: true });
  }

  // ---------- Cupões ----------
  if (a === "coupons") {
    const rows = await q(`SELECT c.*, p.name AS product_name,
        (SELECT COUNT(*)::int FROM orders o WHERE o.producer_id = c.producer_id AND upper(o.coupon) = upper(c.code) AND o.status = 'paid') AS paid_uses,
        COALESCE((SELECT SUM(o.discount)::bigint FROM orders o WHERE o.producer_id = c.producer_id AND upper(o.coupon) = upper(c.code) AND o.status = 'paid'),0) AS discounted
      FROM coupons c LEFT JOIN products p ON p.id = c.product_id WHERE c.producer_id = $1 ORDER BY c.active DESC, c.id DESC`, [P]);
    return send(res, 200, rows.map((r) => ({ ...r, discounted: Number(r.discounted) })));
  }
  if (a === "coupon_save" && M === "POST") {
    const b = await readJson(req);
    const code = clean(b.code, 30).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (code.length < 3) return fail(res, 400, "O código precisa de 3 ou mais letras ou números (ex.: NATAL20).");
    const kind = b.kind === "fixed" ? "fixed" : "pct";
    const value = Math.max(1, Math.round(Number(b.value) || 0));
    if (kind === "pct" && value > 90) return fail(res, 400, "O desconto máximo é 90%.");
    const pid = Number(b.product_id) || null;
    if (pid) await ownProduct(pid);
    const exp = b.expires_at && /^\d{4}-\d{2}-\d{2}$/.test(b.expires_at) ? b.expires_at + "T23:59:59+01:00" : null;
    const clash = await one(`SELECT id FROM coupons WHERE producer_id = $1 AND upper(code) = $2`, [P, code]);
    if (clash && clash.id !== Number(b.id)) return fail(res, 409, "Já tens um cupão com esse código.");
    const vals = [code, kind, value, pid, Math.max(0, Math.round(Number(b.max_uses) || 0)), exp, b.active !== false];
    let row;
    if (b.id) [row] = await q(`UPDATE coupons SET code=$1, kind=$2, value=$3, product_id=$4, max_uses=$5, expires_at=$6, active=$7 WHERE id=$8 AND producer_id=$9 RETURNING *`, [...vals, b.id, P]);
    else [row] = await q(`INSERT INTO coupons (code, kind, value, product_id, max_uses, expires_at, active, producer_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`, [...vals, P]);
    return send(res, 200, row);
  }
  if (a === "coupon_delete" && M === "POST") {
    const b = await readJson(req);
    await q(`DELETE FROM coupons WHERE id = $1 AND producer_id = $2`, [b.id, P]);
    return send(res, 200, { ok: true });
  }

  // ---------- Quizzes ----------
  if (a && a.startsWith("quiz")) { if (await quizAdmin(a, { req, res, qs, M, P })) return; }

  // ---------- Financeiro ----------
  if (a === "finance") {
    const fin = await finance(P);
    const days = fin.release_days;
    const statement = await q(`SELECT o.id, o.customer_name, o.total, o.fee, o.commission, o.discount, o.status, o.paid_at, o.refunded_at, o.items,
        (o.paid_at + ($2 || ' days')::interval) AS release_at, (o.paid_at <= now() - ($2 || ' days')::interval) AS released
      FROM orders o WHERE o.producer_id = $1 AND o.status IN ('paid','refunded') ORDER BY COALESCE(o.paid_at, o.created_at) DESC LIMIT 100`, [P, String(days)]);
    const withdrawals = await q(`SELECT id, amount, fee, bank, status, note, paid_at, created_at FROM withdrawals WHERE kind = 'producer' AND producer_id = $1 ORDER BY id DESC LIMIT 50`, [P]);
    return send(res, 200, { ...fin, bank: me.bank || {}, statement, withdrawals });
  }
  if (a === "bank_save" && M === "POST") {
    const b = cleanBank(await readJson(req));
    if (!ibanOk(b.iban)) return fail(res, 400, "Confirma o IBAN: em Angola começa por AO06 e tem 25 caracteres.");
    if (b.holder.length < 3) return fail(res, 400, "Escreve o nome do titular da conta.");
    const [p] = await q(`UPDATE producers SET bank = $1::text::jsonb WHERE id = $2 RETURNING *`, [JSON.stringify(b), P]);
    return send(res, 200, { ok: true, bank: p.bank });
  }
  if (a === "withdraw" && M === "POST") {
    if (me.status !== "active") return fail(res, 403, "A tua conta ainda está em análise. Os levantamentos ficam disponíveis depois da aprovação.");
    const b = await readJson(req);
    const bank = me.bank || {};
    if (!bank.iban) return fail(res, 400, "Indica primeiro o teu IBAN.");
    const fin = await finance(P);
    const amount = Math.round(Number(b.amount) || 0);
    if (amount < fin.withdraw_min) return fail(res, 400, `O valor mínimo para levantar é ${kz(fin.withdraw_min)}.`);
    if (amount > fin.available) return fail(res, 400, `Só tens ${kz(fin.available)} disponíveis.`);
    const open = await one(`SELECT COUNT(*)::int AS n FROM withdrawals WHERE kind='producer' AND producer_id=$1 AND status='requested'`, [P]);
    if (open.n >= 3) return fail(res, 429, "Já tens 3 levantamentos em processamento. Aguarda que sejam pagos.");
    const [w] = await q(`INSERT INTO withdrawals (kind, producer_id, amount, fee, bank) VALUES ('producer',$1,$2,$3,$4::text::jsonb) RETURNING *`, [P, amount, fin.withdraw_fee, JSON.stringify(bank)]);
    if (G.notify_email && P !== 1) sendEmail({ to: G.notify_email, subject: `Pedido de levantamento: ${kz(amount)} · ${me.business_name || me.name}`, html: `<p><b>${me.business_name || me.name}</b> pediu um levantamento de <b>${kz(amount)}</b> para o IBAN ${bank.iban} (${bank.holder}).</p><p><a href="${siteUrl(req)}/midas#/plataforma/saques">Abrir na MidasPay</a></p>` }).catch(() => {});
    return send(res, 200, w);
  }

  // ---------- Webhooks ----------
  // ---------- Integrações (Utmify, pixels por produto) ----------
  if (a === "integrations") {
    const rows = await q(`SELECT id, kind, name, config, products, active, last_status, last_at, created_at, (secret <> '') AS secret_set FROM integrations WHERE producer_id = $1 ORDER BY id`, [P]);
    return send(res, 200, rows);
  }
  if (a === "integration_save" && M === "POST") {
    const b = await readJson(req);
    if (!KINDS[b.kind]) return fail(res, 400, "Tipo de integração desconhecido.");
    const c = b.config || {};
    const config = b.kind === "utmify" ? { fx: Math.max(0, Math.min(100000, Number(c.fx) || 0)), method: ["pix", "boleto", "credit_card"].includes(c.method) ? c.method : "pix" }
      : b.kind === "meta" ? { pixel_id: String(c.pixel_id || "").replace(/\D/g, "").slice(0, 20), test_code: clean(c.test_code, 40) }
      : b.kind === "tiktok" ? { pixel_id: String(c.pixel_id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 30) }
      : { tag_id: String(c.tag_id || "").replace(/[^A-Za-z0-9-]/g, "").toUpperCase().slice(0, 30) };
    if (b.kind === "utmify" && !config.fx) return fail(res, 400, "Indica o câmbio: quantos Kz vale 1 dólar.");
    if ((b.kind === "meta" || b.kind === "tiktok") && !config.pixel_id) return fail(res, 400, "Indica o ID do pixel.");
    if (b.kind === "google" && !/^(G|AW)-/.test(config.tag_id)) return fail(res, 400, "O ID do Google começa por G- (Analytics) ou AW- (Ads).");
    const prods = (Array.isArray(b.products) ? b.products : []).map(Number).filter(Number.isInteger);
    const own = prods.length ? (await q(`SELECT id FROM products WHERE producer_id = $1 AND id = ANY($2::int[])`, [P, "{" + prods.join(",") + "}"])).map((r) => r.id) : [];
    const name = clean(b.name, 60) || KINDS[b.kind].name;
    const secret = typeof b.secret === "string" ? b.secret.trim().slice(0, 400) : "";
    let row;
    if (b.id) {
      [row] = await q(`UPDATE integrations SET name=$1, config=$2::text::jsonb, products=$3::int[], active=$4, secret = CASE WHEN $5 = '-' THEN '' WHEN $5 <> '' THEN $5 ELSE secret END
        WHERE id=$6 AND producer_id=$7 RETURNING id`, [name, JSON.stringify(config), "{" + own.join(",") + "}", b.active !== false, secret, Number(b.id), P]);
      if (!row) return fail(res, 404, "Integração não encontrada.");
    } else {
      if (b.kind === "utmify" && !secret) return fail(res, 400, "Cola o token da credencial de API da Utmify.");
      if ((await one(`SELECT COUNT(*)::int AS n FROM integrations WHERE producer_id = $1`, [P])).n >= 40) return fail(res, 400, "Limite de 40 integrações.");
      [row] = await q(`INSERT INTO integrations (producer_id, kind, name, config, products, active, secret) VALUES ($1,$2,$3,$4::text::jsonb,$5::int[],$6,$7) RETURNING id`,
        [P, b.kind, name, JSON.stringify(config), "{" + own.join(",") + "}", b.active !== false, secret === "-" ? "" : secret]);
    }
    return send(res, 200, { ok: true, id: row.id });
  }
  if (a === "integration_delete" && M === "POST") {
    const b = await readJson(req);
    await q(`DELETE FROM integrations WHERE id = $1 AND producer_id = $2`, [Number(b.id), P]);
    return send(res, 200, { ok: true });
  }
  if (a === "integration_test" && M === "POST") {
    const b = await readJson(req);
    const it = await one(`SELECT * FROM integrations WHERE id = $1 AND producer_id = $2`, [Number(b.id), P]);
    if (!it) return fail(res, 404, "Integração não encontrada.");
    let status;
    if (it.kind === "utmify") {
      if (!it.secret) return fail(res, 400, "Falta o token da Utmify.");
      const last = await one(`SELECT * FROM orders WHERE producer_id = $1 ORDER BY created_at DESC LIMIT 1`, [P]);
      const fake = last || { id: "TESTE-" + rid(6), product_id: 0, items: [{ product_id: 0, name: "Produto de teste", price: 1000 }], total: 1000, customer_name: "Cliente Teste", customer_email: "teste@midaspay.ao", customer_phone: "923000000", utm: { utm_source: "FB" }, created_at: new Date() };
      status = (await sendUtmify(it, utmifyPayload({ ...fake, created_at: new Date() }, it, { test: true, event: "order.paid" }))).status.replace("ok ·", "teste ok ·");
    } else if (it.kind === "meta") {
      if (!it.secret) return send(res, 200, { status: "Sem token da API de Conversões: este pixel funciona só no navegador." });
      const s = { ...(await producerSettings(P)), meta_pixel_id: it.config.pixel_id, meta_capi_token: it.secret, meta_test_code: it.config.test_code || "", _pid: P };
      const r = await capi({ event: "PageView", eventId: "test_" + rid(8), tracking: { url: siteUrl(req) + "/" }, settings: s });
      status = r.ok ? "teste ok · a Meta recebeu o evento" : "erro · " + r.detail;
    } else status = "Este tipo funciona no navegador do cliente: abre a página e confirma na ferramenta.";
    await q(`UPDATE integrations SET last_status = $1, last_at = now() WHERE id = $2`, [status.slice(0, 240), it.id]);
    return send(res, 200, { status });
  }
  if (a === "webhooks") return send(res, 200, { hooks: await q(`SELECT * FROM webhooks WHERE producer_id = $1 ORDER BY id`, [P]), events: EVENTS });
  if (a === "webhook_save" && M === "POST") {
    const b = await readJson(req);
    const url = safeUrl(b.url);
    if (!/^https?:\/\//.test(url)) return fail(res, 400, "Escreve um URL completo, a começar por https://");
    const events = (Array.isArray(b.events) ? b.events : []).filter((e) => EVENTS.includes(e));
    if (!events.length) return fail(res, 400, "Escolhe pelo menos um evento.");
    let row;
    if (b.id) [row] = await q(`UPDATE webhooks SET url=$1, events=$2::text::jsonb, active=$3 WHERE id=$4 AND producer_id=$5 RETURNING *`, [url, JSON.stringify(events), b.active !== false, b.id, P]);
    else [row] = await q(`INSERT INTO webhooks (url, events, secret, active, producer_id) VALUES ($1,$2::text::jsonb,$3,$4,$5) RETURNING *`, [url, JSON.stringify(events), "whsec_" + rid(18), b.active !== false, P]);
    return send(res, 200, row);
  }
  if (a === "webhook_delete" && M === "POST") { const b = await readJson(req); await q(`DELETE FROM webhooks WHERE id=$1 AND producer_id=$2`, [b.id, P]); return send(res, 200, { ok: true }); }
  if (a === "webhook_test" && M === "POST") {
    const b = await readJson(req);
    const h = await one(`SELECT * FROM webhooks WHERE id=$1 AND producer_id=$2`, [b.id, P]);
    if (!h) return fail(res, 404, "Webhook não encontrado.");
    return send(res, 200, { status: await testHook(h) });
  }

  // ---------- Definições ----------
  const publicSettings = (x) => {
    const o = { ...x };
    o.meta_capi_token_set = !!x.meta_capi_token; o.meta_ads_token_set = !!x.meta_ads_token;
    for (const k of ["meta_capi_token", "meta_ads_token", "session_v", "admin_pw_hash", "reset_hash", "reset_exp", "_producer", "admin_pw_score", "wa_token", "sso_hash", "sso_exp"]) delete o[k];
    return o;
  };
  if (a === "settings") return send(res, 200, { ...publicSettings(S0), producer: publicProducer(me) });
  if (a === "settings_save" && M === "POST") {
    const b = await readJson(req);
    const patch = {};
    if ("business_name" in b) patch.business_name = clean(b.business_name, 80);
    if ("notify_email" in b) { const e = clean(b.notify_email, 160); if (e && !isEmail(e)) return fail(res, 400, "E-mail de notificações inválido."); patch.notify_email = e; }
    if ("support_email" in b) { const e = clean(b.support_email, 160); if (e && !isEmail(e)) return fail(res, 400, "E-mail de suporte inválido."); patch.support_email = e; }
    if ("support_whatsapp" in b) patch.support_whatsapp = clean(b.support_whatsapp, 20).replace(/\D/g, "");
    if ("recovery_message" in b) patch.recovery_message = clean(b.recovery_message, 1000);
    if ("meta_pixel_id" in b) patch.meta_pixel_id = clean(b.meta_pixel_id, 30).replace(/\D/g, "");
    if ("meta_test_code" in b) patch.meta_test_code = clean(b.meta_test_code, 40).replace(/[^A-Za-z0-9]/g, "");
    if ("meta_ad_account" in b) patch.meta_ad_account = clean(b.meta_ad_account, 40).replace(/\D/g, "");
    if ("fx_rate" in b) patch.fx_rate = Math.max(0, Number(b.fx_rate) || 0);
    if ("tax_pct" in b) patch.tax_pct = Math.max(0, Math.min(60, Number(b.tax_pct) || 0));
    if ("unit_cost" in b) patch.unit_cost = Math.max(0, Math.round(Number(b.unit_cost) || 0));
    if (typeof b.meta_capi_token === "string" && b.meta_capi_token.trim()) patch.meta_capi_token = b.meta_capi_token.trim() === "-" ? "" : clean(b.meta_capi_token, 600).replace(/\s/g, "");
    if (typeof b.meta_ads_token === "string" && b.meta_ads_token.trim()) patch.meta_ads_token = b.meta_ads_token.trim() === "-" ? "" : clean(b.meta_ads_token, 600).replace(/\s/g, "");
    if ("affiliate_pct" in b) patch.affiliate_pct = Math.max(0, Math.min(90, Math.round(Number(b.affiliate_pct) || 0)));
    // Pagamento por referência: é da plataforma, só o dono muda
    if (OWNER) {
      if ("entity" in b) patch.entity = clean(b.entity, 10).replace(/\D/g, "");
      if ("reference" in b) patch.reference = clean(b.reference, 20).replace(/\D/g, "");
      if ("reference_hours" in b) patch.reference_hours = Math.max(1, Math.min(168, Number(b.reference_hours) || 24));
    }
    await setProducerSettings(P, patch);
    return send(res, 200, publicSettings(await producerSettings(P)));
  }
  if (a === "test_email" && M === "POST") {
    if (!process.env.RESEND_API_KEY) return fail(res, 400, "O envio de e-mails ainda não está configurado.");
    if (!S0.notify_email) return fail(res, 400, "Escreve primeiro o e-mail de notificações.");
    const mail = saleEmail({ site: siteUrl(req), order: { id: "MD-TESTE", total: 4900, customer_name: "Cliente de teste", customer_phone: "923000000", items: [{ name: "Produto de teste" }] }, productName: "Produto de teste" });
    const r = await sendEmail({ to: S0.notify_email, ...mail, subject: "[Teste] " + mail.subject });
    if (!r.ok) return fail(res, 502, resendHelp(r.error, S0.notify_email));
    return send(res, 200, { ok: true });
  }

  // ---------- Upload de imagens (banners, produtos) ----------
  if (a === "upload" && M === "POST") {
    if (await limited("upload:" + P, 120, 3600)) return fail(res, 429, "Muitos envios seguidos. Espera um pouco.");
    await hit("upload:" + P);
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (mime === "application/pdf") {
      // Ficheiros de entrega (PDF): ficam no Blob com um nome impossível de adivinhar
      const data = await readRaw(req);
      if (data.slice(0, 5).toString() !== "%PDF-") return fail(res, 415, "O ficheiro não é um PDF válido.");
      return send(res, 200, { url: await saveFile(data, "application/pdf", "pdf", "entregas") });
    }
    if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) return fail(res, 415, "Envia uma imagem JPG, PNG, WEBP ou GIF, ou um PDF.");
    const data = await readRaw(req);
    return send(res, 200, { url: await saveImage(data, mime, "p" + P) });
  }

  // ======================================================================
  // ---------- Plataforma (só a conta-dona) ----------
  if (a && a.startsWith("plat_")) ownerOnly();
  if (a === "plat_files" && M === "POST") return send(res, 200, await moveOldImages(15));
  // Importa um ficheiro de entrega encriptado (publicado no site) para o Blob. A chave vem só no pedido.
  if (a === "plat_import_file" && M === "POST") {
    const b = await readJson(req);
    const path = String(b.path || "");
    if (!/^\/readpals\/_enc\/[a-z0-9_-]+\.bin$/.test(path)) return fail(res, 400, "Caminho inválido.");
    const key = Buffer.from(String(b.key || ""), "hex");
    if (key.length !== 32) return fail(res, 400, "Chave inválida.");
    const r = await fetch(siteUrl(req) + path, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) return fail(res, 404, "Ficheiro não encontrado.");
    const buf = Buffer.from(await r.arrayBuffer());
    let data;
    try {
      const { createDecipheriv } = await import("node:crypto");
      const d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12)); d.setAuthTag(buf.subarray(12, 28));
      data = Buffer.concat([d.update(buf.subarray(28)), d.final()]);
    } catch { return fail(res, 400, "Não foi possível desencriptar."); }
    if (data.subarray(0, 5).toString() !== "%PDF-") return fail(res, 415, "Não é um PDF.");
    return send(res, 200, { url: await saveFile(data, "application/pdf", "pdf", "entregas"), size: data.length });
  }
  if (a === "plat_files") {
    const [{ n, mb }] = await q(`SELECT COUNT(*)::int AS n, COALESCE(ROUND(SUM(size)/1048576.0, 1), 0)::float AS mb FROM files WHERE id LIKE 'pub\\_%' AND mime NOT LIKE 'moved:%'`);
    return send(res, 200, { blob: blobOn(), left: n, mb });
  }
  if (a === "plat_overview") {
    await expireOld();
    syncProxyPay(req).catch(() => {});
    const t = await one(`SELECT COALESCE(SUM(total) FILTER (WHERE status='paid'),0)::bigint AS gmv, COALESCE(SUM(fee) FILTER (WHERE status='paid'),0)::bigint AS fees,
        COUNT(*) FILTER (WHERE status='paid')::int AS sales, COUNT(*) FILTER (WHERE status='review')::int AS review,
        COALESCE(SUM(total) FILTER (WHERE status='review'),0)::bigint AS review_v,
        COALESCE(SUM(total) FILTER (WHERE status='paid' AND paid_at >= now() - interval '30 days'),0)::bigint AS gmv30,
        COALESCE(SUM(fee) FILTER (WHERE status='paid' AND paid_at >= now() - interval '30 days'),0)::bigint AS fees30
      FROM orders`);
    const pr = await one(`SELECT COUNT(*)::int AS n, COUNT(*) FILTER (WHERE status='pending')::int AS pending, COUNT(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS new30 FROM producers WHERE id <> 1`);
    const w = await one(`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount),0)::bigint AS v FROM withdrawals WHERE status='requested'`);
    const top = await q(`SELECT pr.id, COALESCE(NULLIF(pr.business_name,''), pr.name) AS name, COALESCE(SUM(o.total),0)::bigint AS v, COUNT(o.id)::int AS n
      FROM producers pr LEFT JOIN orders o ON o.producer_id = pr.id AND o.status='paid' AND o.paid_at >= now() - interval '30 days'
      GROUP BY pr.id ORDER BY v DESC LIMIT 6`);
    const n = (x) => Number(x) || 0;
    return send(res, 200, { gmv: n(t.gmv), fees: n(t.fees), sales: t.sales, review: t.review, review_v: n(t.review_v), gmv30: n(t.gmv30), fees30: n(t.fees30),
      producers: pr.n, producers_pending: pr.pending, producers_new30: pr.new30, withdrawals: w.n, withdrawals_v: n(w.v), top: top.map((x) => ({ ...x, v: n(x.v) })),
      proxypay: ppEnabled() });
  }
  if (a === "plat_producers") {
    const rows = await q(`SELECT pr.id, pr.email, pr.name, pr.business_name, pr.phone, pr.role, pr.status, pr.fee_pct, pr.bank, pr.created_at, pr.last_login,
        (SELECT COUNT(*)::int FROM products p WHERE p.producer_id = pr.id) AS products,
        COALESCE((SELECT SUM(total)::bigint FROM orders o WHERE o.producer_id = pr.id AND o.status='paid'),0) AS gmv,
        COALESCE((SELECT SUM(fee)::bigint FROM orders o WHERE o.producer_id = pr.id AND o.status='paid'),0) AS fees,
        (SELECT COUNT(*)::int FROM orders o WHERE o.producer_id = pr.id AND o.status='paid') AS sales
      FROM producers pr ORDER BY CASE pr.status WHEN 'pending' THEN 0 ELSE 1 END, gmv DESC, pr.id`);
    const out = [];
    for (const r of rows) out.push({ ...r, gmv: Number(r.gmv), fees: Number(r.fees), fee_pct: r.fee_pct === null ? null : Number(r.fee_pct), balance: (await finance(r.id)).available });
    return send(res, 200, { producers: out, default_fee: Number(G.platform_fee_pct) || 0 });
  }
  if (a === "plat_producer_save" && M === "POST") {
    const b = await readJson(req);
    if (Number(b.id) === 1) return fail(res, 400, "A conta-dona não pode ser alterada aqui.");
    const status = ["active", "pending", "blocked"].includes(b.status) ? b.status : "active";
    const fee = b.fee_pct === "" || b.fee_pct === null || b.fee_pct === undefined ? null : Math.max(0, Math.min(50, Number(b.fee_pct) || 0));
    const [r] = await q(`UPDATE producers SET status = $1, fee_pct = $2 WHERE id = $3 RETURNING id, status, fee_pct`, [status, fee, b.id]);
    if (!r) return fail(res, 404, "Produtor não encontrado.");
    if (status === "blocked") await q(`UPDATE producers SET session_v = session_v + 1 WHERE id = $1`, [b.id]);
    return send(res, 200, r);
  }
  if (a === "plat_producer_delete" && M === "POST") {
    const b = await readJson(req);
    const id = Number(b.id);
    if (!id || id === 1) return fail(res, 400, "A conta-dona não pode ser eliminada.");
    const pr = await one(`SELECT id, name, email FROM producers WHERE id = $1`, [id]);
    if (!pr) return fail(res, 404, "Produtor não encontrado.");
    if (String(b.confirm || "").trim().toLowerCase() !== String(pr.email || "").toLowerCase()) return fail(res, 400, "Para confirmar, escreve o e-mail da conta.");
    const paid = await one(`SELECT COUNT(*)::int AS n FROM orders WHERE producer_id = $1 AND status = 'paid'`, [id]);
    const wd = await one(`SELECT COUNT(*)::int AS n FROM withdrawals WHERE producer_id = $1 AND status = 'requested'`, [id]);
    if (paid.n || wd.n) return fail(res, 409, "Esta conta tem vendas pagas ou levantamentos pendentes. Suspende-a em vez de a eliminar, para manter o histórico financeiro.");
    await q(`DELETE FROM m_messages WHERE course_id IN (SELECT id FROM m_courses WHERE producer_id = $1)`, [id]);
    await q(`DELETE FROM m_grants WHERE product_id IN (SELECT id FROM products WHERE producer_id = $1)`, [id]);
    for (const t of ["orders", "visits", "capi_log", "webhooks", "integrations", "coupons", "withdrawals", "affiliates", "m_courses", "quizzes", "checkouts", "products"]) {
      await q(`DELETE FROM ${t} WHERE producer_id = $1`, [id]);
    }
    await q(`DELETE FROM producers WHERE id = $1`, [id]);
    return send(res, 200, { ok: true, id });
  }
  if (a === "plat_withdrawals") {
    const rows = await q(`SELECT w.*, COALESCE(NULLIF(pr.business_name,''), pr.name) AS producer_name, pr.email AS producer_email, pr.phone AS producer_phone, af.name AS affiliate_name
      FROM withdrawals w LEFT JOIN producers pr ON pr.id = w.producer_id LEFT JOIN affiliates af ON af.id = w.affiliate_id
      ORDER BY CASE w.status WHEN 'requested' THEN 0 ELSE 1 END, w.id DESC LIMIT 200`);
    return send(res, 200, rows);
  }
  if (a === "plat_withdrawal_status" && M === "POST") {
    const b = await readJson(req);
    const to = ["paid", "rejected"].includes(b.status) ? b.status : null;
    if (!to) return fail(res, 400, "Estado inválido.");
    const [w] = await q(`UPDATE withdrawals SET status = $1, note = $2, paid_at = CASE WHEN $1 = 'paid' THEN now() ELSE NULL END WHERE id = $3 AND status = 'requested' RETURNING *`, [to, clean(b.note, 300), b.id]);
    if (!w) return fail(res, 404, "Levantamento não encontrado ou já tratado.");
    if (w.kind === "affiliate" && to === "paid") {
      await q(`UPDATE orders SET commission_paid_at = now() WHERE affiliate_id = $1 AND status = 'paid' AND commission_paid_at IS NULL AND paid_at <= $2`, [w.affiliate_id, w.created_at]);
    }
    const pr = await one(`SELECT email, name FROM producers WHERE id = $1`, [w.producer_id]);
    if (w.kind === "producer" && pr && pr.email) {
      sendEmail({ to: pr.email, subject: to === "paid" ? `💸 Levantamento pago: ${kz(w.amount)}` : `Levantamento recusado: ${kz(w.amount)}`,
        html: to === "paid" ? `<p>Olá ${pr.name.split(" ")[0]}, transferimos <b>${kz(w.amount - w.fee)}</b> para o IBAN ${w.bank.iban}.</p>${w.note ? `<p>${w.note}</p>` : ""}` : `<p>Olá ${pr.name.split(" ")[0]}, o levantamento de ${kz(w.amount)} foi recusado e o valor voltou ao teu saldo.</p>${w.note ? `<p>Motivo: ${w.note}</p>` : ""}` }).catch(() => {});
    }
    return send(res, 200, w);
  }
  if (a === "plat_settings") {
    const keys = ["platform_fee_pct", "platform_fee_fixed", "release_days", "withdraw_min", "withdraw_fee", "signup_open", "signup_review", "platform_whatsapp", "entity", "reference", "reference_hours", "notify_email", "email_from",
      "wa_on", "wa_phone_id", "wa_template", "wa_lang", "wa_last"];
    return send(res, 200, { ...Object.fromEntries(keys.map((k) => [k, G[k]])), wa_token_set: !!G.wa_token, proxypay: ppEnabled(), proxypay_entity: ppEntity(), proxypay_sandbox: !!process.env.PROXYPAY_SANDBOX, site: siteUrl(req) });
  }
  if (a === "plat_settings_save" && M === "POST") {
    const b = await readJson(req);
    const patch = {};
    if ("platform_fee_pct" in b) patch.platform_fee_pct = Math.max(0, Math.min(50, Number(b.platform_fee_pct) || 0));
    if ("platform_fee_fixed" in b) patch.platform_fee_fixed = Math.max(0, Math.round(Number(b.platform_fee_fixed) || 0));
    if ("release_days" in b) patch.release_days = Math.max(0, Math.min(60, Math.round(Number(b.release_days) || 0)));
    if ("withdraw_min" in b) patch.withdraw_min = Math.max(0, Math.round(Number(b.withdraw_min) || 0));
    if ("withdraw_fee" in b) patch.withdraw_fee = Math.max(0, Math.round(Number(b.withdraw_fee) || 0));
    if ("signup_open" in b) patch.signup_open = !!b.signup_open;
    if ("signup_review" in b) patch.signup_review = !!b.signup_review;
    if ("platform_whatsapp" in b) patch.platform_whatsapp = clean(b.platform_whatsapp, 20).replace(/\D/g, "");
    if ("entity" in b) patch.entity = clean(b.entity, 10).replace(/\D/g, "");
    if ("reference" in b) patch.reference = clean(b.reference, 20).replace(/\D/g, "");
    if ("reference_hours" in b) patch.reference_hours = Math.max(1, Math.min(168, Number(b.reference_hours) || 24));
    if ("email_from" in b) {
      const v = String(b.email_from || "").trim().replace(/[\r\n]/g, "").slice(0, 120);
      if (v && !/^([^<>@]{1,60}\s)?<?[^\s@<>]+@[a-z0-9-]+(\.[a-z0-9-]+)+>?$/i.test(v)) return fail(res, 400, "Remetente inválido. Exemplo: MidasPay <vendas@usemidaspay.online>");
      patch.email_from = v;
    }
    if ("wa_on" in b) patch.wa_on = !!b.wa_on;
    if ("wa_phone_id" in b) patch.wa_phone_id = String(b.wa_phone_id || "").replace(/\D/g, "").slice(0, 25);
    if ("wa_template" in b) patch.wa_template = String(b.wa_template || "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 60) || "acesso_liberado";
    if ("wa_lang" in b) patch.wa_lang = String(b.wa_lang || "").replace(/[^A-Za-z_]/g, "").slice(0, 10) || "pt_PT";
    if (typeof b.wa_token === "string" && b.wa_token.trim()) patch.wa_token = b.wa_token.trim() === "-" ? "" : b.wa_token.trim().slice(0, 600);
    if (patch.wa_on && !((patch.wa_phone_id ?? G.wa_phone_id) && (patch.wa_token ?? G.wa_token))) return fail(res, 400, "Para ligar o WhatsApp, indica o ID do número e o token.");
    await setSettings(patch);
    return send(res, 200, { ok: true });
  }
  if (a === "plat_wa_test" && M === "POST") {
    const b = await readJson(req);
    const to = waPhone(b.to);
    if (!to) return fail(res, 400, "Escreve um número de WhatsApp válido (ex.: 923 000 000).");
    const g = await getSettings();
    if (!g.wa_phone_id || !g.wa_token) return fail(res, 400, "Guarda primeiro o ID do número e o token.");
    const r = await sendTemplate(g, to, ["Adelmo", "MD-TESTE", "Produto de teste", siteUrl(req) + "/acesso?o=MD-TESTE&t=teste"]);
    await setSettings({ wa_last: `teste ${r.status} · ${new Date().toISOString()}` });
    return send(res, 200, r);
  }
  if (a === "plat_sync" && M === "POST") {
    if (!ppEnabled()) return fail(res, 400, "A ProxyPay não está ligada.");
    return send(res, 200, { confirmed: await syncProxyPay(req) });
  }

  return fail(res, 404, "Ação desconhecida.");
});
