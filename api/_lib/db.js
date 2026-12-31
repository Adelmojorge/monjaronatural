// Ligação à base de dados Postgres do Supabase.
// Usa a "Transaction pooler" (porta 6543) do Supabase: ideal para funções serverless.
import postgres from "postgres";

let _q = null;

export function dbUrl() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_DB_URL || process.env.POSTGRES_URL_NON_POOLING || "";
}

async function getQuery() {
  if (_q) return _q;
  if (process.env.MIDAS_TEST_PGLITE) {
    // Apenas para testes locais
    const { PGlite } = await import("@electric-sql/pglite");
    const db = globalThis.__pglite || (globalThis.__pglite = new PGlite());
    _q = async (text, params = []) => (await db.query(text, params)).rows;
    return _q;
  }
  let url = dbUrl();
  try { const u = new URL(url); for (const k of [...u.searchParams.keys()]) u.searchParams.delete(k); url = u.toString(); } catch (_) {}
  if (!url) throw Object.assign(new Error("Base de dados não configurada: falta a variável DATABASE_URL (Supabase) na Vercel."), { status: 500 });
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const make = () => postgres(url, {
    prepare: false,
    ssl: local ? false : "require",
    max: 1,
    idle_timeout: 20,
    max_lifetime: 60 * 5,
    connect_timeout: 10,
    onnotice: () => {},
  });
  if (!globalThis.__midasSql) globalThis.__midasSql = make();
  // Uma ligação pode ficar "pendurada" (p.ex. quando a Neon adormece). Nunca esperamos mais de 12 s:
  // se passar, deitamos fora a ligação e tentamos uma vez com uma nova.
  const attempt = (text, params) => {
    const sql = globalThis.__midasSql;
    let timer;
    const t = new Promise((_, rej) => { timer = setTimeout(() => rej(Object.assign(new Error("db-timeout"), { dbTimeout: true })), 12000); });
    return Promise.race([sql.unsafe(text, params), t]).finally(() => clearTimeout(timer));
  };
  const reset = () => {
    const old = globalThis.__midasSql;
    globalThis.__midasSql = make();
    try { old.end({ timeout: 0 }).catch(() => {}); } catch (_) {}
  };
  _q = async (text, params = []) => {
    try {
      return Array.from(await attempt(text, params));
    } catch (e) {
      if (!e.dbTimeout && !/ECONNRESET|EPIPE|ETIMEDOUT|terminat|closed|CONNECTION_/i.test(String(e.code || e.message))) throw e;
      console.error("DB: a reabrir a ligação depois de", e.code || e.message);
      reset();
      try { return Array.from(await attempt(text, params)); }
      catch (e2) { reset(); throw Object.assign(new Error("A base de dados demorou a responder. Tenta outra vez."), { status: 503 }); }
    }
  };
  return _q;
}

let ready = null;

export async function q(text, params = []) {
  const run = await getQuery();
  if (!ready) ready = migrate(run).catch((e) => { ready = null; throw e; });
  await ready;
  return run(text, params);
}

export async function one(text, params = []) {
  const rows = await q(text, params);
  return rows[0] || null;
}

const DEFAULT_SETTINGS = {
  mb_admin_avatar: "", mb_chat_pin: 0, mb_group_name: "", mb_group_desc: "", mb_group_photo: "",
  business_name: "Protocolo Monjaro Natural",
  entity: "10116",
  reference: "923349722",
  notify_email: "",
  support_whatsapp: "",
  reference_hours: 24,
  affiliate_pct: 30,
  milestones_seen: [],
  session_v: 1,
  meta_pixel_id: "",
  meta_capi_token: "",
  meta_test_code: "",
  meta_ads_token: "",
  meta_ad_account: "",
  meta_currency: "",
  fx_rate: 0,
  admin_pw_hash: "",
  admin_pw_score: 0,
  reset_hash: "",
  reset_exp: 0,
  sso_hash: "",
  sso_exp: 0,
  recovery_message:
    "Olá {nome}! 😊 Vi que começaste o pedido de *{produto}* ({valor}) mas o pagamento ainda não foi concluído. Para finalizar é só pagar por referência (Entidade {entidade} · Referência {referencia}) e enviar o comprovativo aqui: {link}",
  // ---- Plataforma MidasPay (só o dono altera) ----
  platform_fee_pct: 8,
  platform_fee_fixed: 0,
  release_days: 7,
  withdraw_min: 5000,
  withdraw_fee: 0,
  signup_open: true,
  signup_review: false,
  platform_whatsapp: "",
  // WhatsApp oficial da plataforma (Cloud API): envio automático dos acessos
  email_from: "",
  wa_on: false,
  wa_phone_id: "",
  wa_token: "",
  wa_template: "acesso_liberado",
  wa_lang: "pt_PT",
  wa_last: "",
};

