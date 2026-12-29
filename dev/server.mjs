// Servidor local que imita a Vercel (apenas para testes). Uso: MIDAS_TEST_PGLITE=1 ADMIN_PASSWORD=x node dev/server.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4", ".json": "application/json", ".ico": "image/x-icon", ".woff2": "font/woff2" };
const handlers = { "/api/p": (await import(root + "/api/p.js")).default, "/api/admin": (await import(root + "/api/admin.js")).default,
  "/api/aluno": (await import(root + "/api/aluno.js")).default, "/api/m": (await import(root + "/api/m.js")).default };
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  let p = u.pathname;
  if (handlers[p]) return handlers[p](req, res);
  if (/^\/c\/[^/]+$/.test(p)) p = "/midas/checkout.html";
  if (/^\/p\/[^/]+$/.test(p)) p = "/midas/produto.html";
  if (/^\/q\/[^/]+$/.test(p)) p = "/midas/quiz.html";
  if (p === "/") p = /^midas/.test(req.headers.host || "") ? "/pay.html" : "/vsl.html"; // http://midas.localhost:8790 imita usemidaspay.online
  if (p === "/acesso") p = "/midas/acesso.html";
  let f = path.join(root, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  else if (!path.extname(f) && fs.existsSync(f + ".html")) f += ".html";
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("404"); }
  res.setHeader("Content-Type", types[path.extname(f)] || "application/octet-stream");
  fs.createReadStream(f).pipe(res);
}).listen(Number(process.env.PORT || 8790), () => console.log("dev on", process.env.PORT || 8790));
