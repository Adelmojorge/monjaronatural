// API do painel Midas (protegida por sessão)
import { q, one, getSettings, setSettings, expireOld, limited, hit, clearHits } from "./_lib/db.js";
import { send, fail, readJson, readRaw, query, siteUrl, rid, clean, slugify, safeUrl, isEmail, kz, wrap } from "./_lib/util.js";
import { passwordOk, sessionCookie, clearCookie, isAuthed, passwordStrength, clientIp, hashPassword, sha256 } from "./_lib/auth.js";
import { fire, testHook, EVENTS } from "./_lib/hooks.js";
import { sendEmail, accessEmail, recoveryEmail, saleEmail, resetEmail } from "./_lib/email.js";
import { capi, orderCustom, adAccountInfo, insights, splitNameId, utmParts } from "./_lib/meta.js";

function resendHelp(err, to) {
  if (/own email|testing emails|verify a domain/i.test(err || "")) {
    return `O Resend só envia para o e-mail da tua conta Resend até verificares um domínio. Não foi possível enviar para ${to}.`;
  }
  return "O Resend recusou o envio" + (err ? `: ${err}` : ". Confirma a chave e o remetente.");
}

const STATUSES = ["pending", "review", "paid", "cancelled", "expired"];
const ORDER_COLS = `o.id, o.token, o.checkout_id, o.product_id, o.customer_name, o.customer_phone, o.customer_email, o.items, o.total, o.status,
  (o.proof_file IS NOT NULL) AS has_proof, o.utm, o.notes, o.recovery_count, o.recovered_at, o.expires_at, o.proof_at, o.paid_at, o.cancelled_at, o.created_at,
  o.affiliate_id, o.commission, (SELECT name FROM affiliates af WHERE af.id = o.affiliate_id) AS affiliate_name,
  p.name AS product_name, c.slug AS checkout_slug`;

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