// Definições próprias de cada produtor (o dono, id 1, usa a tabela settings como antes)
export const PRODUCER_DEFAULTS = {
  notify_email: "",
  support_whatsapp: "",
  support_email: "",
  affiliate_pct: 30,
  milestones_seen: [],
  meta_pixel_id: "",
  meta_capi_token: "",
  meta_test_code: "",
  meta_ads_token: "",
  meta_ad_account: "",
  meta_currency: "",
  fx_rate: 0,
  tax_pct: 0,
  unit_cost: 0,
  recovery_message: DEFAULT_SETTINGS_RECOVERY(),
};
function DEFAULT_SETTINGS_RECOVERY() {
  return "Olá {nome}! 😊 Vi que começaste o pedido de *{produto}* ({valor}) mas o pagamento ainda não foi concluído. Para finalizar é só pagar por referência (Entidade {entidade} · Referência {referencia}) e enviar o comprovativo aqui: {link}";
}

const SCHEMA_V = 14;
async function migrate(run) {
  try {
    const r = await run(`SELECT value FROM settings WHERE key = 'schema_v'`);
    if (r[0] && Number(r[0].value) === SCHEMA_V) return;
  } catch (_) {}
  const stmts = [
    `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value JSONB NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS files (
       id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS products (
       id SERIAL PRIMARY KEY,
       name TEXT NOT NULL,
       description TEXT NOT NULL DEFAULT '',
       price INTEGER NOT NULL DEFAULT 0,
       image_url TEXT NOT NULL DEFAULT '',
       delivery_url TEXT NOT NULL DEFAULT '',
       delivery_note TEXT NOT NULL DEFAULT '',
       pixels JSONB NOT NULL DEFAULT '{}'::jsonb,
       active BOOLEAN NOT NULL DEFAULT true,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS checkouts (
       id SERIAL PRIMARY KEY,
       slug TEXT NOT NULL UNIQUE,
       product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
       config JSONB NOT NULL DEFAULT '{}'::jsonb,
       active BOOLEAN NOT NULL DEFAULT true,
       visits INTEGER NOT NULL DEFAULT 0,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS orders (
       id TEXT PRIMARY KEY,
       token TEXT NOT NULL,
       checkout_id INTEGER REFERENCES checkouts(id) ON DELETE SET NULL,
       product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
       customer_name TEXT NOT NULL,
       customer_phone TEXT NOT NULL,
       customer_email TEXT NOT NULL DEFAULT '',
       items JSONB NOT NULL DEFAULT '[]'::jsonb,
       total INTEGER NOT NULL,
       status TEXT NOT NULL DEFAULT 'pending',
       proof_file TEXT,
       utm JSONB NOT NULL DEFAULT '{}'::jsonb,
       notes TEXT NOT NULL DEFAULT '',
       recovery_count INTEGER NOT NULL DEFAULT 0,
       recovered_at TIMESTAMPTZ,
       expires_at TIMESTAMPTZ NOT NULL,
       proof_at TIMESTAMPTZ,
       paid_at TIMESTAMPTZ,
       cancelled_at TIMESTAMPTZ,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at DESC)`,
    `CREATE TABLE IF NOT EXISTS affiliates (
       id SERIAL PRIMARY KEY,
       code TEXT NOT NULL UNIQUE,
       token TEXT NOT NULL UNIQUE,
       name TEXT NOT NULL,
       phone TEXT NOT NULL DEFAULT '',
       email TEXT NOT NULL DEFAULT '',
       channel TEXT NOT NULL DEFAULT '',
       commission_pct INTEGER NOT NULL DEFAULT 30,
       status TEXT NOT NULL DEFAULT 'pending',
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS affiliate_id INTEGER REFERENCES affiliates(id) ON DELETE SET NULL`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_paid_at TIMESTAMPTZ`,
    `CREATE INDEX IF NOT EXISTS orders_aff_idx ON orders(affiliate_id)`,
    `CREATE TABLE IF NOT EXISTS hits (key TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking JSONB NOT NULL DEFAULT '{}'::jsonb`,
    `CREATE TABLE IF NOT EXISTS visits (
       id BIGSERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), sid TEXT NOT NULL DEFAULT '', page TEXT NOT NULL,
       source TEXT NOT NULL DEFAULT '', campaign TEXT NOT NULL DEFAULT '', adset TEXT NOT NULL DEFAULT '', ad TEXT NOT NULL DEFAULT '')`,
    `CREATE INDEX IF NOT EXISTS visits_at_idx ON visits(at)`,
    `CREATE UNIQUE INDEX IF NOT EXISTS visits_sid_page_day ON visits(sid, page, ((at AT TIME ZONE 'UTC')::date)) WHERE sid <> ''`,
    `CREATE TABLE IF NOT EXISTS delivery_log (
       id BIGSERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), order_id TEXT NOT NULL, channel TEXT NOT NULL, to_addr TEXT NOT NULL DEFAULT '', ok BOOLEAN NOT NULL, detail TEXT NOT NULL DEFAULT '')`,
    `CREATE INDEX IF NOT EXISTS delivery_log_order_idx ON delivery_log(order_id, at)`,
    `CREATE TABLE IF NOT EXISTS capi_log (
       id BIGSERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), event TEXT NOT NULL, order_id TEXT, ok BOOLEAN NOT NULL, detail TEXT NOT NULL DEFAULT '')`,
    `CREATE INDEX IF NOT EXISTS hits_key_idx ON hits(key, at)`,
    `CREATE TABLE IF NOT EXISTS integrations (
       id SERIAL PRIMARY KEY, producer_id INTEGER NOT NULL DEFAULT 1, kind TEXT NOT NULL, name TEXT NOT NULL DEFAULT '',
       config JSONB NOT NULL DEFAULT '{}'::jsonb, secret TEXT NOT NULL DEFAULT '', products INTEGER[] NOT NULL DEFAULT '{}',
       active BOOLEAN NOT NULL DEFAULT true, last_status TEXT NOT NULL DEFAULT '', last_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE INDEX IF NOT EXISTS integrations_producer_idx ON integrations(producer_id)`,
    `CREATE TABLE IF NOT EXISTS webhooks (
       id SERIAL PRIMARY KEY,
       url TEXT NOT NULL,
       events JSONB NOT NULL DEFAULT '[]'::jsonb,
       secret TEXT NOT NULL,
       active BOOLEAN NOT NULL DEFAULT true,
       last_status TEXT NOT NULL DEFAULT '',
       last_at TIMESTAMPTZ,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    // ---------- MidasPay multi-produtor (v8) ----------
    `CREATE TABLE IF NOT EXISTS producers (
       id SERIAL PRIMARY KEY,
       email TEXT NOT NULL UNIQUE,
       name TEXT NOT NULL,
       business_name TEXT NOT NULL DEFAULT '',
       phone TEXT NOT NULL DEFAULT '',
       pw_hash TEXT NOT NULL DEFAULT '',
       role TEXT NOT NULL DEFAULT 'producer',
       status TEXT NOT NULL DEFAULT 'active',
       fee_pct NUMERIC,
       settings JSONB NOT NULL DEFAULT '{}'::jsonb,
       bank JSONB NOT NULL DEFAULT '{}'::jsonb,
       session_v INTEGER NOT NULL DEFAULT 1,
       reset_hash TEXT NOT NULL DEFAULT '',
       reset_exp BIGINT NOT NULL DEFAULT 0,
       last_login TIMESTAMPTZ,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'curso'`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS delivery TEXT NOT NULL DEFAULT 'link'`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS marketplace BOOLEAN NOT NULL DEFAULT false`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS aff_pct INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS guarantee_days INTEGER NOT NULL DEFAULT 7`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS sales_url TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS headline TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS benefits TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS gallery JSONB NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS testimonials JSONB NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS faq JSONB NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE checkouts ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS fee INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS pay_method TEXT NOT NULL DEFAULT 'manual'`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS pay_entity TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS pay_ref TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS pay_txn TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ`,
    `CREATE INDEX IF NOT EXISTS orders_producer_idx ON orders(producer_id, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS orders_payref_idx ON orders(pay_ref) WHERE pay_ref <> ''`,
    `ALTER TABLE affiliates ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE affiliates ADD COLUMN IF NOT EXISTS bank JSONB NOT NULL DEFAULT '{}'::jsonb`,
    `ALTER TABLE webhooks ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE visits ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE capi_log ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `CREATE TABLE IF NOT EXISTS coupons (
       id SERIAL PRIMARY KEY,
       producer_id INTEGER NOT NULL,
       code TEXT NOT NULL,
       kind TEXT NOT NULL DEFAULT 'pct',
       value INTEGER NOT NULL DEFAULT 0,
       product_id INTEGER,
       max_uses INTEGER NOT NULL DEFAULT 0,
       uses INTEGER NOT NULL DEFAULT 0,
       expires_at TIMESTAMPTZ,
       active BOOLEAN NOT NULL DEFAULT true,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE UNIQUE INDEX IF NOT EXISTS coupons_code_idx ON coupons(producer_id, upper(code))`,
    `CREATE TABLE IF NOT EXISTS withdrawals (
       id SERIAL PRIMARY KEY,
       kind TEXT NOT NULL DEFAULT 'producer',
       producer_id INTEGER NOT NULL,
       affiliate_id INTEGER,
       amount INTEGER NOT NULL,
       fee INTEGER NOT NULL DEFAULT 0,
       bank JSONB NOT NULL DEFAULT '{}'::jsonb,
       status TEXT NOT NULL DEFAULT 'requested',
       note TEXT NOT NULL DEFAULT '',
       paid_at TIMESTAMPTZ,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    // Área de membros (as mesmas tabelas da área Código Drop, agora por produto)
    `CREATE TABLE IF NOT EXISTS m_courses (
       id SERIAL PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
       config JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS m_modules (
       id SERIAL PRIMARY KEY, course_id INTEGER NOT NULL REFERENCES m_courses(id) ON DELETE CASCADE,
       position INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, subtitle TEXT NOT NULL DEFAULT '',
       cover_url TEXT NOT NULL DEFAULT '', banner_url TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS m_lessons (
       id SERIAL PRIMARY KEY, module_id INTEGER NOT NULL REFERENCES m_modules(id) ON DELETE CASCADE,
       position INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
       youtube_id TEXT NOT NULL DEFAULT '', duration TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS m_members (
       id SERIAL PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pw_hash TEXT NOT NULL,
       proof TEXT NOT NULL DEFAULT '', blocked BOOLEAN NOT NULL DEFAULT false,
       last_login TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS m_grants (
       id SERIAL PRIMARY KEY, email TEXT NOT NULL, product_id INTEGER NOT NULL, code TEXT NOT NULL,
       note TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE TABLE IF NOT EXISTS m_progress (
       member_id INTEGER NOT NULL REFERENCES m_members(id) ON DELETE CASCADE,
       lesson_id INTEGER NOT NULL REFERENCES m_lessons(id) ON DELETE CASCADE,
       done_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (member_id, lesson_id))`,
    `CREATE TABLE IF NOT EXISTS m_messages (
       id BIGSERIAL PRIMARY KEY, course_id INTEGER NOT NULL, member_id INTEGER, is_admin BOOLEAN NOT NULL DEFAULT false,
       name TEXT NOT NULL, body TEXT NOT NULL, deleted BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE INDEX IF NOT EXISTS m_messages_idx ON m_messages(course_id, id)`,
    `CREATE INDEX IF NOT EXISTS m_grants_email_idx ON m_grants(email)`,
    `ALTER TABLE m_courses ADD COLUMN IF NOT EXISTS producer_id INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE m_lessons ADD COLUMN IF NOT EXISTS video_url TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE m_lessons ADD COLUMN IF NOT EXISTS material_url TEXT NOT NULL DEFAULT ''`,
    // v9: foto de perfil
    `ALTER TABLE producers ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT ''`,
    // v13: quizzes (funis de perguntas)
    `CREATE TABLE IF NOT EXISTS quizzes (
       id SERIAL PRIMARY KEY, producer_id INTEGER NOT NULL, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
       config JSONB NOT NULL DEFAULT '{}'::jsonb, published BOOLEAN NOT NULL DEFAULT false,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
    `CREATE INDEX IF NOT EXISTS quizzes_producer_idx ON quizzes(producer_id)`,
    `CREATE TABLE IF NOT EXISTS quiz_sessions (
       id BIGSERIAL PRIMARY KEY, quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE, sid TEXT NOT NULL,
       answers JSONB NOT NULL DEFAULT '{}'::jsonb, seen JSONB NOT NULL DEFAULT '{}'::jsonb,
       started BOOLEAN NOT NULL DEFAULT false, finished BOOLEAN NOT NULL DEFAULT false, clicked BOOLEAN NOT NULL DEFAULT false,
       lead_name TEXT NOT NULL DEFAULT '', lead_phone TEXT NOT NULL DEFAULT '', lead_email TEXT NOT NULL DEFAULT '', lead_at TIMESTAMPTZ,
       utm JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (quiz_id, sid))`,
  ];
  // Liberta pedidos antigos que ficaram presos à espera de bloqueios (nunca as ligações normais e rápidas)
  if (!process.env.MIDAS_TEST_PGLITE) {
    try {
      await run(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
        WHERE datname = current_database() AND pid <> pg_backend_pid() AND usename = current_user
          AND state <> 'idle' AND now() - query_start > interval '60 seconds'`);
    } catch (_) {}
  }
  // Só corre o que falta: ALTER/CREATE INDEX em tabelas que já existem pedem bloqueios e podem travar o site
  const cols = new Set((await run(`SELECT table_name || '.' || column_name AS c FROM information_schema.columns WHERE table_schema = current_schema()`)).map((r) => r.c));
  const idx = new Set((await run(`SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`)).map((r) => r.indexname));
  const tabs = new Set((await run(`SELECT tablename FROM pg_tables WHERE schemaname = current_schema()`)).map((r) => r.tablename));
  for (const s of stmts) {
    let m;
    if ((m = s.match(/^ALTER TABLE (\w+) ADD COLUMN IF NOT EXISTS (\w+)/)) && cols.has(m[1] + "." + m[2])) continue;
    if ((m = s.match(/^CREATE INDEX IF NOT EXISTS (\w+)/)) && idx.has(m[1])) continue;
    if ((m = s.match(/^CREATE TABLE IF NOT EXISTS (\w+)/)) && tabs.has(m[1])) continue;
    await run(s);
  }
  // Supabase: liga o RLS para a API pública (anon key) não conseguir ler estas tabelas.
  // A Midas liga-se como dona das tabelas, por isso continua a ter acesso total.
  if (!process.env.MIDAS_TEST_PGLITE) {
    for (const t of ["settings", "files", "products", "checkouts", "orders", "webhooks", "integrations", "affiliates", "hits", "visits", "capi_log", "producers", "coupons", "withdrawals",
      "m_courses", "m_modules", "m_lessons", "m_members", "m_grants", "m_progress", "m_messages", "quizzes", "quiz_sessions"]) {
      const r = await run(`SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass($1)`, [t]);
      if (r[0] && !r[0].relrowsecurity) await run(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
    }
  }
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await run(`INSERT INTO settings(key, value) VALUES ($1, $2::text::jsonb) ON CONFLICT (key) DO NOTHING`, [k, JSON.stringify(v)]);
  }
  await seed(run);
  // A conta-dona (id 1) é quem já usava o painel: os dados existentes ficam todos com ela
  const own = await run(`SELECT id FROM producers WHERE id = 1`);
  if (!own.length) {
    const st = Object.fromEntries((await run(`SELECT key, value FROM settings WHERE key IN ('notify_email','business_name')`)).map((r) => [r.key, r.value]));
    const email = String(st.notify_email || process.env.NOTIFY_EMAIL || process.env.ADMIN_EMAIL || "dono@midaspay.local").toLowerCase();
    await run(`INSERT INTO producers (id, email, name, business_name, role, status, fee_pct) VALUES (1, $1, $2, $3, 'owner', 'active', 0) ON CONFLICT DO NOTHING`,
      [email, "Adelmo Jorge", String(st.business_name || "MidasPay")]);
    await run(`SELECT setval(pg_get_serial_sequence('producers','id'), GREATEST((SELECT MAX(id) FROM producers), 1))`);
  }
  // O pixel antigo (PCL) deixou de ser usado: os produtos passam a usar o pixel principal das Definições → Rastreamento
  await run(`UPDATE products SET pixels = pixels - 'facebook' WHERE pixels->>'facebook' = '1066925756024597'`);
  // As páginas de vendas que já existiam no site ficam ligadas aos produtos do funil Monjaro
  for (const [slug, url] of [["protocolo", "/"], ["consulta", "/upsell"], ["acompanhamento", "/downsell"]]) {
    await run(`UPDATE products SET sales_url = $2 WHERE sales_url = '' AND id = (SELECT product_id FROM checkouts WHERE slug = $1)`, [slug, url]);
  }
  // v13: a plataforma passou para usemidaspay.online; o domínio Monjaro fica só com o funil dele
  const FUNNEL = "https://monjaronatural.vercel.app";
  await run(`UPDATE products SET sales_url = $1 || sales_url WHERE producer_id = 1 AND sales_url IN ('/', '/upsell', '/downsell')`, [FUNNEL]);
  await run(`UPDATE checkouts SET config = config || $1::text::jsonb WHERE producer_id = 1 AND slug IN ('protocolo','consulta','acompanhamento') AND COALESCE(config->>'domain','') = ''`,
    [JSON.stringify({ domain: "monjaronatural.vercel.app" })]);
  await run(`INSERT INTO settings(key, value) VALUES ('schema_v', $1::text::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [String(SCHEMA_V)]);
}

// Dados iniciais: os 3 produtos do funil e os respetivos checkouts (só na primeira vez)
async function seed(run) {
  const seeded = await run(`SELECT value FROM settings WHERE key = 'seeded'`);
  if (seeded.length) return;
  const n = await run(`SELECT COUNT(*)::int AS n FROM products`);
  if (n[0].n === 0) {
    const P = [
      { slug: "protocolo", name: "Protocolo Monjaro Natural", price: 6500,
        description: "A receita completa do chá e o passo a passo do protocolo da Dra. Sara.",
        image: "/midas/banners/protocolo-thumb.jpg",
        cfg: { title: "Protocolo Monjaro Natural", subtitle: "A receita do chá e o passo a passo da Dra. Sara, no teu telemóvel.", banner_url: "/midas/banners/protocolo.jpg", badges: ["No telemóvel", "Acesso imediato"], guarantee_days: 21, redirect_url: "/upsell", ask_email: true, bumps: [] } },
      { slug: "consulta", name: "Consulta presencial com a Dra. Sara", price: 15000,
        description: "Consulta individual num dos escritórios da Dra. Sara. A secretária liga-te para marcar.",
        image: "/midas/banners/consulta-thumb.jpg",
        cfg: { title: "Consulta presencial com a Dra. Sara", subtitle: "Preço especial de 15.000 Kz (valor normal 80.000 Kz). A secretária liga-te para marcar.", banner_url: "/midas/banners/consulta.jpg", badges: ["Presencial", "Marcação por telefone"], guarantee_days: 0, redirect_url: "/obrigado", ask_email: true, bumps: [] } },
      { slug: "acompanhamento", name: "Acompanhamento de 21 dias pelo WhatsApp", price: 4900,
        description: "21 dias de acompanhamento com a Dra. Sara pelo WhatsApp, com videochamadas.",
        image: "/midas/banners/acompanhamento-thumb.jpg",
        cfg: { title: "Acompanhamento de 21 dias pelo WhatsApp", subtitle: "A Dra. Sara ao teu lado durante 21 dias, com videochamadas.", banner_url: "/midas/banners/acompanhamento.jpg", badges: ["WhatsApp", "Videochamadas"], guarantee_days: 0, redirect_url: "/obrigado", ask_email: true, bumps: [] } },
    ];
    for (const p of P) {
      const r = await run(`INSERT INTO products (name, description, price, image_url) VALUES ($1,$2,$3,$4) RETURNING id`, [p.name, p.description, p.price, p.image]);
      await run(`INSERT INTO checkouts (slug, product_id, config) VALUES ($1,$2,$3::text::jsonb) ON CONFLICT (slug) DO NOTHING`, [p.slug, r[0].id, JSON.stringify(p.cfg)]);
    }
  }
  await run(`INSERT INTO settings(key, value) VALUES ('seeded', 'true'::jsonb) ON CONFLICT (key) DO NOTHING`);
}

export async function getSettings() {
  const rows = await q(`SELECT key, value FROM settings`);
  const s = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = r.value;
  if (!s.notify_email && process.env.NOTIFY_EMAIL) s.notify_email = process.env.NOTIFY_EMAIL;
  return s;
}

// Definições efetivas de um produtor (pixel, notificações…). O dono continua a usar a tabela settings.
export async function producerSettings(pid) {
  const g = await getSettings();
  pid = Number(pid) || 1;
  const p = await one(`SELECT * FROM producers WHERE id = $1`, [pid]);
  if (pid === 1) return { ...PRODUCER_DEFAULTS, ...g, _pid: 1, _producer: p, business_name: g.business_name || (p && p.business_name) || "" };
  if (!p) throw Object.assign(new Error("Conta não encontrada."), { status: 404 });
  const own = p.settings || {};
  return {
    ...PRODUCER_DEFAULTS, ...own, _pid: pid, _producer: p,
    business_name: p.business_name || p.name,
    notify_email: own.notify_email || p.email,
    // pagamento: é sempre a MidasPay que recebe (entidade/referência da plataforma)
    entity: g.entity, reference: g.reference, reference_hours: g.reference_hours,
  };
}

export async function setProducerSettings(pid, patch) {
  pid = Number(pid) || 1;
  const allowed = Object.keys(PRODUCER_DEFAULTS);
  const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k) || k === "business_name"));
  if ("business_name" in clean) {
    await q(`UPDATE producers SET business_name = $1 WHERE id = $2`, [clean.business_name, pid]);
    if (pid !== 1) delete clean.business_name;
  }
  if (pid === 1) return setSettings(clean);
  await q(`UPDATE producers SET settings = settings || $1::text::jsonb WHERE id = $2`, [JSON.stringify(clean), pid]);
}

// Taxa da MidasPay para um produtor (percentagem + valor fixo)
export function feeFor(total, producer, g) {
  if (!(total > 0)) return 0;
  const pct = producer && producer.fee_pct !== null && producer.fee_pct !== undefined ? Number(producer.fee_pct) : Number(g.platform_fee_pct) || 0;
  const fixed = producer && Number(producer.fee_pct) === 0 && producer.role === "owner" ? 0 : Number(g.platform_fee_fixed) || 0;
  return Math.min(total, Math.round((total * pct) / 100) + fixed);
}

export async function setSettings(patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (!(k in DEFAULT_SETTINGS)) continue;
    await q(`INSERT INTO settings(key, value) VALUES ($1, $2::text::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [k, JSON.stringify(v)]);
  }
}

// Marca como expirados os pedidos pendentes fora do prazo
export async function expireOld() {
  await q(`UPDATE orders SET status = 'expired' WHERE status = 'pending' AND expires_at < now()`);
}

// Limite simples de pedidos: devolve true se a chave já passou o máximo na janela
export async function limited(key, max, windowSec) {
  const r = await q(`SELECT COUNT(*)::int AS n FROM hits WHERE key = $1 AND at > now() - ($2 || ' seconds')::interval`, [key, String(windowSec)]);
  return r[0].n >= max;
}
export async function hit(key) {
  await q(`INSERT INTO hits (key) VALUES ($1)`, [key]);
  if (Math.random() < 0.05) await q(`DELETE FROM hits WHERE at < now() - interval '2 days'`);
}
export async function clearHits(key) {
  await q(`DELETE FROM hits WHERE key = $1`, [key]);
}
