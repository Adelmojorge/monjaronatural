// Envio de e-mails via Resend (https://resend.com). Sem RESEND_API_KEY, não envia e não falha.
import { kz } from "./util.js";
import { getSettings } from "./db.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Remetente: o definido no painel (Plataforma) tem prioridade; senão o EMAIL_FROM da Vercel.
const withName = (from, name) => { if (!name) return from; const addr = (from.match(/<([^>]+)>/) || [, from])[1]; return `${String(name).replace(/[<>"\r\n]/g, "").slice(0, 60)} <${addr}>`; };
async function postResend(key, payload) {
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) return { ok: true };
    const body = await r.text();
    console.error("Resend", r.status, body);
    let msg = ""; try { msg = JSON.parse(body).message || ""; } catch (_) {}
    return { ok: false, error: msg, status: r.status };
  } catch (e) {
    console.error("Resend", e.message);
    return { ok: false, error: e.message };
  }
}
export async function sendEmail({ to, subject, html, text, fromName, fromAddr }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) return { skipped: true };
  const envFrom = process.env.EMAIL_FROM || "MidasPay <onboarding@resend.dev>";
  let panel = "";
  try { panel = String((await getSettings()).email_from || "").trim(); } catch (_) {}
  const base = panel || envFrom;
  const payload = { to: Array.isArray(to) ? to : [to], subject, html, text };
  // Marca com domínio próprio verificado na Resend (ex.: vendas@codedropstudio.online)
  if (fromAddr && /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(fromAddr)) {
    const rb = await postResend(key, { ...payload, from: withName(fromAddr, fromName) });
    if (rb.ok || !(rb.status === 403 || rb.status === 422)) return rb;
  }
  // Nome de quem envia = a marca que o cliente comprou (ex.: «Código Drop»), com o mesmo endereço verificado
  const r = await postResend(key, { ...payload, from: withName(base, fromName) });
  // Se o domínio do painel deixar de estar verificado, tenta com o remetente antigo para o cliente não ficar sem e-mail
  if (!r.ok && panel && panel !== envFrom && (r.status === 403 || r.status === 422)) return postResend(key, { ...payload, from: withName(envFrom, fromName) });
  return r;
}

// brand: { name, logo, banner, site, support, color, accent } — quando o checkout tem marca própria, o e-mail sai com a marca do produtor e não com a da MidasPay
function layout(site, inner, brand) {
  if (brand && brand.name) return brandLayout(inner, brand);
  return `<!doctype html><html><body style="margin:0;background:#EFEEEA;font-family:Manrope,Segoe UI,Arial,sans-serif;color:#1C1712">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EFEEEA;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:#1C1712;padding:22px 26px"><img src="${site}/midas/email-logo.png" width="160" height="40" alt="MidasPay" style="display:block;border:0"></td></tr>
<tr><td style="padding:28px 26px 30px">${inner}</td></tr>
</table>
<p style="font-size:11px;color:#8a8478;margin:14px 0 0">Enviado pela MidasPay · plataforma de vendas</p>
</td></tr></table></body></html>`;
}

const FONT = "'Plus Jakarta Sans','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
function brandLayout(inner, b) {
  const head = b.banner
    ? `<tr><td style="padding:0;background:${b.color}"><img src="${esc(b.banner)}" width="560" alt="${esc(b.name)}" style="display:block;width:100%;max-width:560px;height:auto;border:0"></td></tr>`
    : `<tr><td style="background:${b.color};padding:24px 30px">${b.logo ? `<img src="${esc(b.logo)}" height="40" alt="${esc(b.name)}" style="display:block;border:0;height:40px;width:auto">` : `<span style="font-size:20px;font-weight:800;color:#ffffff">${esc(b.name)}</span>`}</td></tr>`;
  const links = [b.site ? `<a href="${esc(b.site)}" style="color:#0E7A58;font-weight:700;text-decoration:none">Área de membros</a>` : "", b.support ? `<a href="${esc(b.support)}" style="color:#0E7A58;font-weight:700;text-decoration:none">Suporte no WhatsApp</a>` : ""].filter(Boolean).join(`<span style="color:#c5cec9"> &nbsp;·&nbsp; </span>`);
  return `<!doctype html><html><head><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head><body style="margin:0;background:#EDF1EE;font-family:${FONT};color:#0F1A15">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EDF1EE;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid #dde5e0">
${head}
<tr><td style="padding:34px 32px 8px;font-family:${FONT}">${inner}</td></tr>
<tr><td style="padding:22px 32px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e6ece8"><tr><td style="padding-top:18px;font-size:13px;color:#5d6b64;font-family:${FONT}">
${b.logo ? `<img src="${esc(b.logo)}" height="22" alt="${esc(b.name)}" style="display:inline-block;height:22px;width:auto;border:0;border-radius:6px;vertical-align:middle;margin-right:10px">` : ""}${links}
</td></tr></table></td></tr>
</table>
<p style="font-size:11.5px;line-height:1.6;color:#7d8a83;margin:16px 0 0;font-family:${FONT}">Enviado por ${esc(b.name)}. Recebeste este e-mail porque fizeste um pedido connosco.</p>
</td></tr></table></body></html>`;
}