function cleanCheckoutConfig(cfg = {}) {
  return {
    title: clean(cfg.title, 120),
    subtitle: clean(cfg.subtitle, 220),
    banner_url: safeUrl(cfg.banner_url),
    badges: (Array.isArray(cfg.badges) ? cfg.badges : String(cfg.badges || "").split(",")).map((b) => clean(b, 30)).filter(Boolean).slice(0, 4),
    guarantee_days: Math.max(0, Math.min(365, Number(cfg.guarantee_days) || 0)),
    cta_text: clean(cfg.cta_text, 60),
    redirect_url: safeUrl(cfg.redirect_url),
    footer_note: clean(cfg.footer_note, 240),
    ask_email: cfg.ask_email !== false,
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

async function deliverAccess(req, order) {
  if (!order.customer_email) return;
  const ids = (order.items || []).map((i) => i.product_id);
  const products = await q(`SELECT name, delivery_url, delivery_note FROM products WHERE id = ANY($1::int[])`, ["{" + ids.join(",") + "}"]);
  const useful = products.filter((p) => p.delivery_url || p.delivery_note);
  if (!useful.length) return;
  await sendEmail({ to: order.customer_email, ...accessEmail({ site: siteUrl(req), order, products: useful }) });
}

export default wrap(async (req, res) => {
  const qs = query(req);
  const a = qs.a;
  const M = req.method;

  // ---------- Sessão ----------
  if (a === "login" && M === "POST") {
    const ip = clientIp(req);
    if (await limited("login:" + ip, 8, 900)) return fail(res, 429, "Demasiadas tentativas. Por segurança, espera 15 minutos e tenta outra vez.");
    const b = await readJson(req);
    const sp = await getSettings();
    if (!passwordOk(b.password, sp.admin_pw_hash)) {
      await hit("login:" + ip);
      await new Promise((r) => setTimeout(r, 700));
      return fail(res, 401, "Palavra-passe incorreta.");
    }
    await clearHits("login:" + ip);
    const s0 = await getSettings();
    return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, s0.session_v || 1) });
  }
  if (a === "logout") return send(res, 200, { ok: true }, { "Set-Cookie": clearCookie() });

  // ---------- Recuperar a palavra-passe (link por e-mail, 30 min, uso único) ----------
  if (a === "reset_request" && M === "POST") {
    const ip = clientIp(req);
    if (await limited("reset:" + ip, 3, 3600) || await limited("reset:all", 8, 3600)) return fail(res, 429, "Já pediste vários links. Espera uma hora e verifica o teu e-mail (e a pasta de spam).");
    await hit("reset:" + ip); await hit("reset:all");
    const s = await getSettings();
    const to = s.notify_email || process.env.ADMIN_EMAIL || "";
    if (!to || !process.env.RESEND_API_KEY) return fail(res, 400, "Não há e-mail de recuperação configurado. Na Vercel, muda o ADMIN_PASSWORD e volta a publicar.");
    const token = rid(32);
    await setSettings({ reset_hash: sha256(token), reset_exp: Date.now() + 30 * 60 * 1000 });
    const base = process.env.VERCEL ? (process.env.SITE_URL || "https://monjaronatural.vercel.app").replace(/\/$/, "") : siteUrl(req);
    const r = await sendEmail({ to, ...resetEmail({ site: base, link: `${base}/midas?reset=${token}` }) });
    if (!r.ok) return fail(res, 502, "Não foi possível enviar o e-mail agora. Tenta daqui a pouco.");
    const [u, d] = to.split("@");
    return send(res, 200, { ok: true, to: u.slice(0, 2) + "•••" + u.slice(-1) + "@" + d });
  }
  if (a === "reset_confirm" && M === "POST") {
    const ip = clientIp(req);
    if (await limited("resetc:" + ip, 10, 900)) return fail(res, 429, "Demasiadas tentativas. Espera 15 minutos.");
    const b = await readJson(req);
    const s = await getSettings();
    const valid = s.reset_hash && Number(s.reset_exp) > Date.now() && sha256(String(b.token || "")) === s.reset_hash;
    if (!valid) { await hit("resetc:" + ip); return fail(res, 400, "Este link já não é válido (expirou ou já foi usado). Pede um novo."); }
    const pw = String(b.password || "");
    if (pw.length < 10 || passwordStrength(pw) < 3) return fail(res, 400, "Usa pelo menos 10 caracteres, misturando maiúsculas, minúsculas, números ou símbolos.");
    const v = (Number(s.session_v) || 1) + 1;
    await setSettings({ admin_pw_hash: hashPassword(pw), admin_pw_score: passwordStrength(pw), reset_hash: "", reset_exp: 0, session_v: v });
    await clearHits("login:" + ip);
    return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, v) });
  }

  const S0 = await getSettings();
  if (!isAuthed(req, S0.session_v || 1)) return fail(res, 401, "Sessão terminada. Entra novamente.");
  if (a === "logout_all" && M === "POST") {
    const v = (Number(S0.session_v) || 1) + 1;
    await setSettings({ session_v: v });
    return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, v) });
  }
  if (a === "me") return send(res, 200, { ok: true });
  if (a === "password_change" && M === "POST") {
    const ip = clientIp(req);
    if (await limited("login:" + ip, 8, 900)) return fail(res, 429, "Demasiadas tentativas. Espera 15 minutos.");
    const b = await readJson(req);
    if (!passwordOk(b.current, S0.admin_pw_hash)) { await hit("login:" + ip); return fail(res, 400, "A palavra-passe atual está errada."); }
    const pw = String(b.password || "");
    if (pw.length < 10 || passwordStrength(pw) < 3) return fail(res, 400, "Usa pelo menos 10 caracteres, misturando maiúsculas, minúsculas, números ou símbolos.");
    const v = (Number(S0.session_v) || 1) + 1;
    await setSettings({ admin_pw_hash: hashPassword(pw), admin_pw_score: passwordStrength(pw), reset_hash: "", reset_exp: 0, session_v: v });
    return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, v) });
  }

  // ---------- Estado da configuração ----------
  if (a === "health") {
    let db = true;
    try { await q("SELECT 1"); } catch { db = false; }
    const s = db ? await getSettings() : {};
    return send(res, 200, { db, pw_strength: s.admin_pw_hash ? Number(s.admin_pw_score) || 0 : passwordStrength(), resend: !!process.env.RESEND_API_KEY, email_from: process.env.EMAIL_FROM || "MidasPay <onboarding@resend.dev>", notify_email: s.notify_email || "", site: siteUrl(req) });
  }

  // ---------- Dashboard ----------
  if (a === "stats") {
    await expireOld();
    const days = Math.max(1, Math.min(365, Number(qs.days) || 30));
    const since = `now() - interval '${days} days'`;
    const counts = await q(`SELECT status, COUNT(*)::int AS n, COALESCE(SUM(total),0)::bigint AS v FROM orders WHERE created_at >= ${since} GROUP BY status`);
    const series = await q(
      `WITH d AS (SELECT generate_series((now() AT TIME ZONE 'Africa/Luanda')::date - ${Math.min(days, 60) - 1}, (now() AT TIME ZONE 'Africa/Luanda')::date, '1 day')::date AS day)
       SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
              COALESCE((SELECT SUM(total) FROM orders WHERE status='paid' AND (paid_at AT TIME ZONE 'Africa/Luanda')::date = d.day),0)::bigint AS revenue,
              COALESCE((SELECT COUNT(*) FROM orders WHERE (created_at AT TIME ZONE 'Africa/Luanda')::date = d.day),0)::int AS orders
         FROM d ORDER BY d.day`);
    const top = await q(
      `SELECT p.name, COUNT(*)::int AS n, SUM(o.total)::bigint AS v FROM orders o JOIN products p ON p.id = o.product_id
        WHERE o.status='paid' AND o.created_at >= ${since} GROUP BY p.name ORDER BY v DESC LIMIT 5`);
    const visits = await one(`SELECT COALESCE(SUM(visits),0)::int AS v FROM checkouts`);
    const recent = await q(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id ORDER BY o.created_at DESC LIMIT 6`);
    const by = Object.fromEntries(STATUSES.map((s) => [s, { n: 0, v: 0 }]));
    for (const r of counts) by[r.status] = { n: r.n, v: Number(r.v) };
    return send(res, 200, { days, by, series: series.map((r) => ({ ...r, revenue: Number(r.revenue) })), top: top.map((t) => ({ ...t, v: Number(t.v) })), visits: visits.v, recent });
  }

  // ---------- Meta: testes, registo e campanhas ----------
  if (a === "meta_test" && M === "POST") {
    const out = {};
    if (S0.meta_pixel_id && S0.meta_capi_token) {
      const r = await capi({ event: "PageView", eventId: "test_" + rid(6), tracking: { ip: clientIp(req), ua: String(req.headers["user-agent"] || "") }, url: siteUrl(req) + "/", settings: S0 });
      out.capi = r.ok ? "Ligação OK: a Meta recebeu o evento de teste." : "Erro: " + r.detail;
    } else out.capi = "Falta o ID do pixel ou o token da API de Conversões.";
    if (S0.meta_ads_token && S0.meta_ad_account) {
      try {
        const acc = await adAccountInfo(S0);
        await setSettings({ meta_currency: acc.currency || "" });
        out.ads = `Conta "${acc.name}" ligada (moeda ${acc.currency}).`;
        out.currency = acc.currency;
      } catch (e) { out.ads = e.message; }
    } else out.ads = "Falta a conta de anúncios ou o token de leitura.";
    return send(res, 200, out);
  }
  if (a === "capi_log") return send(res, 200, await q(`SELECT at, event, order_id, ok, detail FROM capi_log ORDER BY id DESC LIMIT 40`));
  if (a === "campaigns") {
    const level = ["campaign", "adset", "ad"].includes(qs.level) ? qs.level : "campaign";
    const today = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
    const until = /^\d{4}-\d{2}-\d{2}$/.test(qs.until || "") ? qs.until : today;
    const since = /^\d{4}-\d{2}-\d{2}$/.test(qs.since || "") ? qs.since : new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    const key = { campaign: "utm_campaign", adset: "utm_medium", ad: "utm_content" }[level];
    const orders = await q(`SELECT id, status, total, utm FROM orders WHERE (created_at AT TIME ZONE 'Africa/Luanda')::date BETWEEN $1::date AND $2::date`, [since, until]);
    const vcol = { campaign: "campaign", adset: "adset", ad: "ad" }[level];
    const vis = await q(`SELECT ${vcol} AS k, page, COUNT(*)::int AS n FROM visits WHERE (at AT TIME ZONE 'Africa/Luanda')::date BETWEEN $1::date AND $2::date GROUP BY 1,2`, [since, until]);
    const rows = new Map();
    const row = (k, name, parent) => {
      if (!rows.has(k)) rows.set(k, { key: k, id: /^\d{8,}$/.test(k) ? k : "", name: name || "", parent: parent || "", vsl: 0, checkout: 0, orders: 0, paid: 0, revenue: 0, pending: 0, spend: 0, impressions: 0, clicks: 0 });
      const r = rows.get(k); if (name && !r.name) r.name = name; return r;
    };
    for (const o of orders) {
      const u = utmParts(o.utm || {});
      const part = u[level];
      const k = part.id || part.name || "__none";
      const r = row(k, part.name, level !== "campaign" ? u.campaign.name : "");
      r.orders++;
      if (o.status === "paid") { r.paid++; r.revenue += o.total; }
      if (o.status === "pending" || o.status === "review") r.pending += o.total;
    }
    for (const v of vis) {
      const r = row(v.k || "__none", "", "");
      if (v.page === "vsl") r.vsl += v.n;
      if (v.page === "checkout") r.checkout += v.n;
    }
    let spendInfo = { connected: !!(S0.meta_ads_token && S0.meta_ad_account), currency: S0.meta_currency || "", fx: Number(S0.fx_rate) || 0, error: "" };
    if (spendInfo.connected) {
      try {
        const data = await insights(S0, level, since, until);
        const rate = spendInfo.currency && spendInfo.currency !== "AOA" ? spendInfo.fx : 1;
        for (const d of data || []) {
          const id = d[level + "_id"], nm = d[level + "_name"];
          const r = row(id, nm, level !== "campaign" ? d.campaign_name : "");
          r.name = nm || r.name;
          r.spend += rate ? Math.round(Number(d.spend || 0) * rate) : 0;
          r.impressions += Number(d.impressions || 0);
          r.clicks += Number(d.inline_link_clicks || 0);
        }
        if (spendInfo.currency && spendInfo.currency !== "AOA" && !spendInfo.fx) spendInfo.error = "Define o câmbio para converter o gasto em Kz.";
      } catch (e) { spendInfo.error = e.message; }
    }
    const list = [...rows.values()].map((r) => ({ ...r, name: r.key === "__none" ? "Sem UTM (orgânico, direto ou link sem parâmetros)" : (r.name || r.key) }));
    list.sort((x, y) => (y.revenue - x.revenue) || (y.spend - x.spend) || (y.orders - x.orders));
    const totals = list.reduce((t, r) => { for (const f of ["vsl", "checkout", "orders", "paid", "revenue", "pending", "spend", "impressions", "clicks"]) t[f] += r[f]; return t; }, { vsl: 0, checkout: 0, orders: 0, paid: 0, revenue: 0, pending: 0, spend: 0, impressions: 0, clicks: 0 });
    const sources = {};
    for (const o of orders) { const src = (o.utm && (o.utm.utm_source || (o.utm.fbclid ? "facebook" : ""))) || "direto"; sources[src] = sources[src] || { orders: 0, paid: 0, revenue: 0 }; sources[src].orders++; if (o.status === "paid") { sources[src].paid++; sources[src].revenue += o.total; } }
    return send(res, 200, { level, since, until, rows: list, totals, spend: spendInfo, sources });
  }

  // ---------- Jornada de Midas ----------
  if (a === "journey") {
    const r = await one(`SELECT COALESCE(SUM(total),0)::bigint AS v, COUNT(*)::int AS n, MIN(paid_at) AS first FROM orders WHERE status='paid'`);
    const best = await one(`SELECT COALESCE(MAX(d.v),0)::bigint AS v FROM (SELECT SUM(total) AS v FROM orders WHERE status='paid' GROUP BY (paid_at AT TIME ZONE 'Africa/Luanda')::date) d`);
    const today = await one(`SELECT COALESCE(SUM(total),0)::bigint AS v FROM orders WHERE status='paid' AND (paid_at AT TIME ZONE 'Africa/Luanda')::date = (now() AT TIME ZONE 'Africa/Luanda')::date`);
    return send(res, 200, { total: Number(r.v), sales: r.n, first_sale: r.first, best_day: Number(best.v), today: Number(today.v), seen: Array.isArray(S0.milestones_seen) ? S0.milestones_seen : [] });
  }
  if (a === "journey_seen" && M === "POST") {
    const b = await readJson(req);
    const seen = new Set(Array.isArray(S0.milestones_seen) ? S0.milestones_seen : []);
    for (const m of (Array.isArray(b.ids) ? b.ids : [])) seen.add(clean(m, 20));
    await setSettings({ milestones_seen: [...seen] });
    return send(res, 200, { ok: true });
  }

  // ---------- Afiliados ----------
  if (a === "affiliates") {
    const rows = await q(`SELECT a.*,
        COALESCE((SELECT COUNT(*) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid'),0)::int AS sales,
        COALESCE((SELECT SUM(total) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid'),0)::bigint AS revenue,
        COALESCE((SELECT SUM(commission) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid' AND o.commission_paid_at IS NULL),0)::bigint AS due,
        COALESCE((SELECT SUM(commission) FROM orders o WHERE o.affiliate_id=a.id AND o.status='paid' AND o.commission_paid_at IS NOT NULL),0)::bigint AS paid_out
      FROM affiliates a ORDER BY CASE a.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, a.created_at DESC`);
    return send(res, 200, { affiliates: rows.map((r) => ({ ...r, revenue: Number(r.revenue), due: Number(r.due), paid_out: Number(r.paid_out) })), default_pct: Number(S0.affiliate_pct) || 30, site: siteUrl(req) });
  }
  if (a === "affiliate_save" && M === "POST") {
    const b = await readJson(req);
    const pct = Math.max(0, Math.min(90, Math.round(Number(b.commission_pct) || 0)));
    const status = ["pending", "active", "blocked"].includes(b.status) ? b.status : "pending";
    const [row] = await q(`UPDATE affiliates SET name=$1, phone=$2, email=$3, commission_pct=$4, status=$5 WHERE id=$6 RETURNING *`,
      [clean(b.name, 120), clean(b.phone, 20).replace(/\D/g, ""), clean(b.email, 160), pct, status, b.id]);
    if (!row) return fail(res, 404, "Afiliado não encontrado.");
    return send(res, 200, row);
  }
  if (a === "affiliate_payout" && M === "POST") {
    const b = await readJson(req);
    const r = await q(`UPDATE orders SET commission_paid_at = now() WHERE affiliate_id=$1 AND status='paid' AND commission_paid_at IS NULL RETURNING commission`, [b.id]);
    return send(res, 200, { ok: true, total: r.reduce((t, x) => t + x.commission, 0) });
  }
  if (a === "affiliate_delete" && M === "POST") {
    const b = await readJson(req);
    await q(`DELETE FROM affiliates WHERE id=$1`, [b.id]);
    return send(res, 200, { ok: true });
  }

  // ---------- Vendas ----------
  if (a === "orders") {
    await expireOld();
    const where = [], params = [];
    if (STATUSES.includes(qs.status)) { params.push(qs.status); where.push(`o.status = $${params.length}`); }
    if (qs.q) { params.push("%" + clean(qs.q, 80) + "%"); where.push(`(o.id ILIKE $${params.length} OR o.customer_name ILIKE $${params.length} OR o.customer_phone ILIKE $${params.length} OR o.customer_email ILIKE $${params.length})`); }
    const page = Math.max(0, Number(qs.page) || 0);
    const rows = await q(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id
      ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY o.created_at DESC LIMIT 50 OFFSET ${page * 50}`, params);
    const counts = await q(`SELECT status, COUNT(*)::int AS n FROM orders GROUP BY status`);
    return send(res, 200, { orders: rows, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
  }
  if (a === "order") {
    const o = await one(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id WHERE o.id = $1`, [qs.id]);
    if (!o) return fail(res, 404, "Pedido não encontrado.");
    return send(res, 200, o);
  }
  if (a === "proof") {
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
    if (!["paid", "cancelled", "pending", "review"].includes(to)) return fail(res, 400, "Estado inválido.");
    const cur = await one(`SELECT status FROM orders WHERE id = $1`, [b.id]);
    if (!cur) return fail(res, 404, "Pedido não encontrado.");
    const extra = to === "paid" ? ", paid_at = now(), cancelled_at = NULL" : to === "cancelled" ? ", cancelled_at = now()" : ", paid_at = NULL, cancelled_at = NULL, expires_at = GREATEST(expires_at, now() + interval '24 hours')";
    const [o] = await q(`UPDATE orders SET status = $1 ${extra} WHERE id = $2 RETURNING *`, [to, b.id]);
    if (to === "paid" && cur.status !== "paid") {
      await Promise.all([
        deliverAccess(req, o), fire("order.paid", o),
        capi({ event: "Purchase", eventId: "pur_" + o.id, order: o, tracking: o.tracking || {}, customData: orderCustom(o, S0), url: (o.tracking || {}).url, settings: S0 }),
      ]);
    }
    if (to === "cancelled" && cur.status !== "cancelled") await fire("order.cancelled", o);
    return send(res, 200, { ok: true, status: o.status });
  }
  if (a === "order_note" && M === "POST") {
    const b = await readJson(req);
    await q(`UPDATE orders SET notes = $1 WHERE id = $2`, [clean(b.notes, 1000), b.id]);
    return send(res, 200, { ok: true });
  }

  // ---------- Recuperação ----------
  if (a === "recovery") {
    await expireOld();
    const rows = await q(`SELECT ${ORDER_COLS} FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id
      WHERE o.status IN ('pending','expired') AND o.created_at >= now() - interval '30 days' ORDER BY o.created_at DESC LIMIT 200`);
    const rec = await one(`SELECT COUNT(*)::int AS n, COALESCE(SUM(total),0)::bigint AS v FROM orders WHERE recovered_at IS NOT NULL AND status='paid'`);
    const s = await getSettings();
    return send(res, 200, { orders: rows, recovered: { n: rec.n, v: Number(rec.v) }, template: s.recovery_message, entity: s.entity, reference: s.reference, site: siteUrl(req) });
  }
  if (a === "recovery_touch" && M === "POST") {
    const b = await readJson(req);
    // Ao contactar, reabre o pedido por mais 24 h para o cliente poder pagar
    await q(`UPDATE orders SET recovery_count = recovery_count + 1, recovered_at = now(),
              status = CASE WHEN status='expired' THEN 'pending' ELSE status END,
              expires_at = GREATEST(expires_at, now() + interval '24 hours') WHERE id = $1`, [b.id]);
    return send(res, 200, { ok: true });
  }
  if (a === "recovery_email" && M === "POST") {
    if (!process.env.RESEND_API_KEY) return fail(res, 400, "Configura o RESEND_API_KEY para enviar e-mails.");
    const b = await readJson(req);
    const o = await one(`SELECT o.*, p.name AS product_name, c.slug AS checkout_slug FROM orders o LEFT JOIN products p ON p.id=o.product_id LEFT JOIN checkouts c ON c.id=o.checkout_id WHERE o.id=$1`, [b.id]);
    if (!o || !isEmail(o.customer_email)) return fail(res, 400, "Este pedido não tem e-mail válido.");
    const s = await getSettings();
    const site = siteUrl(req);
    const link = `${site}/c/${o.checkout_slug}?o=${o.id}&t=${o.token}`;
    await q(`UPDATE orders SET recovery_count = recovery_count + 1, recovered_at = now(), status = CASE WHEN status='expired' THEN 'pending' ELSE status END, expires_at = GREATEST(expires_at, now() + interval '24 hours') WHERE id=$1`, [o.id]);
    const r = await sendEmail({ to: o.customer_email, ...recoveryEmail({ site, order: o, productName: o.product_name || "o teu produto", link, entity: s.entity, reference: s.reference }) });
    if (!r.ok) return fail(res, 502, resendHelp(r.error, o.customer_email));
    return send(res, 200, { ok: true });
  }

  // ---------- Produtos ----------
  if (a === "products") {
    const rows = await q(`SELECT p.*, (SELECT COUNT(*)::int FROM orders o WHERE o.product_id=p.id AND o.status='paid') AS sales FROM products p ORDER BY p.id`);
    return send(res, 200, rows);
  }
  if (a === "product_save" && M === "POST") {
    const b = await readJson(req);
    const name = clean(b.name, 120);
    if (!name) return fail(res, 400, "Dá um nome ao produto.");
    const vals = [name, clean(b.description, 600), Math.max(0, Math.round(Number(b.price) || 0)), safeUrl(b.image_url), safeUrl(b.delivery_url), clean(b.delivery_note, 1500), b.active !== false];
    let row;
    if (b.id) {
      [row] = await q(`UPDATE products SET name=$1, description=$2, price=$3, image_url=$4, delivery_url=$5, delivery_note=$6, active=$7 WHERE id=$8 RETURNING *`, [...vals, b.id]);
    } else {
      [row] = await q(`INSERT INTO products (name, description, price, image_url, delivery_url, delivery_note, active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, vals);
      // Cria logo um checkout para o produto novo (exceto produtos só para order bump)
      if (!b.no_checkout) {
      let slug = slugify(name) || "produto";
      if (await one(`SELECT 1 FROM checkouts WHERE slug=$1`, [slug])) slug += "-" + row.id;
      await q(`INSERT INTO checkouts (slug, product_id, config) VALUES ($1,$2,$3::text::jsonb)`, [slug, row.id, JSON.stringify(cleanCheckoutConfig({ guarantee_days: 7, badges: ["No telemóvel", "Acesso imediato"] }))]);
      }
    }
    return send(res, 200, row);
  }
  if (a === "product_delete" && M === "POST") {
    const b = await readJson(req);
    const used = await one(`SELECT COUNT(*)::int AS n FROM orders WHERE product_id=$1`, [b.id]);
    if (used.n > 0) { await q(`UPDATE products SET active=false WHERE id=$1`, [b.id]); return send(res, 200, { ok: true, archived: true }); }
    await q(`DELETE FROM products WHERE id=$1`, [b.id]);
    return send(res, 200, { ok: true });
  }
  if (a === "pixels_save" && M === "POST") {
    const b = await readJson(req);
    await q(`UPDATE products SET pixels=$1::text::jsonb WHERE id=$2`, [JSON.stringify(cleanPixels(b.pixels)), b.id]);
    return send(res, 200, { ok: true });
  }

  // ---------- Checkouts ----------
  if (a === "checkouts") {
    const rows = await q(`SELECT c.*, p.name AS product_name, p.price AS product_price,
        (SELECT COUNT(*)::int FROM orders o WHERE o.checkout_id=c.id) AS orders,
        (SELECT COUNT(*)::int FROM orders o WHERE o.checkout_id=c.id AND o.status='paid') AS paid
      FROM checkouts c JOIN products p ON p.id=c.product_id ORDER BY c.id`);
    return send(res, 200, rows);
  }
  if (a === "checkout_save" && M === "POST") {
    const b = await readJson(req);
    const slug = slugify(b.slug);
    if (!slug) return fail(res, 400, "Escolhe um endereço para o checkout.");
    if (!b.product_id) return fail(res, 400, "Escolhe o produto principal.");
    const clash = await one(`SELECT id FROM checkouts WHERE slug=$1`, [slug]);
    if (clash && clash.id !== Number(b.id)) return fail(res, 409, "Já existe um checkout com esse endereço.");
    const cfg = JSON.stringify(cleanCheckoutConfig(b.config));
    let row;
    if (b.id) [row] = await q(`UPDATE checkouts SET slug=$1, product_id=$2, config=$3::text::jsonb, active=$4 WHERE id=$5 RETURNING *`, [slug, b.product_id, cfg, b.active !== false, b.id]);
    else [row] = await q(`INSERT INTO checkouts (slug, product_id, config, active) VALUES ($1,$2,$3::text::jsonb,$4) RETURNING *`, [slug, b.product_id, cfg, b.active !== false]);
    return send(res, 200, row);
  }
  if (a === "bump_toggle" && M === "POST") {
    const b = await readJson(req);
    const c = await one(`SELECT config FROM checkouts WHERE id=$1`, [b.checkout_id]);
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
    await q(`DELETE FROM checkouts WHERE id=$1`, [b.id]);
    return send(res, 200, { ok: true });
  }

  // ---------- Webhooks ----------
  if (a === "webhooks") return send(res, 200, { hooks: await q(`SELECT * FROM webhooks ORDER BY id`), events: EVENTS });
  if (a === "webhook_save" && M === "POST") {
    const b = await readJson(req);
    const url = safeUrl(b.url);
    if (!/^https?:\/\//.test(url)) return fail(res, 400, "Escreve um URL completo, a começar por https://");
    const events = (Array.isArray(b.events) ? b.events : []).filter((e) => EVENTS.includes(e));
    if (!events.length) return fail(res, 400, "Escolhe pelo menos um evento.");
    let row;
    if (b.id) [row] = await q(`UPDATE webhooks SET url=$1, events=$2::text::jsonb, active=$3 WHERE id=$4 RETURNING *`, [url, JSON.stringify(events), b.active !== false, b.id]);
    else [row] = await q(`INSERT INTO webhooks (url, events, secret, active) VALUES ($1,$2::text::jsonb,$3,$4) RETURNING *`, [url, JSON.stringify(events), "whsec_" + rid(18), b.active !== false]);
    return send(res, 200, row);
  }
  if (a === "webhook_delete" && M === "POST") { const b = await readJson(req); await q(`DELETE FROM webhooks WHERE id=$1`, [b.id]); return send(res, 200, { ok: true }); }
  if (a === "webhook_test" && M === "POST") {
    const b = await readJson(req);
    const h = await one(`SELECT * FROM webhooks WHERE id=$1`, [b.id]);
    if (!h) return fail(res, 404, "Webhook não encontrado.");
    return send(res, 200, { status: await testHook(h) });
  }

  // ---------- Definições ----------
  const publicSettings = (x) => {
    const o = { ...x };
    o.meta_capi_token_set = !!x.meta_capi_token; o.meta_ads_token_set = !!x.meta_ads_token;
    delete o.meta_capi_token; delete o.meta_ads_token; delete o.session_v; delete o.admin_pw_hash; delete o.reset_hash; delete o.reset_exp;
    return o;
  };
  if (a === "settings") return send(res, 200, publicSettings(await getSettings()));
  if (a === "settings_save" && M === "POST") {
    const b = await readJson(req);
    const patch = {};
    if ("business_name" in b) patch.business_name = clean(b.business_name, 80);
    if ("entity" in b) patch.entity = clean(b.entity, 10).replace(/\D/g, "");
    if ("reference" in b) patch.reference = clean(b.reference, 20).replace(/\D/g, "");
    if ("notify_email" in b) { const e = clean(b.notify_email, 160); if (e && !isEmail(e)) return fail(res, 400, "E-mail de notificações inválido."); patch.notify_email = e; }
    if ("support_whatsapp" in b) patch.support_whatsapp = clean(b.support_whatsapp, 20).replace(/\D/g, "");
    if ("reference_hours" in b) patch.reference_hours = Math.max(1, Math.min(168, Number(b.reference_hours) || 24));
    if ("recovery_message" in b) patch.recovery_message = clean(b.recovery_message, 1000);
    if ("meta_pixel_id" in b) patch.meta_pixel_id = clean(b.meta_pixel_id, 30).replace(/\D/g, "");
    if ("meta_test_code" in b) patch.meta_test_code = clean(b.meta_test_code, 40).replace(/[^A-Za-z0-9]/g, "");
    if ("meta_ad_account" in b) patch.meta_ad_account = clean(b.meta_ad_account, 40).replace(/\D/g, "");
    if ("fx_rate" in b) patch.fx_rate = Math.max(0, Number(b.fx_rate) || 0);
    if (typeof b.meta_capi_token === "string" && b.meta_capi_token.trim()) patch.meta_capi_token = b.meta_capi_token.trim() === "-" ? "" : clean(b.meta_capi_token, 600).replace(/\s/g, "");
    if (typeof b.meta_ads_token === "string" && b.meta_ads_token.trim()) patch.meta_ads_token = b.meta_ads_token.trim() === "-" ? "" : clean(b.meta_ads_token, 600).replace(/\s/g, "");
    if ("affiliate_pct" in b) patch.affiliate_pct = Math.max(0, Math.min(90, Math.round(Number(b.affiliate_pct) || 0)));
    await setSettings(patch);
    return send(res, 200, publicSettings(await getSettings()));
  }
  if (a === "test_email" && M === "POST") {
    const s = await getSettings();
    if (!process.env.RESEND_API_KEY) return fail(res, 400, "Falta configurar o RESEND_API_KEY na Vercel.");
    if (!s.notify_email) return fail(res, 400, "Escreve primeiro o e-mail de notificações.");
    const mail = saleEmail({ site: siteUrl(req), order: { id: "MD-TESTE", total: 4900, customer_name: "Cliente de teste", customer_phone: "923000000", items: [{ name: "Produto de teste" }] }, productName: "Produto de teste" });
    const r = await sendEmail({ to: s.notify_email, ...mail, subject: "[Teste] " + mail.subject });
    if (!r.ok) return fail(res, 502, resendHelp(r.error, s.notify_email));
    return send(res, 200, { ok: true });
  }

  // ---------- Upload de imagens (banners, produtos) ----------
  if (a === "upload" && M === "POST") {
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) return fail(res, 415, "Envia uma imagem JPG, PNG, WEBP ou GIF.");
    const data = await readRaw(req);
    const id = "pub_" + rid(12);
    await q(`INSERT INTO files (id, mime, data, size) VALUES ($1,$2,$3,$4)`, [id, mime, data.toString("base64"), data.length]);
    return send(res, 200, { url: `/api/p?a=file&id=${id}` });
  }

  return fail(res, 404, "Ação desconhecida.");
});
