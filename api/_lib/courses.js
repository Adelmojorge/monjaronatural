// Área de membros por produto (usa as tabelas m_* da área Código Drop)
import { q, one } from "./db.js";

export function ytId(input) {
  const s = String(input || "").trim();
  if (!s) return "";
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const h = u.hostname.replace(/^www\.|^m\./, "");
    if (h === "youtu.be") return (u.pathname.slice(1).split("/")[0] || "").slice(0, 11);
    if (h.endsWith("youtube.com") || h.endsWith("youtube-nocookie.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
      const m = u.pathname.match(/\/(embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[2];
    }
  } catch (_) {}
  return "";
}

// Converte um link de vídeo (YouTube, Vimeo, Panda, Bunny, mp4…) em algo que o leitor sabe mostrar
export function videoInfo(url) {
  const s = String(url || "").trim();
  if (!s) return null;
  const yt = ytId(s);
  if (yt) return { kind: "youtube", id: yt };
  try {
    const u = new URL(s);
    const h = u.hostname.replace(/^www\./, "");
    if (h === "vimeo.com") { const id = u.pathname.split("/").filter(Boolean)[0]; if (/^\d+$/.test(id || "")) return { kind: "embed", src: `https://player.vimeo.com/video/${id}` }; }
    if (h === "player.vimeo.com") return { kind: "embed", src: s };
    if (/\.(mp4|webm|m3u8)(\?|$)/i.test(u.pathname)) return { kind: "file", src: s };
    if (u.protocol === "https:") return { kind: "embed", src: s };
  } catch (_) {}
  return null;
}

export async function courseForProduct(productId, { create = false, producerId = 1, title = "" } = {}) {
  let c = await one(`SELECT * FROM m_courses WHERE (config->>'product_id')::int = $1 ORDER BY id LIMIT 1`, [Number(productId)]);
  if (!c && create) {
    [c] = await q(`INSERT INTO m_courses (slug, title, config, producer_id) VALUES ($1,$2,$3::text::jsonb,$4) ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING *`,
      ["p-" + Number(productId), title || "Curso", JSON.stringify({ product_id: Number(productId), tagline: "", hero_url: "" }), producerId]);
  }
  return c;
}

export async function courseTree(course, { withContent = true, doneSet = null } = {}) {
  const mods = await q(`SELECT * FROM m_modules WHERE course_id = $1 ORDER BY position, id`, [course.id]);
  const lessons = mods.length ? await q(`SELECT * FROM m_lessons WHERE module_id = ANY($1::int[]) ORDER BY position, id`, ["{" + mods.map((m) => m.id).join(",") + "}"]) : [];
  const cfg = course.config || {};
  return {
    id: course.id, title: course.title, tagline: cfg.tagline || "", hero_url: cfg.hero_url || "", product_id: cfg.product_id || 0,
    support_whatsapp: cfg.support_whatsapp || "",
    modules: mods.map((m) => ({
      id: m.id, title: m.title, subtitle: m.subtitle, cover_url: m.cover_url, position: m.position,
      lessons: lessons.filter((l) => l.module_id === m.id).map((l) => ({
        id: l.id, title: l.title, position: l.position, duration: l.duration, done: doneSet ? doneSet.has(l.id) : false,
        has_video: !!(l.youtube_id || l.video_url),
        ...(withContent ? { body: l.body, youtube_id: l.youtube_id, video_url: l.video_url, video: l.youtube_id ? { kind: "youtube", id: l.youtube_id } : videoInfo(l.video_url), material_url: l.material_url } : {}),
      })),
    })),
  };
}

// Tem acesso: compra paga com este e-mail ou acesso dado à mão
export async function hasAccess(email, productId) {
  if (!email || !productId) return false;
  const o = await one(
    `SELECT id FROM orders WHERE lower(customer_email) = $1 AND status = 'paid' AND (product_id = $2 OR items @> $3::text::jsonb) LIMIT 1`,
    [email.toLowerCase(), productId, JSON.stringify([{ product_id: productId }])]);
  if (o) return true;
  const g = await one(`SELECT id FROM m_grants WHERE email = $1 AND product_id = $2 LIMIT 1`, [email.toLowerCase(), productId]);
  return !!g;
}