const row = (k, v) => `<tr><td style="padding:9px 0;color:#6b655b;font-size:14px;border-bottom:1px solid #eee">${k}</td><td align="right" style="padding:9px 0;font-size:14px;font-weight:700;border-bottom:1px solid #eee">${v}</td></tr>`;

export function resetEmail({ site, link }) {
  // (também usado pelas contas de produtor)
  const html = layout(site, `
<h1 style="font-size:22px;margin:0 0 10px">Recuperar a palavra-passe</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 18px;color:#3d372f">Alguém (esperamos que tu) pediu para criar uma nova palavra-passe da tua conta MidasPay. O link é válido durante 30 minutos e só funciona uma vez.</p>
<p style="margin:0 0 22px"><a href="${esc(link)}" style="display:inline-block;background:#E9B949;color:#1C1712;text-decoration:none;font-weight:800;padding:14px 22px;border-radius:12px">Criar nova palavra-passe</a></p>
<p style="font-size:13px;line-height:1.6;margin:0;color:#6b655b">Se não foste tu, ignora este e-mail: a tua palavra-passe atual continua a funcionar.</p>`);
  const text = `Recuperar a palavra-passe da MidasPay (válido 30 minutos, uma vez): ${link}\nSe não foste tu, ignora este e-mail.`;
  return { subject: "Recuperar a palavra-passe da MidasPay", html, text };
}

export function saleEmail({ site, order, productName, producerNote = "", seller = "" }) {
  const items = (order.items || []).map((i) => esc(i.name)).join(" + ");
  const html = layout(site, `
<p style="margin:0 0 6px;font-size:13px;color:#B07F1E;font-weight:800">Venda realizada</p>
<h1 style="margin:0 0 4px;font-size:34px;line-height:1.1;color:#1C1712">${esc(kz(order.total))}</h1>
<p style="margin:0 0 20px;font-size:15px;color:#4a453d">${esc(productName)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row("Produto", items || esc(productName))}
${row("Valor", esc(kz(order.total)))}
${row("Cliente", esc(order.customer_name))}
${row("Telefone", esc(order.customer_phone))}
${row("Pedido", esc(order.id))}
${seller ? row("Produtor", esc(seller)) : ""}
</table>
<p style="margin:20px 0 0;font-size:14px;color:#4a453d">${producerNote ? esc(producerNote) : "O cliente enviou o comprovativo de pagamento por referência. Confirma o pagamento no painel para libertar o acesso."}</p>
<p style="margin:22px 0 0"><a href="${site}/midas#/vendas/${esc(order.id)}" style="display:inline-block;background:#C9962B;color:#1C1712;text-decoration:none;font-weight:800;padding:13px 20px;border-radius:12px">Ver pedido no painel</a></p>`);
  return { subject: `💰 Venda realizada: ${kz(order.total)} · ${productName}`, html, text: `Venda realizada\n${productName}\nValor: ${kz(order.total)}\nCliente: ${order.customer_name} (${order.customer_phone})\nPedido: ${order.id}` };
}

