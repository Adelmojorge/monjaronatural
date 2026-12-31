// Comunidade Código Drop: chat de grupo ao estilo WhatsApp.
// Respostas a mensagens, reações, fotos, mensagens de voz, editar, apagar, fixar, quem está a escrever,
// quem está online, quem leu e informação do grupo. Os ficheiros só abrem para quem tem acesso à comunidade.
import { q, one, getSettings, setSettings, limited, hit } from "./db.js";
import { send, fail, readJson, readRaw, rid } from "./util.js";

let schemaOk = false;
async function schema() {
  if (schemaOk) return;
  const have = await q(`SELECT column_name FROM information_schema.columns WHERE table_name = 'm_messages' AND column_name IN ('reply_to','kind','file_id','duration','edited','updated_at','reactions')`);
  if (have.length < 7) {
    for (const s of [
      `ALTER TABLE m_messages ADD COLUMN IF NOT EXISTS reply_to BIGINT`,
      `ALTER TABLE m_messages ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'text'`,
      `ALTER TABLE m_messages ADD COLUMN IF NOT EXISTS file_id TEXT NOT NULL DEFAULT ''`,
      `ALTER TABLE m_messages ADD COLUMN IF NOT EXISTS duration INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE m_messages ADD COLUMN IF NOT EXISTS edited BOOLEAN NOT NULL DEFAULT false`,
      `ALTER TABLE m_messages ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`,
      `ALTER TABLE m_messages ADD COLUMN IF NOT EXISTS reactions JSONB NOT NULL DEFAULT '{}'::jsonb`,
      `CREATE INDEX IF NOT EXISTS m_messages_upd_idx ON m_messages(course_id, updated_at)`,
    ]) await q(s);
  }
  await q(`CREATE TABLE IF NOT EXISTS m_presence (who TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', last_seen TIMESTAMPTZ NOT NULL DEFAULT now(), typing_until TIMESTAMPTZ)`);
  await q(`CREATE TABLE IF NOT EXISTS m_reads (who TEXT PRIMARY KEY, last_id BIGINT NOT NULL DEFAULT 0, at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  for (const t of ["m_presence", "m_reads"]) {
    const r = await q(`SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass($1)`, [t]);
    if (r[0] && !r[0].relrowsecurity) await q(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
  }
  schemaOk = true;
}

const EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🙏", "🔥", "👏"];
const cleanText = (s, n) => String(s || "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
const MEDIA = { "image/jpeg": "image", "image/png": "image", "image/webp": "image", "audio/webm": "audio", "audio/ogg": "audio", "audio/mp4": "audio", "audio/mpeg": "audio", "audio/aac": "audio" };

const COLS = `x.id, x.member_id, x.is_admin, x.name, x.body, x.deleted, x.created_at, x.reply_to, x.kind, x.file_id, x.duration, x.edited, x.reactions, mm.avatar_url, mm.role AS m_role, mm.email AS m_email,
  r.name AS r_name, r.body AS r_body, r.kind AS r_kind, r.deleted AS r_deleted, r.is_admin AS r_admin`;
const FROM = `FROM m_messages x LEFT JOIN m_members mm ON mm.id = x.member_id AND NOT x.is_admin LEFT JOIN m_messages r ON r.id = x.reply_to`;

function shape(r, me, adminAv, reads, mentors) {
  const mine = me === (r.is_admin ? "admin" : "m" + r.member_id);
  const re = {};
  for (const [e, who] of Object.entries(r.reactions || {})) { const names = Object.values(who || {}); if (names.length) re[e] = { n: names.length, me: !!(who || {})[me], names: names.slice(0, 12) }; }
  return {
    id: Number(r.id), mine, member_id: r.member_id, admin: r.is_admin, name: r.name, avatar: r.is_admin ? adminAv : r.avatar_url || "",
    kind: r.kind || "text", body: r.deleted ? "" : r.body, file: r.deleted || !r.file_id ? "" : `/api/m?a=chat_file&id=${r.file_id}`, duration: r.duration || 0,
    deleted: r.deleted, edited: r.edited, at: r.created_at, reactions: re,
    role: r.is_admin ? "dono" : r.m_role || ((mentors || []).includes(String(r.m_email || "").toLowerCase()) ? "admin" : ""),
    reply: r.reply_to ? { id: Number(r.reply_to), name: r.r_name || "", body: r.r_deleted ? "🚫 Mensagem apagada" : r.r_kind === "image" ? "📷 Foto" + (r.r_body ? ": " + r.r_body : "") : r.r_kind === "audio" ? "🎤 Mensagem de voz" : (r.r_body || "").slice(0, 160), admin: !!r.r_admin } : null,
    ...(mine && reads ? { read_by: reads.filter((x) => x.who !== me && Number(x.last_id) >= Number(r.id)).length } : {}),
  };
}

// Pessoas com acesso à comunidade (para «info do grupo» e menções)
async function participants(cfg) {
  const pid = Number(cfg.community_product_id) || 0;
  return q(`SELECT m.id, m.name, m.avatar_url, m.role, m.email, m.chat_banned, p.last_seen FROM m_members m LEFT JOIN m_presence p ON p.who = 'm' || m.id
    WHERE NOT m.blocked AND (m.role <> '' OR EXISTS (SELECT 1 FROM orders o WHERE lower(o.customer_email) = m.email AND o.status = 'paid' AND (o.product_id = $1 OR o.items @> $2::text::jsonb))
      OR EXISTS (SELECT 1 FROM m_grants g WHERE g.email = m.email AND g.product_id = $1))
    ORDER BY (m.role <> '') DESC, p.last_seen DESC NULLS LAST, m.name LIMIT 500`, [pid, JSON.stringify([{ product_id: pid }])]);
}

const DEF_DESC = "Tira dúvidas, partilha resultados e aprende com quem já está a fechar clientes. Aulas ao vivo aos sábados a partir das 22:30.";
const groupOf = (g, cfg) => ({ name: g.mb_group_name || cfg.community_name || "Comunidade Código Drop", desc: g.mb_group_desc || cfg.community_desc || DEF_DESC, photo: g.mb_group_photo || "/membros/img/grupo.svg" });
const RANK = { dono: 4, admin: 3, suporte: 2, grupo: 1, "": 0 };
const ROLE_NAME = { admin: "administrador", suporte: "suporte", grupo: "admin do grupo" };

export async function handleChat(a, req, res, { member, owner, role, mentors, course, qs }) {
  await schema();
  const cfg = course.config || {};
  const me = owner ? "admin" : "m" + member.id;
  const myName = owner ? "Adelmo Jorge" : member.name;
  const isMod = owner || !!role;
  const canManage = owner || role === "admin";
  const sys = (body) => q(`INSERT INTO m_messages (course_id, member_id, is_admin, name, body, kind) VALUES ($1,$2,$3,$4,$5,'sys')`, [course.id, owner ? null : member.id, owner, myName, body]);
  const roleOfRow = (m) => m.role || (mentors.includes(String(m.email || "").toLowerCase()) ? "admin" : "");
  const g = await getSettings();
  const adminAv = g.mb_admin_avatar || "";

  // Ficheiros da conversa (fotos e voz), com suporte a Range para o áudio avançar e recuar
  if (a === "chat_file") {
    const id = String(qs.id || "");
    if (!/^cm_[\w-]+$/.test(id)) return fail(res, 404, "Ficheiro não encontrado.");
    const f = await one(`SELECT mime, data FROM files WHERE id = $1`, [id]);
    if (!f) return fail(res, 404, "Ficheiro não encontrado.");
    const buf = Buffer.from(f.data, "base64");
    res.setHeader("Content-Type", f.mime); res.setHeader("Accept-Ranges", "bytes"); res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    const m = String(req.headers.range || "").match(/bytes=(\d*)-(\d*)/);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0, end = m[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1;
      res.statusCode = 206; res.setHeader("Content-Range", `bytes ${start}-${end}/${buf.length}`); res.setHeader("Content-Length", end - start + 1);
      return res.end(buf.subarray(start, end + 1));
    }
    res.statusCode = 200; res.setHeader("Content-Length", buf.length);
    return res.end(buf);
  }

  if (a === "chat" && req.method === "GET") {
    const after = Number(qs.after) || 0, before = Number(qs.before) || 0, read = Number(qs.read) || 0;
    const since = qs.since ? new Date(String(qs.since)) : null;
    await q(`INSERT INTO m_presence (who, name, last_seen) VALUES ($1,$2,now()) ON CONFLICT (who) DO UPDATE SET name = EXCLUDED.name, last_seen = now()`, [me, myName]);
    if (read) await q(`INSERT INTO m_reads (who, last_id, at) VALUES ($1,$2,now()) ON CONFLICT (who) DO UPDATE SET last_id = GREATEST(m_reads.last_id, EXCLUDED.last_id), at = now()`, [me, read]);
    const rows = before
      ? (await q(`SELECT ${COLS} ${FROM} WHERE x.course_id = $1 AND x.id < $2 ORDER BY x.id DESC LIMIT 60`, [course.id, before])).reverse()
      : after
        ? await q(`SELECT ${COLS} ${FROM} WHERE x.course_id = $1 AND x.id > $2 ORDER BY x.id LIMIT 200`, [course.id, after])
        : (await q(`SELECT ${COLS} ${FROM} WHERE x.course_id = $1 ORDER BY x.id DESC LIMIT 80`, [course.id])).reverse();
    const changed = since && !isNaN(since) && after
      ? await q(`SELECT ${COLS} ${FROM} WHERE x.course_id = $1 AND x.id <= $2 AND x.updated_at > $3 ORDER BY x.id LIMIT 200`, [course.id, after, since]) : [];
    // Quem leu as minhas mensagens recentes
    const reads = await q(`SELECT who, last_id FROM m_reads`);
    const mineRecent = after ? await q(`SELECT ${COLS} ${FROM} WHERE x.course_id = $1 AND x.id <= $2 AND x.id > $2 - 400 AND NOT x.deleted AND ${me === "admin" ? "x.is_admin" : "x.member_id = $3 AND NOT x.is_admin"} ORDER BY x.id DESC LIMIT 30`,
      me === "admin" ? [course.id, after] : [course.id, after, member.id]) : [];
    const pres = await q(`SELECT who, name, last_seen > now() - interval '70 seconds' AS online, typing_until > now() AS typing FROM m_presence WHERE last_seen > now() - interval '70 seconds'`);
    const pin = Number(g.mb_chat_pin) || 0;
    const pinned = pin ? await one(`SELECT ${COLS} ${FROM} WHERE x.id = $1 AND NOT x.deleted`, [pin]) : null;
    const total = await one(`SELECT COUNT(*)::int AS n FROM m_messages WHERE course_id = $1`, [course.id]);
    return send(res, 200, {
      me, admin: owner, now: new Date().toISOString(), total: total.n,
      messages: rows.map((r) => shape(r, me, adminAv, reads, mentors)),
      changed: [...changed, ...mineRecent].map((r) => shape(r, me, adminAv, reads, mentors)),
      online: pres.filter((p) => p.online).length,
      typing: pres.filter((p) => p.typing && p.who !== me).map((p) => p.name.split(" ")[0]),
      pinned: pinned ? shape(pinned, me, adminAv, null, mentors) : null, role, mod: isMod, manage: canManage,
      more: !before && !after ? rows.length === 80 : before ? rows.length === 60 : undefined,
      group: groupOf(g, cfg),
    });
  }

  if (a === "chat" && req.method === "POST") {
    const key = "mb_chat:" + me;
    if (await limited(key, 20, 60)) return fail(res, 429, "Estás a enviar mensagens muito depressa. Espera um pouco.");
    await hit(key);
    const b = await readJson(req);
    const body = cleanText(b.body, 2000);
    if (!body) return fail(res, 400, "Escreve uma mensagem.");
    const reply = Number(b.reply_to) || null;
    const [r] = await q(`INSERT INTO m_messages (course_id, member_id, is_admin, name, body, reply_to) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, created_at`,
      [course.id, me === "admin" ? null : member.id, me === "admin", myName, body, reply]);
    await q(`UPDATE m_presence SET typing_until = NULL WHERE who = $1`, [me]);
    return send(res, 200, { ok: true, id: Number(r.id), at: r.created_at });
  }

  // Foto ou mensagem de voz: corpo = ficheiro; legenda, resposta e duração vão nos cabeçalhos
  if (a === "chat_media" && req.method === "POST") {
    const key = "mb_media:" + me;
    if (await limited(key, 30, 3600)) return fail(res, 429, "Enviaste muitos ficheiros na última hora. Espera um pouco.");
    await hit(key);
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    const kind = MEDIA[mime];
    if (!kind) return fail(res, 415, "Só podes enviar fotos (JPG, PNG, WebP) ou mensagens de voz.");
    const data = await readRaw(req, 2.5 * 1024 * 1024);
    if (data.length < 200) return fail(res, 400, "O ficheiro está vazio.");
    const id = "cm_" + rid(16);
    await q(`INSERT INTO files (id, mime, data, size) VALUES ($1,$2,$3,$4)`, [id, mime, data.toString("base64"), data.length]);
    let caption = ""; try { caption = cleanText(decodeURIComponent(String(req.headers["x-caption"] || "")), 1000); } catch (_) {}
    const reply = Number(req.headers["x-reply"]) || null;
    const dur = Math.max(0, Math.min(3600, Math.round(Number(req.headers["x-duration"]) || 0)));
    const [r] = await q(`INSERT INTO m_messages (course_id, member_id, is_admin, name, body, reply_to, kind, file_id, duration) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [course.id, me === "admin" ? null : member.id, me === "admin", myName, kind === "image" ? caption : "", reply, kind, id, dur]);
    return send(res, 200, { ok: true, id: Number(r.id) });
  }

  if (a === "chat_react" && req.method === "POST") {
    const b = await readJson(req);
    const id = Number(b.id) || 0, e = String(b.emoji || "");
    if (!EMOJIS.includes(e)) return fail(res, 400, "Reação inválida.");
    const m = await one(`SELECT reactions FROM m_messages WHERE id = $1 AND course_id = $2 AND NOT deleted`, [id, course.id]);
    if (!m) return fail(res, 404, "Mensagem não encontrada.");
    const re = m.reactions || {};
    const had = re[e] && re[e][me];
    // Como no WhatsApp: cada pessoa tem uma reação por mensagem
    for (const k of Object.keys(re)) { if (re[k]) delete re[k][me]; if (re[k] && !Object.keys(re[k]).length) delete re[k]; }
    if (!had) { re[e] = re[e] || {}; re[e][me] = myName.split(" ")[0]; }
    await q(`UPDATE m_messages SET reactions = $1::text::jsonb, updated_at = now() WHERE id = $2`, [JSON.stringify(re), id]);
    return send(res, 200, { ok: true });
  }

  if (a === "chat_edit" && req.method === "POST") {
    const b = await readJson(req);
    const body = cleanText(b.body, 2000);
    if (!body) return fail(res, 400, "A mensagem não pode ficar vazia.");
    const own = me === "admin" ? `is_admin` : `member_id = ${Number(member.id)} AND NOT is_admin`;
    const r = await q(`UPDATE m_messages SET body = $1, edited = true, updated_at = now() WHERE id = $2 AND course_id = $3 AND ${own} AND kind = 'text' AND NOT deleted AND created_at > now() - interval '15 minutes' RETURNING id`, [body, Number(b.id) || 0, course.id]);
    if (!r.length) return fail(res, 400, "Só dá para editar as tuas mensagens de texto nos primeiros 15 minutos.");
    return send(res, 200, { ok: true });
  }

  if ((a === "chat_del") && req.method === "POST") {
    const b = await readJson(req);
    const id = Number(b.id) || 0;
    const own = isMod ? "true" : `member_id = ${Number(member.id)} AND NOT is_admin`;
    const r = await q(`UPDATE m_messages SET deleted = true, updated_at = now(), reactions = '{}'::jsonb WHERE id = $1 AND course_id = $2 AND ${own} RETURNING file_id`, [id, course.id]);
    if (r[0] && r[0].file_id) await q(`DELETE FROM files WHERE id = $1`, [r[0].file_id]).catch(() => {});
    if (Number(g.mb_chat_pin) === id) await setSettings({ mb_chat_pin: 0 });
    return send(res, 200, { ok: true });
  }

  if (a === "chat_pin" && req.method === "POST") {
    if (!isMod) return fail(res, 403, "Só o mentor pode fixar mensagens.");
    const b = await readJson(req);
    await setSettings({ mb_chat_pin: Number(b.id) || 0 });
    return send(res, 200, { ok: true });
  }

  if (a === "chat_typing" && req.method === "POST") {
    await q(`INSERT INTO m_presence (who, name, last_seen, typing_until) VALUES ($1,$2,now(), now() + interval '6 seconds') ON CONFLICT (who) DO UPDATE SET typing_until = now() + interval '6 seconds', last_seen = now(), name = EXCLUDED.name`, [me, myName]);
    return send(res, 200, { ok: true });
  }

  // Promover / despromover (como no WhatsApp: admins do grupo podem tornar outros admins do grupo)
  if (a === "chat_role" && req.method === "POST") {
    if (!isMod) return fail(res, 403, "Só os admins do grupo podem fazer isto.");
    const b = await readJson(req);
    const to = String(b.role || "");
    if (to && !RANK[to]) return fail(res, 400, "Função inválida.");
    const t = await one(`SELECT id, name, email, role FROM m_members WHERE id = $1`, [Number(b.id) || 0]);
    if (!t) return fail(res, 404, "Participante não encontrado.");
    if (!owner && t.id === member.id) return fail(res, 400, "Não podes mudar a tua própria função.");
    const cur = roleOfRow(t);
    if (cur === "admin" && !t.role) return fail(res, 400, "Este administrador está nas Definições (e-mails dos mentores). Muda lá.");
    // Quem não gere a equipa só mexe em «admin do grupo»
    if (!canManage && (!["", "grupo"].includes(to) || !["", "grupo"].includes(cur))) return fail(res, 403, "Só o dono ou um administrador pode mudar esta função.");
    if ((to === "admin" || cur === "admin") && !owner) return fail(res, 403, "Só o dono pode mudar administradores.");
    if (to === cur) return send(res, 200, { ok: true });
    await q(`UPDATE m_members SET role = $1, chat_banned = false WHERE id = $2`, [to, t.id]);
    await sys(to ? `${myName.split(" ")[0]} tornou ${t.name} ${ROLE_NAME[to]}` : `${myName.split(" ")[0]} removeu ${t.name} de ${ROLE_NAME[cur] || "admin"}`);
    return send(res, 200, { ok: true });
  }

  // Remover do grupo / adicionar de volta
  if (a === "chat_remove" && req.method === "POST") {
    if (!isMod) return fail(res, 403, "Só os admins do grupo podem fazer isto.");
    const b = await readJson(req);
    const t = await one(`SELECT id, name, email, role, chat_banned FROM m_members WHERE id = $1`, [Number(b.id) || 0]);
    if (!t) return fail(res, 404, "Participante não encontrado.");
    if (!owner && t.id === member.id) return fail(res, 400, "Para saíres do grupo fala com o dono.");
    const cur = roleOfRow(t);
    if (RANK[cur] >= RANK[owner ? "dono" : role]) return fail(res, 403, "Não podes remover alguém com a mesma função ou acima.");
    const ban = b.removed !== false;
    if (ban) await q(`UPDATE m_members SET chat_banned = true, role = '' WHERE id = $1`, [t.id]);
    else await q(`UPDATE m_members SET chat_banned = false WHERE id = $1`, [t.id]);
    await sys(ban ? `${myName.split(" ")[0]} removeu ${t.name}` : `${myName.split(" ")[0]} adicionou ${t.name} de volta`);
    return send(res, 200, { ok: true });
  }

  // Editar o grupo (como no WhatsApp: os admins mudam a foto, o nome e a descrição)
  if (a === "chat_group" && req.method === "POST") {
    if (!isMod) return fail(res, 403, "Só os admins do grupo podem editar o grupo.");
    const b = await readJson(req);
    const patch = {};
    const msgs = [];
    if ("name" in b) { const n = cleanText(b.name, 60); if (n.length < 2) return fail(res, 400, "O nome do grupo é curto demais."); if (n !== groupOf(g, cfg).name) { patch.mb_group_name = n; msgs.push(`mudou o nome do grupo para «${n}»`); } }
    if ("desc" in b) { const d = cleanText(b.desc, 500); if (d !== groupOf(g, cfg).desc) { patch.mb_group_desc = d; msgs.push("mudou a descrição do grupo"); } }
    if (b.photo === "") { patch.mb_group_photo = ""; msgs.push("repôs a foto do grupo"); }
    else if (/^\/membros\/img\/grupo-[abc]\.svg$/.test(String(b.photo || ""))) { patch.mb_group_photo = b.photo; msgs.push("mudou a foto do grupo"); }
    if (Object.keys(patch).length) await setSettings(patch);
    for (const t of msgs) await sys(`${myName.split(" ")[0]} ${t}`);
    return send(res, 200, { ok: true, group: groupOf({ ...g, ...patch }, cfg) });
  }
  if (a === "chat_group_photo" && req.method === "POST") {
    if (!isMod) return fail(res, 403, "Só os admins do grupo podem mudar a foto.");
    const mime = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (MEDIA[mime] !== "image") return fail(res, 415, "Envia uma imagem JPG, PNG ou WebP.");
    const data = await readRaw(req, 1.5 * 1024 * 1024);
    if (data.length < 200) return fail(res, 400, "Imagem vazia.");
    const id = "pub_" + rid(12);
    await q(`INSERT INTO files (id, mime, data, size) VALUES ($1,$2,$3,$4)`, [id, mime, data.toString("base64"), data.length]);
    const old = String(g.mb_group_photo || "").match(/id=(pub_[\w-]+)/);
    await setSettings({ mb_group_photo: "/api/p?a=file&id=" + id });
    if (old) await q(`DELETE FROM files WHERE id = $1`, [old[1]]).catch(() => {});
    await sys(`${myName.split(" ")[0]} mudou a foto do grupo`);
    return send(res, 200, { ok: true, photo: "/api/p?a=file&id=" + id });
  }

  if (a === "chat_info" && req.method === "GET") {
    const people = await participants(cfg);
    const media = await q(`SELECT id, file_id FROM m_messages WHERE course_id = $1 AND kind = 'image' AND NOT deleted ORDER BY id DESC LIMIT 30`, [course.id]);
    const reads = Number(qs.id) ? await q(`SELECT r.who, p.name, r.at FROM m_reads r LEFT JOIN m_presence p ON p.who = r.who WHERE r.last_id >= $1 AND r.who <> $2 ORDER BY r.at DESC LIMIT 100`, [Number(qs.id), me]) : [];
    return send(res, 200, {
      people: [{ id: 0, name: "Adelmo Jorge", avatar: adminAv, admin: true, role: "dono", me: owner },
        ...people.filter((p) => !p.chat_banned || p.role).map((p) => ({ id: p.id, name: p.name, avatar: p.avatar_url || "", online: !!(p.last_seen && Date.now() - new Date(p.last_seen) < 70000), admin: false, role: roleOfRow(p), me: !owner && member.id === p.id }))],
      removed: isMod ? people.filter((p) => p.chat_banned && !p.role).map((p) => ({ id: p.id, name: p.name, avatar: p.avatar_url || "" })) : [],
      media: media.map((m) => ({ id: Number(m.id), file: `/api/m?a=chat_file&id=${m.file_id}` })),
      read_by: reads.map((r) => ({ name: r.name || "Aluno", at: r.at })),
    });
  }
  return fail(res, 404, "Ação desconhecida.");
}
