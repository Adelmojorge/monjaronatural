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
  recovery_message:
    "Olá {nome}! 😊 Vi que começaste o pedido de *{produto}* ({valor}) mas o pagamento ainda não foi concluído. Para finalizar é só pagar por referência (Entidade {entidade} · Referência {referencia}) e enviar o comprovativo aqui: {link}",
};

const SCHEMA_V = 7;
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
    `CREATE TABLE IF NOT EXISTS capi_log (
       id BIGSERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(), event TEXT NOT NULL, order_id TEXT, ok BOOLEAN NOT NULL, detail TEXT NOT NULL DEFAULT '')`,
    `CREATE INDEX IF NOT EXISTS hits_key_idx ON hits(key, at)`,
    `CREATE TABLE IF NOT EXISTS webhooks (
       id SERIAL PRIMARY KEY,
       url TEXT NOT NULL,
       events JSONB NOT NULL DEFAULT '[]'::jsonb,
       secret TEXT NOT NULL,
       active BOOLEAN NOT NULL DEFAULT true,
       last_status TEXT NOT NULL DEFAULT '',
       last_at TIMESTAMPTZ,
       created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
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
    for (const t of ["settings", "files", "products", "checkouts", "orders", "webhooks", "affiliates", "hits", "visits", "capi_log"]) {
      const r = await run(`SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass($1)`, [t]);
      if (r[0] && !r[0].relrowsecurity) await run(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
    }
  }
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await run(`INSERT INTO settings(key, value) VALUES ($1, $2::text::jsonb) ON CONFLICT (key) DO NOTHING`, [k, JSON.stringify(v)]);
  }
  await seed(run);
  // O pixel antigo (PCL) deixou de ser usado: os produtos passam a usar o pixel principal das Definições → Rastreamento
  await run(`UPDATE products SET pixels = pixels - 'facebook' WHERE pixels->>'facebook' = '1066925756024597'`);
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