// Links para criar conta numa área de membros externa já levam o e-mail e o n.º do pedido preenchidos
function withProof(url, order) {
  if (!/\/criar-conta(\?|$)/.test(url) || !order.customer_email) return url;
  return url + (url.includes("?") ? "&" : "?") + "email=" + encodeURIComponent(order.customer_email) + "&pedido=" + encodeURIComponent(order.id);
}
export function brandFromCheckout(cfg) {
  cfg = cfg || {};
  if (!cfg.brand) return null;
  return { from: cfg.brand_from || "", banner: cfg.brand_banner || "", site: cfg.brand_site || "", support: cfg.brand_support || "", name: String(cfg.brand).slice(0, 60), logo: cfg.brand_logo || "", color: cfg.brand_color || "#040806", accent: cfg.brand_accent || "#48F1AC", ink: cfg.brand_ink || "#04130c" };
}
const btn = (brand, gold) => brand ? `background:${brand.accent};color:${brand.ink}` : gold ? "background:#C9962B;color:#1C1712" : "background:#1C1712;color:#F2D27A";
export const brandOf = (name) => String(name || "").split(/\s+[—·|-]\s+/)[0].trim().slice(0, 60);
export function accessEmail({ site, order, products, brand = null }) {
  if (brand && brand.name) return brandAccessEmail({ order, products, brand });
  const area = products.some((p) => p.delivery === "area");
  const blocks = products.map((p) => `
<div style="border:1px solid #eee;border-radius:14px;padding:16px;margin:0 0 12px">
<p style="margin:0 0 6px;font-weight:800;font-size:16px">${esc(p.name)}</p>
${p.delivery_note ? `<p style="margin:0 0 10px;font-size:14px;color:#4a453d;white-space:pre-line">${esc(p.delivery_note)}</p>` : ""}
${p.delivery === "area" ? `<a href="${site}/aluno?e=${encodeURIComponent(order.customer_email)}&o=${esc(order.id)}" style="display:inline-block;${btn(brand)};text-decoration:none;font-weight:800;padding:12px 18px;border-radius:11px">Entrar na área de membros</a>`
  : p.delivery_url ? `<a href="${esc(withProof(p.delivery_url, order))}" style="display:inline-block;${btn(brand)};text-decoration:none;font-weight:800;padding:12px 18px;border-radius:11px">${/\/criar-conta(\?|$)/.test(p.delivery_url) ? "Criar a minha conta" : "Aceder agora"}</a>` : ""}
</div>`).join("");
  const html = layout(site, `
<p style="margin:0 0 6px;font-size:13px;color:#1F8A4C;font-weight:800">Pagamento confirmado</p>
<h1 style="margin:0 0 12px;font-size:26px;line-height:1.2">Olá ${esc(order.customer_name.split(" ")[0])}, o teu acesso está pronto</h1>
<p style="margin:0 0 20px;font-size:15px;color:#4a453d">Confirmámos o pagamento do pedido <b>${esc(order.id)}</b> (${esc(kz(order.total))}). Guarda este número: é pedido para criares a tua conta.</p>
${blocks}
${area ? `<p style="margin:14px 0 0;font-size:13px;color:#6b655b;line-height:1.6">Na primeira entrada na área de membros, cria a tua palavra-passe com este e-mail (<b>${esc(order.customer_email)}</b>) e o n.º do pedido <b>${esc(order.id)}</b>. Depois entras sempre em ${esc(site)}/aluno.</p>` : ""}`, brand);
  const bn = (brand && brand.name) || brandOf(products[0] && products[0].name);
  return { subject: `✅ O teu acesso${bn ? " ao " + bn : ""} está pronto (pedido ${order.id})`, html, fromName: bn, fromAddr: brand && brand.from };
}

