// Ligação à base de dados (Postgres via Neon / Vercel Postgres).
import { neon } from "@neondatabase/serverless";

let _q = null;

async function getQuery() {
  if (_q) return _q;
  if (process.env.MIDAS_TEST_PGLITE) {
    // Apenas para testes locais
    const { PGlite } = await import("@electric-sql/pglite");
    const db = globalThis.__pglite || (globalThis.__pglite = new PGlite());
    _q = async (text, params = []) => (await db.query(text, params)).rows;
    return _q;
  }
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!url) throw Object.assign(new Error("Base de dados não configurada (DATABASE_URL em falta)."), { status: 500 });
  const sql = neon(url);
  _q = (text, params = []) => sql(text, params);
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
  recovery_message:
    "Olá {nome}! 😊 Vi que começaste o pedido de *{produto}* ({valor}) mas o pagamento ainda não foi concluído. Para finalizar é só pagar por referência (Entidade {entidade} · Referência {referencia}) e enviar o comprovativo aqui: {link}",
};

async function migrate(run) {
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
  for (const s of stmts) await run(s);
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    await run(`INSERT INTO settings(key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING`, [k, JSON.stringify(v)]);
  }
  await seed(run);
}

// Dados iniciais: os 3 produtos do funil e os respetivos checkouts (só na primeira vez)
async function seed(run) {
  const seeded = await run(`SELECT value FROM settings WHERE key = 'seeded'`);
  if (seeded.length) return;
  const n = await run(`SELECT COUNT(*)::int AS n FROM products`);
  if (n[0].n === 0) {
    const P = [
      { slug: "protocolo", name: "Protocolo Monjaro Natural", price: 0,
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
      await run(`INSERT INTO checkouts (slug, product_id, config) VALUES ($1,$2,$3::jsonb) ON CONFLICT (slug) DO NOTHING`, [p.slug, r[0].id, JSON.stringify(p.cfg)]);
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
    await q(`INSERT INTO settings(key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [k, JSON.stringify(v)]);
  }
}

// Marca como expirados os pedidos pendentes fora do prazo
export async function expireOld() {
  await q(`UPDATE orders SET status = 'expired' WHERE status = 'pending' AND expires_at < now()`);
}
