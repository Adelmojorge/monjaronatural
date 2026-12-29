// Imagens públicas (produtos, banners, capas): Vercel Blob quando está ligado; senão ficam na base de dados.
import { put } from "@vercel/blob";
import { q } from "./db.js";
import { rid } from "./util.js";

const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
export const blobOn = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

export async function saveImage(data, mime, folder = "img") {
  if (blobOn()) {
    const r = await put(`midas/${folder}/${rid(16)}.${EXT[mime] || "bin"}`, data, {
      access: "public", contentType: mime, addRandomSuffix: false, cacheControlMaxAge: 31536000,
    });
    return r.url;
  }
  const id = "pub_" + rid(12);
  await q(`INSERT INTO files (id, mime, data, size) VALUES ($1,$2,$3,$4)`, [id, mime, data.toString("base64"), data.length]);
  return `/api/p?a=file&id=${id}`;
}

// Ficheiros de entrega (por ex. PDF): só no Blob, com nome aleatório longo
export async function saveFile(data, mime, ext, folder = "entregas") {
  if (!blobOn()) throw Object.assign(new Error("Liga o Vercel Blob para guardar ficheiros de entrega."), { status: 400 });
  const r = await put(`midas/${folder}/${rid(32)}.${ext}`, data, { access: "public", contentType: mime, addRandomSuffix: false });
  return r.url;
}

// Passa as imagens antigas (guardadas na base de dados) para o Blob e troca os links em todo o lado.
export async function moveOldImages(limit = 15) {
  if (!blobOn()) throw Object.assign(new Error("O armazenamento de ficheiros (Vercel Blob) ainda não está ligado."), { status: 400 });
  const rows = await q(`SELECT id, mime, data FROM files WHERE id LIKE 'pub\\_%' AND mime NOT LIKE 'moved:%' ORDER BY created_at LIMIT $1`, [limit]);
  if (!rows.length) return { moved: 0, left: 0 };
  const cols = await q(`SELECT table_name AS t, column_name AS c, data_type AS d FROM information_schema.columns
    WHERE table_schema = current_schema() AND data_type IN ('text','jsonb') AND table_name NOT IN ('files','hits','settings_log')`);
  let moved = 0;
  for (const f of rows) {
    const url = await saveImage(Buffer.from(f.data, "base64"), f.mime, "img");
    const old = `/api/p?a=file&id=${f.id}`;
    for (const { t, c, d } of cols) {
      const col = `"${c.replace(/"/g, "")}"`, tab = `"${t.replace(/"/g, "")}"`;
      if (d === "jsonb") await q(`UPDATE ${tab} SET ${col} = replace(${col}::text, $1, $2)::jsonb WHERE strpos(${col}::text, $1) > 0`, [old, url]);
      else await q(`UPDATE ${tab} SET ${col} = replace(${col}, $1, $2) WHERE strpos(${col}, $1) > 0`, [old, url]);
    }
    // Links antigos (por ex. em e-mails já enviados) passam a redirecionar para o novo endereço
    await q(`UPDATE files SET mime = $2, data = '', size = 0 WHERE id = $1`, [f.id, "moved:" + url]);
    moved++;
  }
  const [{ n }] = await q(`SELECT COUNT(*)::int AS n FROM files WHERE id LIKE 'pub\\_%' AND mime NOT LIKE 'moved:%'`);
  return { moved, left: n };
}