function brandAccessEmail({ order, products, brand: b }) {
  const first = esc(order.customer_name.split(" ")[0]);
  const signup = products.find((p) => /\/criar-conta(\?|$)/.test(p.delivery_url || ""));
  const mainBtn = signup ? withProof(signup.delivery_url, order) : "";
  const cards = products.map((p) => {
    const isSignup = p === signup;
    const url = p.delivery_url ? withProof(p.delivery_url, order) : "";
    const label = isSignup ? "Criar a minha conta" : /\.pdf(\?|$)/i.test(p.delivery_url || "") ? "Descarregar o PDF" : "Abrir";
    return `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e3eae6;border-radius:16px;border-left:4px solid ${b.accent}"><tr><td style="padding:16px 18px;font-family:${FONT}">
<p style="margin:0 0 4px;font-size:15.5px;font-weight:800;color:#0F1A15">${esc(p.name)}</p>
${p.delivery_note && !isSignup ? `<p style="margin:0 0 12px;font-size:13.5px;line-height:1.55;color:#5d6b64">${esc(p.delivery_note)}</p>` : `<p style="margin:0 0 12px;font-size:13.5px;line-height:1.55;color:#5d6b64">${isSignup ? "Todas as aulas ficam na área de membros." : ""}</p>`}
${url && !isSignup ? `<a href="${esc(url)}" style="display:inline-block;font-size:13.5px;font-weight:800;color:#0E7A58;text-decoration:none;border:1px solid #bfe9d6;background:#effbf5;border-radius:10px;padding:9px 14px">${label} &rarr;</a>` : ""}
</td></tr></table></td></tr>`;
  }).join("");
  const steps = signup ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F8F6;border-radius:16px;margin:4px 0 22px"><tr><td style="padding:18px 20px;font-family:${FONT}">
<p style="margin:0 0 12px;font-size:13px;font-weight:800;letter-spacing:.08em;color:#0E7A58">COMO ENTRAR</p>
${[["1", "Toca em <b>Criar a minha conta</b>."], ["2", `O teu e-mail e o pedido <b>${esc(order.id)}</b> já vão preenchidos.`], ["3", "Escolhe uma palavra-passe. Depois entras sempre com o e-mail e essa palavra-passe."]].map(([n, t]) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 9px"><tr><td valign="top" style="width:30px"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:7px;background:${b.color};color:${b.accent};font-size:12px;font-weight:800">${n}</span></td><td style="font-size:14px;line-height:1.5;color:#2f3d36">${t}</td></tr></table>`).join("")}
</td></tr></table>` : "";
  const html = brandLayout(`
<p style="margin:0 0 10px"><span style="display:inline-block;font-size:12px;font-weight:800;letter-spacing:.08em;color:#0E7A58;background:#E3F8EE;border-radius:999px;padding:6px 12px">&#10003; PAGAMENTO CONFIRMADO</span></p>
<h1 style="margin:0 0 12px;font-size:28px;line-height:1.2;color:#0F1A15;font-weight:800">Bem-vindo, ${first}! O teu acesso está pronto.</h1>
<p style="margin:0 0 22px;font-size:15.5px;line-height:1.6;color:#4b5952">Recebemos o pagamento de <b style="color:#0F1A15">${esc(kz(order.total))}</b>. O teu pedido é o <b style="color:#0F1A15;font-family:Consolas,Menlo,monospace;background:#F1F4F2;border-radius:6px;padding:2px 6px">${esc(order.id)}</b>.</p>
${mainBtn ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td style="border-radius:14px;background:${b.accent}"><a href="${esc(mainBtn)}" style="display:inline-block;padding:16px 28px;font-size:16px;font-weight:800;color:${b.ink};text-decoration:none;font-family:${FONT}">Criar a minha conta &rarr;</a></td></tr></table>` : ""}
${steps}
${products.length > (signup ? 1 : 0) ? `<p style="margin:0 0 12px;font-size:13px;font-weight:800;letter-spacing:.08em;color:#5d6b64">O QUE COMPRASTE</p>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${cards}</table>`, b);
  return { subject: `✅ Bem-vindo ao ${b.name}: o teu acesso está pronto (pedido ${order.id})`, html, fromName: b.name, fromAddr: b.from };
}

// Para o produtor: venda aprovada (pagamento confirmado)
export function approvedEmail({ site, order, net, producerName }) {
  const items = (order.items || []).map((i) => esc(i.name)).join(" + ");
  const html = layout(site, `
<p style="margin:0 0 6px;font-size:13px;color:#1F8A4C;font-weight:800">Venda aprovada${producerName ? `, ${esc(producerName)}` : ""}!</p>
<h1 style="margin:0 0 4px;font-size:34px;line-height:1.1;color:#1C1712">${esc(kz(order.total))}</h1>
<p style="margin:0 0 20px;font-size:15px;color:#4a453d">${items}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row("Cliente", esc(order.customer_name))}
${row("Pedido", esc(order.id))}
${order.fee ? row("Taxa MidasPay", "− " + esc(kz(order.fee))) : ""}
${order.commission ? row("Comissão do afiliado", "− " + esc(kz(order.commission))) : ""}
${row("Para ti", esc(kz(net)))}
</table>
<p style="margin:22px 0 0"><a href="${site}/midas#/vendas/${esc(order.id)}" style="display:inline-block;background:#C9962B;color:#1C1712;text-decoration:none;font-weight:800;padding:13px 20px;border-radius:12px">Ver a venda</a></p>`);
  return { subject: `💰 Venda aprovada: ${kz(order.total)} · ${(order.items || [])[0]?.name || "MidasPay"}`, html };
}

export function welcomeEmail({ site, name }) {
  const html = layout(site, `
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">Bem-vindo à MidasPay, ${esc(String(name || "").split(" ")[0])}</h1>
<p style="margin:0 0 16px;font-size:15px;color:#4a453d;line-height:1.6">A tua conta está criada. Em 4 passos começas a vender: cria o produto, adiciona o conteúdo, copia o link do checkout e indica o teu IBAN para receberes.</p>
<p style="margin:0"><a href="${site}/midas" style="display:inline-block;background:#C9962B;color:#1C1712;text-decoration:none;font-weight:800;padding:13px 20px;border-radius:12px">Abrir o meu painel</a></p>`);
  return { subject: "Bem-vindo à MidasPay ✨", html };
}

// Para o cliente, logo depois de fazer o pedido: o que comprou e como pagar
export function orderReceivedEmail({ site, order, link, entity, reference, auto, hours, brand: B = null }) {
  const items = (order.items || []).map((i) => `<tr><td style="padding:6px 0;font-size:14px;color:#1C1712">${esc(i.name)}</td><td style="padding:6px 0;font-size:14px;text-align:right;white-space:nowrap">${esc(kz(i.price))}</td></tr>`).join("");
  const brand = (B && B.name) || brandOf((order.items || [])[0] && order.items[0].name);
  const html = layout(site, `
<p style="margin:0 0 6px;font-size:13px;color:${B ? "#0E7A58" : "#C9962B"};font-weight:800">Pedido recebido</p>
<h1 style="margin:0 0 12px;font-size:25px;line-height:1.25">Olá ${esc(order.customer_name.split(" ")[0])}, recebemos o teu pedido</h1>
<p style="margin:0 0 18px;font-size:15px;color:#4a453d">Pedido <b>${esc(order.id)}</b>. Falta só o pagamento: assim que for confirmado, recebes o acesso neste e-mail.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eee;border-bottom:1px solid #eee;margin:0 0 18px">${items}
${order.discount ? `<tr><td style="padding:6px 0;font-size:14px;color:#1F8A4C">Desconto${order.coupon ? " (" + esc(order.coupon) + ")" : ""}</td><td style="padding:6px 0;font-size:14px;text-align:right;color:#1F8A4C">− ${esc(kz(order.discount))}</td></tr>` : ""}
<tr><td style="padding:8px 0;font-size:15px;font-weight:800">Total</td><td style="padding:8px 0;font-size:15px;font-weight:800;text-align:right">${esc(kz(order.total))}</td></tr></table>
<p style="margin:0 0 8px;font-size:15px;font-weight:800">Como pagar (Multicaixa Express ou ATM)</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${B ? "#F4F8F6" : "#FBF6EA"};border-radius:12px;padding:6px 14px">
${row("Entidade", esc(entity))}${row("Referência", esc(reference))}${row("Valor", esc(kz(order.total)))}
</table>
<p style="margin:12px 0 0;font-size:13.5px;color:#4a453d;line-height:1.6">No Multicaixa Express ou no ATM, escolhe <b>Pagamentos → Pagamento por referência</b> e usa os dados acima.${auto ? " O pagamento é confirmado automaticamente." : " Depois de pagar, envia o comprovativo na página do pedido."}${hours ? ` A referência é válida durante ${hours} horas.` : ""}</p>
<p style="margin:20px 0 0"><a href="${esc(link)}" style="display:inline-block;${btn(B, true)};text-decoration:none;font-weight:800;padding:13px 20px;border-radius:12px">${auto ? "Ver o meu pedido" : "Enviar o comprovativo"}</a></p>`, B);
  return { subject: `Recebemos o teu pedido ${order.id}: falta só o pagamento`, html, fromName: brand, fromAddr: B && B.from };
}

export function recoveryEmail({ site, order, productName, link, entity, reference, brand = null }) {
  const html = layout(site, `
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">${esc(order.customer_name.split(" ")[0])}, o teu pedido ainda está à tua espera</h1>
<p style="margin:0 0 18px;font-size:15px;color:#4a453d">Começaste o pedido de <b>${esc(productName)}</b> mas o pagamento ainda não foi concluído.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row("Entidade", esc(entity))}${row("Referência", esc(reference))}${row("Valor", esc(kz(order.total)))}
</table>
<p style="margin:22px 0 0"><a href="${esc(link)}" style="display:inline-block;${btn(brand, true)};text-decoration:none;font-weight:800;padding:13px 20px;border-radius:12px">Concluir o meu pedido</a></p>`, brand);
  return { subject: `O teu pedido de ${productName} está à tua espera`, html, fromName: brand ? brand.name : undefined, fromAddr: brand && brand.from };
}
