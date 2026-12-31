(() => {
  "use strict";
  const root = document.getElementById("root");

  // ---------- utilitários ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const fmtPhone = (p) => String(p || "").replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
  const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const when = (d) => {
    if (!d) return "";
    const t = new Date(d), s = (Date.now() - t) / 1000;
    if (s < 60) return "agora mesmo";
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    if (s < 172800) return "ontem, " + t.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
    return t.toLocaleDateString("pt-PT", { day: "2-digit", month: "short" }) + ", " + t.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
  };
  const fullDate = (d) => d ? new Date(d).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
  const STATUS = {
    review: ["Comprovativo enviado", "s-review"],
    pending: ["Aguarda pagamento", "s-pending"],
    paid: ["Paga", "s-paid"],
    cancelled: ["Cancelada", "s-cancelled"],
    expired: ["Expirada", "s-expired"],
    refunded: ["Reembolsada", "s-cancelled"],
  };
  const pill = (s) => `<span class="pill ${STATUS[s] ? STATUS[s][1] : ""}">${STATUS[s] ? STATUS[s][0] : esc(s)}</span>`;
  const origin = location.origin;

  function toast(msg, err) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.className = "toast show" + (err ? " err" : "");
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.className = "toast"), 2600);
  }
  // Confirmações dentro da página. As janelas nativas (confirm/prompt) podem ser bloqueadas pelo navegador
  // («não deixar esta página criar mais caixas de diálogo») ou por extensões, e aí os botões deixavam de fazer nada.
  function ask(msg, o = {}) {
    return new Promise((done) => {
      const danger = o.danger ?? /^(apagar|remover|cancelar|terminar|recus)/i.test(msg);
      const bg = document.createElement("div");
      bg.className = "modal-bg ask-bg";
      bg.innerHTML = `<div class="modal ask" role="alertdialog" aria-modal="true" aria-labelledby="askT"><div class="ask-b"><p id="askT">${esc(msg)}</p>${o.input ? `<textarea class="in" id="askIn" rows="2" maxlength="300" placeholder="${esc(o.placeholder || "")}"></textarea>` : ""}</div>
        <div class="ask-f"><button type="button" class="btn" data-no>${esc(o.no || "Voltar")}</button><button type="button" class="btn ${danger ? "danger" : "gold"}" data-yes>${esc(o.yes || (danger ? "Sim, continuar" : "Confirmar"))}</button></div></div>`;
      const end = (v) => { bg.remove(); removeEventListener("keydown", key, true); done(v); };
      const yes = () => end(o.input ? bg.querySelector("#askIn").value.trim() : true), no = () => end(o.input ? null : false);
      const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); no(); } else if (e.key === "Enter" && !(e.target.tagName === "TEXTAREA" && e.shiftKey)) { e.preventDefault(); yes(); } };
      bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest("[data-no]")) no(); else if (e.target.closest("[data-yes]")) yes(); });
      addEventListener("keydown", key, true);
      document.body.appendChild(bg);
      (bg.querySelector("#askIn") || bg.querySelector("[data-yes]")).focus();
    });
  }
  const askText = (msg, placeholder) => ask(msg, { input: true, placeholder, danger: false });
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); } catch (_) { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
    toast("Copiado");
  }

  async function api(action, body, extra = "") {
    const opt = body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    const r = await fetch(`/api/admin?a=${action}${extra}`, { credentials: "same-origin", ...opt });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && !["login", "register", "reset_confirm", "reset_request"].includes(action)) { showLogin(); throw new Error(j.error || "Sessão terminada."); }
    if (!r.ok) throw new Error(j.error || "Algo falhou. Tenta novamente.");
    return j;
  }
  async function uploadImage(file) {
    file = await compressImage(file);
    const r = await fetch("/api/admin?a=upload", { method: "POST", headers: { "Content-Type": file.type }, body: file, credentials: "same-origin" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Não foi possível enviar a imagem.");
    return j.url;
  }

  // ---------- ícones (traço 1.8, com um toque de cor por trás) ----------
  // Ícones: Phosphor (MIT) · duotone
  const P = {
    quiz: "<path d=\"M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z\" class=\"d\"/><path d=\"M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z\"/>",
    dash: "<path d=\"M112,56v48a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8h48A8,8,0,0,1,112,56Zm88-8H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V56A8,8,0,0,0,200,48Zm-96,96H56a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,104,144Zm96,0H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,200,144Z\" class=\"d\"/><path d=\"M200,136H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Zm0,64H152V152h48v48ZM104,40H56A16,16,0,0,0,40,56v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,104,40Zm0,64H56V56h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,64H152V56h48v48Zm-96,32H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm0,64H56V152h48v48Z\"/>",
    sales: "<path d=\"M224,56V208l-32-16-32,16-32-16L96,208,64,192,32,208V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z\" class=\"d\"/><path d=\"M72,104a8,8,0,0,1,8-8h96a8,8,0,0,1,0,16H80A8,8,0,0,1,72,104Zm8,40h96a8,8,0,0,0,0-16H80a8,8,0,0,0,0,16ZM232,56V208a8,8,0,0,1-11.58,7.15L192,200.94l-28.42,14.21a8,8,0,0,1-7.16,0L128,200.94,99.58,215.15a8,8,0,0,1-7.16,0L64,200.94,35.58,215.15A8,8,0,0,1,24,208V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56Zm-16,0H40V195.06l20.42-10.22a8,8,0,0,1,7.16,0L96,199.06l28.42-14.22a8,8,0,0,1,7.16,0L160,199.06l28.42-14.22a8,8,0,0,1,7.16,0L216,195.06Z\"/>",
    rec: "<path d=\"M216,128a88,88,0,1,1-88-88A88,88,0,0,1,216,128Z\" class=\"d\"/><path d=\"M224,48V96a8,8,0,0,1-8,8H168a8,8,0,0,1,0-16h28.69L182.06,73.37a79.56,79.56,0,0,0-56.13-23.43h-.45A79.52,79.52,0,0,0,69.59,72.71,8,8,0,0,1,58.41,61.27a96,96,0,0,1,135,.79L208,76.69V48a8,8,0,0,1,16,0ZM186.41,183.29a80,80,0,0,1-112.47-.66L59.31,168H88a8,8,0,0,0,0-16H40a8,8,0,0,0-8,8v48a8,8,0,0,0,16,0V179.31l14.63,14.63A95.43,95.43,0,0,0,130,222.06h.53a95.36,95.36,0,0,0,67.07-27.33,8,8,0,0,0-11.18-11.44Z\"/>",
    prod: "<path d=\"M128,129.09V232a8,8,0,0,1-3.84-1l-88-48.18a8,8,0,0,1-4.16-7V80.18a8,8,0,0,1,.7-3.25Z\" class=\"d\"/><path d=\"M223.68,66.15,135.68,18a15.88,15.88,0,0,0-15.36,0l-88,48.17a16,16,0,0,0-8.32,14v95.64a16,16,0,0,0,8.32,14l88,48.17a15.88,15.88,0,0,0,15.36,0l88-48.17a16,16,0,0,0,8.32-14V80.18A16,16,0,0,0,223.68,66.15ZM128,32l80.34,44-29.77,16.3-80.35-44ZM128,120,47.66,76l33.9-18.56,80.34,44ZM40,90l80,43.78v85.79L40,175.82Zm176,85.78h0l-80,43.79V133.82l32-17.51V152a8,8,0,0,0,16,0V107.55L216,90v85.77Z\"/>",
    cart: "<path d=\"M232,72l-25.63,92.28A16,16,0,0,1,191,176H92.16a16,16,0,0,1-15.41-11.72L51.11,72Z\" class=\"d\"/><path d=\"M104,216a16,16,0,1,1-16-16A16,16,0,0,1,104,216Zm88-16a16,16,0,1,0,16,16A16,16,0,0,0,192,200ZM239.71,74.14l-25.64,92.28A24.06,24.06,0,0,1,191,184H92.16A24.06,24.06,0,0,1,69,166.42L33.92,40H16a8,8,0,0,1,0-16H40a8,8,0,0,1,7.71,5.86L57.19,64H232a8,8,0,0,1,7.71,10.14ZM221.47,80H61.64l22.81,82.14A8,8,0,0,0,92.16,168H191a8,8,0,0,0,7.71-5.86Z\"/>",
    track: "<path d=\"M160,128a32,32,0,1,1-32-32A32,32,0,0,1,160,128Z\" class=\"d\"/><path d=\"M232,120h-8.34A96.14,96.14,0,0,0,136,32.34V24a8,8,0,0,0-16,0v8.34A96.14,96.14,0,0,0,32.34,120H24a8,8,0,0,0,0,16h8.34A96.14,96.14,0,0,0,120,223.66V232a8,8,0,0,0,16,0v-8.34A96.14,96.14,0,0,0,223.66,136H232a8,8,0,0,0,0-16Zm-96,87.6V200a8,8,0,0,0-16,0v7.6A80.15,80.15,0,0,1,48.4,136H56a8,8,0,0,0,0-16H48.4A80.15,80.15,0,0,1,120,48.4V56a8,8,0,0,0,16,0V48.4A80.15,80.15,0,0,1,207.6,120H200a8,8,0,0,0,0,16h7.6A80.15,80.15,0,0,1,136,207.6ZM128,88a40,40,0,1,0,40,40A40,40,0,0,0,128,88Zm0,64a24,24,0,1,1,24-24A24,24,0,0,1,128,152Z\"/>",
    hook: "<path d=\"M209.94,113.94l-96,96a48,48,0,0,1-67.88-67.88l96-96a48,48,0,0,1,67.88,67.88Z\" class=\"d\"/><path d=\"M165.66,90.34a8,8,0,0,1,0,11.32l-64,64a8,8,0,0,1-11.32-11.32l64-64A8,8,0,0,1,165.66,90.34ZM215.6,40.4a56,56,0,0,0-79.2,0L106.34,70.45a8,8,0,0,0,11.32,11.32l30.06-30a40,40,0,0,1,56.57,56.56l-30.07,30.06a8,8,0,0,0,11.31,11.32L215.6,119.6a56,56,0,0,0,0-79.2ZM138.34,174.22l-30.06,30.06a40,40,0,1,1-56.56-56.57l30.05-30.05a8,8,0,0,0-11.32-11.32L40.4,136.4a56,56,0,0,0,79.2,79.2l30.06-30.07a8,8,0,0,0-11.32-11.31Z\"/>",
    gear: "<path d=\"M230.1,108.76,198.25,90.62c-.64-1.16-1.31-2.29-2-3.41l-.12-36A104.61,104.61,0,0,0,162,32L130,49.89c-1.34,0-2.69,0-4,0L94,32A104.58,104.58,0,0,0,59.89,51.25l-.16,36c-.7,1.12-1.37,2.26-2,3.41l-31.84,18.1a99.15,99.15,0,0,0,0,38.46l31.85,18.14c.64,1.16,1.31,2.29,2,3.41l.12,36A104.61,104.61,0,0,0,94,224l32-17.87c1.34,0,2.69,0,4,0L162,224a104.58,104.58,0,0,0,34.08-19.25l.16-36c.7-1.12,1.37-2.26,2-3.41l31.84-18.1A99.15,99.15,0,0,0,230.1,108.76ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z\" class=\"d\"/><path d=\"M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm109.94-52.79a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A111.92,111.92,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.63a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21Zm-15,34.91-28.57,16.25a8,8,0,0,0-3,3c-.58,1-1.19,2.06-1.81,3.06a7.94,7.94,0,0,0-1.22,4.21l-.15,32.25a95.89,95.89,0,0,1-25.37,14.3L134,199.13a8,8,0,0,0-3.91-1h-.19c-1.21,0-2.43,0-3.64,0a8.1,8.1,0,0,0-4.1,1l-28.84,16.1A96,96,0,0,1,67.88,201l-.11-32.2a8,8,0,0,0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.09,8.09,0,0,0-3-3.06l-28.6-16.29a90.49,90.49,0,0,1,0-28.26L61.67,97.63a8,8,0,0,0,3-3c.58-1,1.19-2.06,1.81-3.06a7.94,7.94,0,0,0,1.22-4.21l.15-32.25a95.89,95.89,0,0,1,25.37-14.3L122,56.87a8,8,0,0,0,4.1,1c1.21,0,2.43,0,3.64,0a8,8,0,0,0,4.1-1l28.84-16.1A96,96,0,0,1,188.12,55l.11,32.2a8,8,0,0,0,1.22,4.22c.62,1,1.23,2,1.8,3.06a8.09,8.09,0,0,0,3,3.06l28.6,16.29A90.49,90.49,0,0,1,222.9,142.12Z\"/>",
    more: "<path d=\"M144,128a16,16,0,1,1-16-16A16,16,0,0,1,144,128ZM60,112a16,16,0,1,0,16,16A16,16,0,0,0,60,112Zm136,0a16,16,0,1,0,16,16A16,16,0,0,0,196,112Z\"/>",
    wa: "<path d=\"M128,32A96,96,0,0,0,44.89,176.07L32.42,213.46a8,8,0,0,0,10.12,10.12l37.39-12.47A96,96,0,1,0,128,32Zm24,152a80,80,0,0,1-80-80,32,32,0,0,1,32-32l16,32-12.32,18.47a48.19,48.19,0,0,0,25.85,25.85L152,136l32,16A32,32,0,0,1,152,184Z\" class=\"d\"/><path d=\"M187.58,144.84l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88,40,40,0,0,0,40-40A8,8,0,0,0,187.58,144.84ZM152,176a72.08,72.08,0,0,1-72-72A24,24,0,0,1,99.29,80.46l11.48,23L101,118a8,8,0,0,0-.73,7.51,56.47,56.47,0,0,0,30.15,30.15A8,8,0,0,0,138,155l14.62-9.74,23,11.48A24,24,0,0,1,152,176ZM128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6.54-.67L40,216,52.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Z\"/>",
    mail: "<path d=\"M224,56l-96,88L32,56Z\" class=\"d\"/><path d=\"M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM203.43,64,128,133.15,52.57,64ZM216,192H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z\"/>",
    search: "<path d=\"M232.49,215.51,185,168a92.12,92.12,0,1,0-17,17l47.53,47.54a12,12,0,0,0,17-17ZM44,112a68,68,0,1,1,68,68A68.07,68.07,0,0,1,44,112Z\"/>",
    plus: "<path d=\"M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z\"/>",
    out: "<path d=\"M224,56V200a16,16,0,0,1-16,16H48V40H208A16,16,0,0,1,224,56Z\" class=\"d\"/><path d=\"M120,216a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V40a8,8,0,0,1,8-8h64a8,8,0,0,1,0,16H56V208h56A8,8,0,0,1,120,216Zm109.66-93.66-40-40a8,8,0,0,0-11.32,11.32L204.69,120H112a8,8,0,0,0,0,16h92.69l-26.35,26.34a8,8,0,0,0,11.32,11.32l40-40A8,8,0,0,0,229.66,122.34Z\"/>",
    open: "<path d=\"M184,80V208a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H176A8,8,0,0,1,184,80Z\" class=\"d\"/><path d=\"M224,104a8,8,0,0,1-16,0V59.32l-66.33,66.34a8,8,0,0,1-11.32-11.32L196.68,48H152a8,8,0,0,1,0-16h64a8,8,0,0,1,8,8Zm-40,24a8,8,0,0,0-8,8v72H48V80h72a8,8,0,0,0,0-16H48A16,16,0,0,0,32,80V208a16,16,0,0,0,16,16H176a16,16,0,0,0,16-16V136A8,8,0,0,0,184,128Z\"/>",
    crown: "<path d=\"M231.87,89.42l-22.7,104a8,8,0,0,1-7.88,6.61H54.71a8,8,0,0,1-7.88-6.61l-22.7-104A8,8,0,0,1,38,82.76L80,128l40.74-91.35a8,8,0,0,1,14.52,0L176,128l42-45.24A8,8,0,0,1,231.87,89.42Z\" class=\"d\"/><path d=\"M230.9,73.6A15.85,15.85,0,0,0,212,77.39l-33.67,36.29-35.8-80.29a1,1,0,0,1,0-.1,16,16,0,0,0-29.06,0,1,1,0,0,1,0,.1l-35.8,80.29L44,77.39A16,16,0,0,0,16.25,90.81c0,.11,0,.21.07.32L39,195a16,16,0,0,0,15.72,13H201.29A16,16,0,0,0,217,195L239.68,91.13c0-.11,0-.21.07-.32A15.85,15.85,0,0,0,230.9,73.6ZM201.35,191.68l-.06.32H54.71l-.06-.32L32,88l.14.16,42,45.24a8,8,0,0,0,13.18-2.18L128,40l40.69,91.25a8,8,0,0,0,13.18,2.18l42-45.24L224,88Z\"/>",
    chart: "<path d=\"M208,40V208H152V40Z\" class=\"d\"/><path d=\"M224,200h-8V40a8,8,0,0,0-8-8H152a8,8,0,0,0-8,8V80H96a8,8,0,0,0-8,8v40H48a8,8,0,0,0-8,8v64H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16ZM160,48h40V200H160ZM104,96h40V200H104ZM56,144H88v56H56Z\"/>",
    people: "<path d=\"M168,144a40,40,0,1,1-40-40A40,40,0,0,1,168,144ZM64,56A32,32,0,1,0,96,88,32,32,0,0,0,64,56Zm128,0a32,32,0,1,0,32,32A32,32,0,0,0,192,56Z\" class=\"d\"/><path d=\"M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1,0-16,24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.85,8,57,57,0,0,0-98.15,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z\"/>",
    down: "<path d=\"M216,48V208H40V48A16,16,0,0,1,56,32H200A16,16,0,0,1,216,48Z\" class=\"d\"/><path d=\"M224,144v64a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V144a8,8,0,0,1,16,0v56H208V144a8,8,0,0,1,16,0Zm-101.66,5.66a8,8,0,0,0,11.32,0l40-40a8,8,0,0,0-11.32-11.32L136,124.69V32a8,8,0,0,0-16,0v92.69L93.66,98.34a8,8,0,0,0-11.32,11.32Z\"/>",
    shield: "<path d=\"M216,56v56c0,96-88,120-88,120S40,208,40,112V56a8,8,0,0,1,8-8H208A8,8,0,0,1,216,56Z\" class=\"d\"/><path d=\"M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z\"/>",
    play: "<path d=\"M208,48H48A16,16,0,0,0,32,64V176a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V64A16,16,0,0,0,208,48ZM112,152V88l48,32Z\" class=\"d\"/><path d=\"M208,40H48A24,24,0,0,0,24,64V176a24,24,0,0,0,24,24H208a24,24,0,0,0,24-24V64A24,24,0,0,0,208,40Zm8,136a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V64a8,8,0,0,1,8-8H208a8,8,0,0,1,8,8Zm-48,48a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,224Zm-3.56-110.66-48-32A8,8,0,0,0,104,88v64a8,8,0,0,0,12.44,6.66l48-32a8,8,0,0,0,0-13.32ZM120,137.05V103l25.58,17Z\"/>",
    tag: "<path d=\"M237.66,153,153,237.66a8,8,0,0,1-11.31,0L42.34,138.34A8,8,0,0,1,40,132.69V40h92.69a8,8,0,0,1,5.65,2.34l99.32,99.32A8,8,0,0,1,237.66,153Z\" class=\"d\"/><path d=\"M243.31,136,144,36.69A15.86,15.86,0,0,0,132.69,32H40a8,8,0,0,0-8,8v92.69A15.86,15.86,0,0,0,36.69,144L136,243.31a16,16,0,0,0,22.63,0l84.68-84.68a16,16,0,0,0,0-22.63Zm-96,96L48,132.69V48h84.69L232,147.31ZM96,84A12,12,0,1,1,84,72,12,12,0,0,1,96,84Z\"/>",
    wallet: "<path d=\"M224,80V192a8,8,0,0,1-8,8H56a16,16,0,0,1-16-16V56A16,16,0,0,0,56,72H216A8,8,0,0,1,224,80Z\" class=\"d\"/><path d=\"M216,64H56a8,8,0,0,1,0-16H192a8,8,0,0,0,0-16H56A24,24,0,0,0,32,56V184a24,24,0,0,0,24,24H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm0,128H56a8,8,0,0,1-8-8V78.63A23.84,23.84,0,0,0,56,80H216Zm-48-60a12,12,0,1,1,12,12A12,12,0,0,1,168,132Z\"/>",
    bank: "<path d=\"M232,96H24L128,32Z\" class=\"d\"/><path d=\"M24,104H48v64H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16H208V104h24a8,8,0,0,0,4.19-14.81l-104-64a8,8,0,0,0-8.38,0l-104,64A8,8,0,0,0,24,104Zm40,0H96v64H64Zm80,0v64H112V104Zm48,64H160V104h32ZM128,41.39,203.74,88H52.26ZM248,208a8,8,0,0,1-8,8H16a8,8,0,0,1,0-16H240A8,8,0,0,1,248,208Z\"/>",
    globe: "<path d=\"M213.09,172.48a96,96,0,0,1-80.41,51.41l3.17-16.44a8,8,0,0,0-2-6.95l-19.74-20.33a8,8,0,0,1-1.44-8.69l13.7-30.74a8,8,0,0,1,8.38-4.67l22.82,3.08a8.11,8.11,0,0,1,3.12,1.11ZM116.71,95,129,88.24a7.46,7.46,0,0,0,1.5-1.07l26.91-24.33A8,8,0,0,0,159,53l-10.5-18.81A96.62,96.62,0,0,0,128,32,95.61,95.61,0,0,0,67.78,53.23L56,81.08A8,8,0,0,0,55.88,87l11.5,30.67a8,8,0,0,0,5.81,5l2.69.58L89.2,100a8,8,0,0,1,6.94-4h16.71A7.9,7.9,0,0,0,116.71,95Z\" class=\"d\"/><path d=\"M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.62,87.62,0,0,1-6.4,32.94l-44.7-27.49a15.92,15.92,0,0,0-6.24-2.23l-22.82-3.08a16.11,16.11,0,0,0-16,7.86h-8.72l-3.8-7.86a15.91,15.91,0,0,0-11-8.67l-8-1.73L96.14,104h16.71a16.06,16.06,0,0,0,7.73-2l12.25-6.76a16.62,16.62,0,0,0,3-2.14l26.91-24.34A15.93,15.93,0,0,0,166,49.1l-.36-.65A88.11,88.11,0,0,1,216,128ZM143.31,41.34,152,56.9,125.09,81.24,112.85,88H96.14a16,16,0,0,0-13.88,8l-8.73,15.23L63.38,84.19,74.32,58.32a87.87,87.87,0,0,1,69-17ZM40,128a87.53,87.53,0,0,1,8.54-37.8l11.34,30.27a16,16,0,0,0,11.62,10l21.43,4.61L96.74,143a16.09,16.09,0,0,0,14.4,9h1.48l-7.23,16.23a16,16,0,0,0,2.86,17.37l.14.14L128,205.94l-1.94,10A88.11,88.11,0,0,1,40,128Zm102.58,86.78,1.13-5.81a16.09,16.09,0,0,0-4-13.9,1.85,1.85,0,0,1-.14-.14L120,174.74,133.7,144l22.82,3.08,45.72,28.12A88.18,88.18,0,0,1,142.58,214.78Z\"/>",
    check: "<path d=\"M232.49,80.49l-128,128a12,12,0,0,1-17,0l-56-56a12,12,0,1,1,17-17L96,183,215.51,63.51a12,12,0,0,1,17,17Z\"/>",
    up: "<path d=\"M216.49,168.49a12,12,0,0,1-17,0L128,97,56.49,168.49a12,12,0,0,1-17-17l80-80a12,12,0,0,1,17,0l80,80A12,12,0,0,1,216.49,168.49Z\"/>",
    dn: "<path d=\"M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z\"/>",
    user: "<path d=\"M192,96a64,64,0,1,1-64-64A64,64,0,0,1,192,96Z\" class=\"d\"/><path d=\"M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.56,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z\"/>",
    store: "<path d=\"M224,96v16a32,32,0,0,1-64,0V96H96v16a32,32,0,0,1-64,0V96L46.34,45.8A8,8,0,0,1,54,40H202a8,8,0,0,1,7.69,5.8Z\" class=\"d\"/><path d=\"M231.69,93.81,217.35,43.6A16.07,16.07,0,0,0,202,32H54A16.07,16.07,0,0,0,38.65,43.6L24.31,93.81A7.94,7.94,0,0,0,24,96v16a40,40,0,0,0,16,32v72a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V144a40,40,0,0,0,16-32V96A7.94,7.94,0,0,0,231.69,93.81ZM54,48H202l11.42,40H42.61Zm98,56v8a24,24,0,0,1-48,0v-8ZM51.06,132.2A24,24,0,0,1,40,112v-8H88v8a24,24,0,0,1-35.12,21.26A7.88,7.88,0,0,0,51.06,132.2ZM200,208H56V151.2a40.57,40.57,0,0,0,8,.8,40,40,0,0,0,32-16,40,40,0,0,0,64,0,40,40,0,0,0,32,16,40.57,40.57,0,0,0,8-.8Zm16-96a24,24,0,0,1-11.07,20.2,8.08,8.08,0,0,0-1.8,1.05A24,24,0,0,1,168,112v-8h48Z\"/>",
    bell: "<path d=\"M208,192H48a8,8,0,0,1-6.88-12C47.71,168.6,56,139.81,56,104a72,72,0,0,1,144,0c0,35.82,8.3,64.6,14.9,76A8,8,0,0,1,208,192Z\" class=\"d\"/><path d=\"M168,224a8,8,0,0,1-8,8H96a8,8,0,1,1,0-16h64A8,8,0,0,1,168,224Zm53.85-32A15.8,15.8,0,0,1,208,200H48a16,16,0,0,1-13.8-24.06C39.75,166.38,48,139.34,48,104a80,80,0,1,1,160,0c0,35.33,8.26,62.38,13.81,71.94A15.89,15.89,0,0,1,221.84,192ZM208,184c-7.73-13.27-16-43.95-16-80a64,64,0,1,0-128,0c0,36.06-8.28,66.74-16,80Z\"/>",
    cam: "<path d=\"M208,64H176L160,40H96L80,64H48A16,16,0,0,0,32,80V192a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V80A16,16,0,0,0,208,64ZM128,168a36,36,0,1,1,36-36A36,36,0,0,1,128,168Z\" class=\"d\"/><path d=\"M208,56H180.28L166.65,35.56A8,8,0,0,0,160,32H96a8,8,0,0,0-6.65,3.56L75.71,56H48A24,24,0,0,0,24,80V192a24,24,0,0,0,24,24H208a24,24,0,0,0,24-24V80A24,24,0,0,0,208,56Zm8,136a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H80a8,8,0,0,0,6.66-3.56L100.28,48h55.43l13.63,20.44A8,8,0,0,0,176,72h32a8,8,0,0,1,8,8ZM128,88a44,44,0,1,0,44,44A44.05,44.05,0,0,0,128,88Zm0,72a28,28,0,1,1,28-28A28,28,0,0,1,128,160Z\"/>",
    arrow: "<path d=\"M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z\"/>",
    trend: "<path d=\"M232,56v64L168,56Z\" class=\"d\"/><path d=\"M232,48H168a8,8,0,0,0-5.66,13.66L188.69,88,136,140.69l-34.34-34.35a8,8,0,0,0-11.32,0l-72,72a8,8,0,0,0,11.32,11.32L96,123.31l34.34,34.35a8,8,0,0,0,11.32,0L200,99.31l26.34,26.35A8,8,0,0,0,240,120V56A8,8,0,0,0,232,48Zm-8,52.69L187.31,64H224Z\"/>",
    target: "<path d=\"M176,128a48,48,0,1,1-48-48A48,48,0,0,1,176,128Z\" class=\"d\"/><path d=\"M221.87,83.16A104.1,104.1,0,1,1,195.67,49l22.67-22.68a8,8,0,0,1,11.32,11.32l-96,96a8,8,0,0,1-11.32-11.32l27.72-27.72a40,40,0,1,0,17.87,31.09,8,8,0,1,1,16-.9,56,56,0,1,1-22.38-41.65L184.3,60.39a87.88,87.88,0,1,0,23.13,29.67,8,8,0,0,1,14.44-6.9Z\"/>",
    copy: "<path d=\"M216,40V168H168V88H88V40Z\" class=\"d\"/><path d=\"M216,32H88a8,8,0,0,0-8,8V80H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H168a8,8,0,0,0,8-8V176h40a8,8,0,0,0,8-8V40A8,8,0,0,0,216,32ZM160,208H48V96H160Zm48-48H176V88a8,8,0,0,0-8-8H96V48H208Z\"/>",
    filter: "<path d=\"M232,56V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56Z\" class=\"d\"/><path d=\"M200,136a8,8,0,0,1-8,8H64a8,8,0,0,1,0-16H192A8,8,0,0,1,200,136Zm32-56H24a8,8,0,0,0,0,16H232a8,8,0,0,0,0-16Zm-80,96H104a8,8,0,0,0,0,16h48a8,8,0,0,0,0-16Z\"/>",
    eye: "<path d=\"M128,56C48,56,16,128,16,128s32,72,112,72,112-72,112-72S208,56,128,56Zm0,112a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z\" class=\"d\"/><path d=\"M247.31,124.76c-.35-.79-8.82-19.58-27.65-38.41C194.57,61.26,162.88,48,128,48S61.43,61.26,36.34,86.35C17.51,105.18,9,124,8.69,124.76a8,8,0,0,0,0,6.5c.35.79,8.82,19.57,27.65,38.4C61.43,194.74,93.12,208,128,208s66.57-13.26,91.66-38.34c18.83-18.83,27.3-37.61,27.65-38.4A8,8,0,0,0,247.31,124.76ZM128,192c-30.78,0-57.67-11.19-79.93-33.25A133.47,133.47,0,0,1,25,128,133.33,133.33,0,0,1,48.07,97.25C70.33,75.19,97.22,64,128,64s57.67,11.19,79.93,33.25A133.46,133.46,0,0,1,231.05,128C223.84,141.46,192.43,192,128,192Zm0-112a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Z\"/>",
    clock: "<path d=\"M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z\" class=\"d\"/><path d=\"M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm64-88a8,8,0,0,1-8,8H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48A8,8,0,0,1,192,128Z\"/>",
    x: "<path d=\"M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z\"/>",
    power: "<path d=\"M216,128a88,88,0,1,1-88-88A88,88,0,0,1,216,128Z\" class=\"d\"/><path d=\"M120,128V48a8,8,0,0,1,16,0v80a8,8,0,0,1-16,0Zm60.37-78.7a8,8,0,0,0-8.74,13.4C194.74,77.77,208,101.57,208,128a80,80,0,0,1-160,0c0-26.43,13.26-50.23,36.37-65.3a8,8,0,0,0-8.74-13.4C47.9,67.38,32,96.06,32,128a96,96,0,0,0,192,0C224,96.06,208.1,67.38,180.37,49.3Z\"/>",
    spark: "<path d=\"M194.82,151.43l-55.09,20.3-20.3,55.09a7.92,7.92,0,0,1-14.86,0l-20.3-55.09-55.09-20.3a7.92,7.92,0,0,1,0-14.86l55.09-20.3,20.3-55.09a7.92,7.92,0,0,1,14.86,0l20.3,55.09,55.09,20.3A7.92,7.92,0,0,1,194.82,151.43Z\" class=\"d\"/><path d=\"M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z\"/>",
    mega: "<path d=\"M144,69.09V170.91L50.24,199.67A8,8,0,0,1,40,192V48a8,8,0,0,1,10.24-7.67Z\" class=\"d\"/><path d=\"M228.54,86.66l-176.06-54A16,16,0,0,0,32,48V192a16,16,0,0,0,16,16,16,16,0,0,0,4.52-.65L136,181.73V192a16,16,0,0,0,16,16h32a16,16,0,0,0,16-16v-29.9l28.54-8.75A16.09,16.09,0,0,0,240,138V102A16.09,16.09,0,0,0,228.54,86.66ZM136,165,48,192V48l88,27Zm48,27H152V176.82L184,167Zm40-54-.11,0L152,160.08V79.92l71.89,22,.11,0v36Z\"/>",
    coin: "<path d=\"M240,132c0,19.88-35.82,36-80,36-19.6,0-37.56-3.17-51.47-8.44h0C146.76,156.85,176,142,176,124V96.72h0C212.52,100.06,240,114.58,240,132ZM176,84c0-19.88-35.82-36-80-36S16,64.12,16,84s35.82,36,80,36S176,103.88,176,84Z\" class=\"d\"/><path d=\"M184,89.57V84c0-25.08-37.83-44-88-44S8,58.92,8,84v40c0,20.89,26.25,37.49,64,42.46V172c0,25.08,37.83,44,88,44s88-18.92,88-44V132C248,111.3,222.58,94.68,184,89.57ZM232,132c0,13.22-30.79,28-72,28-3.73,0-7.43-.13-11.08-.37C170.49,151.77,184,139,184,124V105.74C213.87,110.19,232,122.27,232,132ZM72,150.25V126.46A183.74,183.74,0,0,0,96,128a183.74,183.74,0,0,0,24-1.54v23.79A163,163,0,0,1,96,152,163,163,0,0,1,72,150.25Zm96-40.32V124c0,8.39-12.41,17.4-32,22.87V123.5C148.91,120.37,159.84,115.71,168,109.93ZM96,56c41.21,0,72,14.78,72,28s-30.79,28-72,28S24,97.22,24,84,54.79,56,96,56ZM24,124V109.93c8.16,5.78,19.09,10.44,32,13.57v23.37C36.41,141.4,24,132.39,24,124Zm64,48v-4.17c2.63.1,5.29.17,8,.17,3.88,0,7.67-.13,11.39-.35A121.92,121.92,0,0,0,120,171.41v23.46C100.41,189.4,88,180.39,88,172Zm48,26.25V174.4a179.48,179.48,0,0,0,24,1.6,183.74,183.74,0,0,0,24-1.54v23.79a165.45,165.45,0,0,1-48,0Zm64-3.38V171.5c12.91-3.13,23.84-7.79,32-13.57V172C232,180.39,219.59,189.4,200,194.87Z\"/>",
    pin: "<path d=\"M128,24a80,80,0,0,0-80,80c0,72,80,128,80,128s80-56,80-128A80,80,0,0,0,128,24Zm0,112a32,32,0,1,1,32-32A32,32,0,0,1,128,136Z\" class=\"d\"/><path d=\"M128,64a40,40,0,1,0,40,40A40,40,0,0,0,128,64Zm0,64a24,24,0,1,1,24-24A24,24,0,0,1,128,128Zm0-112a88.1,88.1,0,0,0-88,88c0,31.4,14.51,64.68,42,96.25a254.19,254.19,0,0,0,41.45,38.3,8,8,0,0,0,9.18,0A254.19,254.19,0,0,0,174,200.25c27.45-31.57,42-64.85,42-96.25A88.1,88.1,0,0,0,128,16Zm0,206c-16.53-13-72-60.75-72-118a72,72,0,0,1,144,0C200,161.23,144.53,209,128,222Z\"/>",
    pause: "<path d=\"M208,48V208a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8h40A8,8,0,0,1,208,48ZM96,40H56a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8H96a8,8,0,0,0,8-8V48A8,8,0,0,0,96,40Z\" class=\"d\"/><path d=\"M200,32H160a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm0,176H160V48h40ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Zm0,176H56V48H96Z\"/>",
    edit: "<path d=\"M221.66,90.34,192,120,136,64l29.66-29.66a8,8,0,0,1,11.31,0L221.66,79A8,8,0,0,1,221.66,90.34Z\" class=\"d\"/><path d=\"M227.31,73.37,182.63,28.68a16,16,0,0,0-22.63,0L36.69,152A15.86,15.86,0,0,0,32,163.31V208a16,16,0,0,0,16,16H92.69A15.86,15.86,0,0,0,104,219.31L227.31,96a16,16,0,0,0,0-22.63ZM92.69,208H48V163.31l88-88L180.69,120ZM192,108.68,147.31,64l24-24L216,84.68Z\"/>",
  };

  const ic = (k) => `<svg class="i ph" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${P[k] || ""}</svg>`;

  // Escala do desenho de computador: numa janela de computador estreita (por ex. com o
  // painel lateral do navegador aberto) o painel encolhe por inteiro em vez de mudar de forma.
  const FIT_W = 1320;
  const Z = () => parseFloat(document.documentElement.style.zoom) || 1;
  function fit() {
    const w = innerWidth, fine = matchMedia("(pointer: fine)").matches;
    const r = w / FIT_W, z = fine && !document.querySelector(".auth") && w > 640 && r < .97 ? Math.max(.5, r) : 1;
    document.documentElement.style.zoom = z === 1 ? "" : z.toFixed(4);
    document.documentElement.classList.toggle("fit", z !== 1);
  }
  fit(); addEventListener("resize", fit);

  // Cartões do saldo: tocar num cartão de trás trá-lo para a frente
  document.addEventListener("click", (e) => {
    const c = e.target.closest(".wstack .bcard");
    if (!c) return;
    const cur = Number(c.dataset.pos);
    if (cur === 0) return;
    const stack = c.parentNode;
    stack.querySelectorAll(".bcard").forEach((x) => { const p = Number(x.dataset.pos); if (p < cur) x.dataset.pos = p + 1; });
    c.dataset.pos = 0;
  });

  // Chip EMV e símbolo sem contacto dos cartões do saldo
  const EMV = `<svg viewBox="0 0 50 38" aria-hidden="true"><defs><linearGradient id="emvG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3C9"/><stop offset=".45" stop-color="#E2B04A"/><stop offset=".75" stop-color="#B98522"/><stop offset="1" stop-color="#F3D27D"/></linearGradient></defs><rect x=".6" y=".6" width="48.8" height="36.8" rx="7" fill="url(#emvG)" stroke="#6E4A10" stroke-opacity=".55" stroke-width="1.2"/><g fill="none" stroke="#6B4510" stroke-opacity=".55" stroke-width="1.1"><path d="M0 12.5h15M0 25.5h15M35 12.5h15M35 25.5h15M15 0v38M35 0v38M25 0v7M25 31v7"/><rect x="15" y="7" width="20" height="24" rx="4.5"/></g></svg>`;
  const NFC = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6.5 8.5a5 5 0 0 1 0 7"/><path d="M10 6a9 9 0 0 1 0 12"/><path d="M13.5 3.5a13 13 0 0 1 0 17"/></svg>`;

  // [rota, nome, ícone, grupo]
  const NAV_ALL = [
    ["painel", "Painel", "dash", "Vender"], ["vendas", "Vendas", "sales", "Vender"], ["recuperacao", "Recuperação", "rec", "Vender"], ["financeiro", "Financeiro", "wallet", "Vender"],
    ["produtos", "Produtos", "prod", "Produtos"], ["conteudo", "Área de membros", "play", "Produtos"], ["checkouts", "Checkouts", "cart", "Produtos"], ["quiz", "Quiz", "quiz", "Produtos"],
    ["mercado", "Mercado", "store", "Crescer"], ["afiliados", "Afiliados", "people", "Crescer"], ["campanhas", "Campanhas", "target", "Crescer"], ["integracoes", "Integrações", "hook", "Crescer"], ["jornada", "Jornada", "crown", "Crescer"],
    ["definicoes", "Definições", "gear", "Conta"], ["plataforma", "Plataforma", "globe", "Conta"],
  ];
  let NAV = NAV_ALL.filter((n) => n[0] !== "plataforma");
  const TABS = ["painel", "vendas", "produtos", "financeiro"];
  let reviewCount = 0, platReview = 0;
  let cache = {};
  let ME = null; // { producer, onboarding, platform }
  const firstName = () => ((ME && ME.producer && ME.producer.name) || "").split(" ")[0];
  // Fotografia de perfil (ou iniciais, se não houver)
  const avatar = (p, cls = "") => p && p.avatar_url
    ? `<span class="av ${cls}"><img class="avimg" src="${esc(p.avatar_url)}" alt=""></span>`
    : `<span class="av ${cls}">${esc(initials((p && p.name) || "?"))}</span>`;

  // ---------- Entrar ----------
  // Página calma: nada muda sozinho e o que já foi escrito nunca se perde.
  function showLogin() {
    // Os pedidos em segundo plano também chegam aqui quando a sessão acaba: não voltar a desenhar o formulário
    if (document.querySelector(".auth")) return;
    document.querySelectorAll(".modal-bg,.sheet-bg").forEach((n) => n.remove());
    root.innerHTML = `
      <div class="auth">
        <aside class="auth-art">
          <img class="auth-logo" src="/midas/logo-dark.svg" alt="MidasPay">
          <img class="hand" src="/midas/hand.webp" alt="">
          <div><h2>Tudo o que tocas vira venda.</h2>
            <ul><li>${ic("check")}Checkout em Kwanzas, por referência Multicaixa</li><li>${ic("check")}Área de membros, afiliados e quizzes</li><li>${ic("check")}Sem mensalidade: só pagas quando vendes</li></ul></div>
        </aside>
        <main class="auth-main">
          <a href="/" aria-label="Página inicial da MidasPay"><img class="auth-logo" src="/midas/logo-dark.svg" alt="MidasPay"></a>
          <form class="auth-form" id="loginForm" novalidate></form>
          <footer class="auth-foot"><a href="/">Sobre a MidasPay</a><a href="/termos">Termos</a><a href="/privacidade">Privacidade</a></footer>
        </main>
      </div>`;
    fit();
    const lf = document.getElementById("loginForm");
    const F = (label, name, attrs, hint = "") => `<label class="f"><span>${label}</span><input class="in" name="${name}" ${attrs}>${hint ? `<small>${hint}</small>` : ""}</label>`;
    const PW = (label, name, ac, hint = "") => `<label class="f"><span>${label}</span><span class="auth-pw"><input class="in" type="password" name="${name}" autocomplete="${ac}"><button type="button" data-eye aria-label="Mostrar a palavra-passe">Mostrar</button></span>${hint ? `<small>${hint}</small>` : ""}</label>`;
    const ERR = `<div class="auth-err" id="loginErr" role="alert"></div>`;
    const el = (n) => lf.elements[n], val = (n) => (el(n) ? el(n).value.trim() : "");
    let keepMail = "";
    // Desenha uma das quatro vistas e trata do envio (botão, erro e foco) sempre da mesma forma
    function draw(title, lead, body, btn, busy, submit) {
      keepMail = val("email") || keepMail;
      lf.innerHTML = `<h1>${title}</h1><p class="lead">${lead}</p>${body.replace("{err}", ERR + `<button class="btn gold" type="submit">${btn}</button>`)}`;
      if (el("email") && keepMail) el("email").value = keepMail;
      lf.onsubmit = async (e) => {
        e.preventDefault();
        const err = lf.querySelector("#loginErr"), b = lf.querySelector('button[type="submit"]');
        err.textContent = "";
        const miss = (n, t) => { err.textContent = t; el(n).focus(); return true; };
        b.disabled = true; b.textContent = busy;
        try { if (!(await submit(miss))) return; } catch (x) { err.textContent = x.message; }
        if (b.isConnected) { b.disabled = false; b.textContent = btn; }
      };
      lf.querySelectorAll("[data-eye]").forEach((b) => (b.onclick = () => { const i = b.previousElementSibling, on = i.type === "password"; i.type = on ? "text" : "password"; b.textContent = on ? "Esconder" : "Mostrar"; b.setAttribute("aria-label", on ? "Esconder a palavra-passe" : "Mostrar a palavra-passe"); }));
      lf.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { history.replaceState(null, "", "/midas" + (b.dataset.v === "signup" ? "?criar=1" : "")); V[b.dataset.v](); }));
      updateInstallButtons();
      if (matchMedia("(pointer: fine)").matches) { const f = [...lf.querySelectorAll("input")].find((i) => !i.value); if (f) f.focus(); }
    }
    const lnk = (v, t) => `<button type="button" class="auth-lnk" data-v="${v}">${t}</button>`;
    const V = {
      login: () => draw("Entrar na tua conta", "Vê as tuas vendas, produtos e saldo.",
        F("E-mail", "email", 'type="email" autocomplete="username" inputmode="email"') + PW("Palavra-passe", "password", "current-password") + `<div class="auth-r">${lnk("forgot", "Esqueci-me da palavra-passe")}</div>{err}
          <p class="auth-alt">Ainda não tens conta? ${lnk("signup", "Criar conta grátis")}</p><button type="button" class="install-btn" data-act="install" hidden>${ic("down")} Instalar a app MidasPay</button>`,
        "Entrar", "A entrar…", async (miss) => {
          if (!el("password").value) return miss("password", "Escreve a tua palavra-passe.");
          await api("login", { email: val("email"), password: el("password").value }); await boot();
        }),
      signup: () => draw("Criar conta", "Começa a vender cursos, e-books e mentorias. Sem mensalidade.",
        F("Nome e apelido", "name", 'autocomplete="name"') + F("Marca ou negócio", "business_name", 'autocomplete="organization" placeholder="Opcional"') + F("E-mail", "email", 'type="email" autocomplete="email" inputmode="email"') + F("WhatsApp", "phone", 'type="tel" autocomplete="tel-national" inputmode="numeric" placeholder="923 000 000"') + PW("Palavra-passe", "password", "new-password", "8 ou mais caracteres.") + `{err}
          <p class="tos">Ao criar conta aceitas os <a href="/termos" target="_blank" rel="noopener">termos</a> e a <a href="/privacidade" target="_blank" rel="noopener">política de privacidade</a>.</p><p class="auth-alt">Já tens conta? ${lnk("login", "Entrar")}</p>`,
        "Criar a minha conta", "A criar a conta…", async (miss) => {
          if (!/\S+\s+\S+/.test(val("name"))) return miss("name", "Escreve o teu nome e apelido.");
          if (!val("email")) return miss("email", "Escreve o teu e-mail.");
          if (el("password").value.length < 8) return miss("password", "A palavra-passe precisa de pelo menos 8 caracteres.");
          await api("register", { name: val("name"), business_name: val("business_name"), email: val("email"), phone: val("phone"), password: el("password").value });
          history.replaceState(null, "", "/midas#/painel"); await boot(); toast("Conta criada. Bem-vindo à MidasPay");
        }),
      forgot: () => draw("Recuperar a palavra-passe", "Escreve o e-mail da tua conta e enviamos-te um link para criares uma nova.",
        F("E-mail da conta", "email", 'type="email" autocomplete="email" inputmode="email"') + `{err}<p class="auth-alt">${lnk("login", "Voltar a entrar")}</p>`,
        "Enviar link", "A enviar…", async () => {
          const r = await api("reset_request", { email: val("email") });
          lf.innerHTML = `<h1>Vê o teu e-mail</h1><p class="lead">Enviámos o link para <b>${esc(r.to)}</b>. Vale durante 30 minutos. Se não chegar, vê a pasta de spam.</p>${lnk("login", "Voltar a entrar")}`;
          lf.querySelector("[data-v]").onclick = V.login;
        }),
      reset: () => draw("Nova palavra-passe", "Usa 10 ou mais caracteres, com maiúsculas, números ou símbolos.",
        PW("Nova palavra-passe", "p1", "new-password") + PW("Repete a palavra-passe", "p2", "new-password") + `{err}<p class="auth-alt">${lnk("login", "Voltar a entrar")}</p>`,
        "Guardar e entrar", "A guardar…", async (miss) => {
          if (el("p1").value !== el("p2").value) return miss("p2", "As duas palavras-passe não são iguais.");
          await api("reset_confirm", { token: resetToken, password: el("p1").value });
          history.replaceState(null, "", "/midas"); await boot(); toast("Palavra-passe nova guardada");
        }),
    };
    const sp = new URLSearchParams(location.search), resetToken = sp.get("reset");
    if (resetToken) V.reset(); else if (sp.has("criar") || location.hash === "#criar") V.signup(); else V.login();
  }

  // ---------- Estrutura ----------
  function shell() {
    root.innerHTML = `
      <aside class="side">
        <div class="brand"><img class="b-full" src="/midas/logo-dark.svg" alt="MidasPay"><img class="b-emb" src="/midas/emblem.webp" alt="MidasPay"></div>
        <a class="who" href="#/definicoes" id="who"></a>
        <nav class="nav" id="nav"></nav>
        <a class="jmini" href="#/jornada" id="jminiSide"></a>
        <button class="out" data-act="logout">Sair</button>
      </aside>
      <main class="main">
        <header class="tbar">
          <label class="tb-search">${ic("search")}<input id="gsearch" type="search" placeholder="Procurar vendas por cliente, telefone ou n.º do pedido…" aria-label="Procurar vendas" autocomplete="off"><kbd>/</kbd></label>
          <div class="tb-r">
            <button class="tb-ic" data-act="reload" title="Atualizar" aria-label="Atualizar">${ic("rec")}</button>
            <a class="tb-ic" href="#/vendas" id="tbBell" title="Vendas por confirmar" aria-label="Vendas por confirmar">${ic("bell")}</a>
            <button class="tb-ic gold" data-act="newProduct" title="Novo produto" aria-label="Novo produto">${ic("plus")}</button>
            <button class="tb-me" data-act="meMenu" id="tbMe" aria-haspopup="menu" aria-label="A minha conta"></button>
          </div>
        </header>
        <div class="mtop"><img src="/midas/logo-dark.svg" alt="MidasPay"><button data-act="meMenu" id="mtopMe" aria-label="A minha conta" style="padding:0"></button></div>
        <div id="view"></div>
      </main>
      <a class="jstrip" href="#/jornada" id="jminiMob" aria-label="A tua jornada"></a>
      <nav class="tabbar" id="tabbar"></nav>`;
    fit();
    paintNav();
    loadJourney();
    const gs = document.getElementById("gsearch");
    gs.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { orderQuery = gs.value.trim(); orderFilter = ""; if (location.hash.startsWith("#/vendas")) route(); else location.hash = "#/vendas"; }
      if (e.key === "Escape") gs.blur();
    });
    if (!shell._keys) {
      shell._keys = true;
      document.addEventListener("keydown", (e) => {
        if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector(".modal-bg")) { const g = document.getElementById("gsearch"); if (g) { e.preventDefault(); g.focus(); } }
      });
    }
  }

  // Menu da conta (foto, definições, sair)
  function meMenu(anchor) {
    document.querySelectorAll(".menu").forEach((m) => m.remove());
    const p = ME.producer;
    const m = document.createElement("div");
    m.className = "menu"; m.setAttribute("role", "menu");
    m.innerHTML = `<div class="mh">${avatar(p)}<div style="min-width:0"><b>${esc(p.name)}</b><span>${esc(p.email)}</span></div></div>
      <button data-act="avatarPick" role="menuitem">${ic("cam")} ${p.avatar_url ? "Mudar foto de perfil" : "Pôr foto de perfil"}</button>
      <a href="#/definicoes" role="menuitem">${ic("gear")} Definições da conta</a>
      <a href="#/financeiro" role="menuitem">${ic("wallet")} Financeiro</a>
      <a href="/" target="_blank" rel="noopener" role="menuitem">${ic("open")} Página da MidasPay</a>
      <hr><button data-act="logout" role="menuitem">${ic("out")} Terminar sessão</button>`;
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const z = Z(), mw = m.offsetWidth * z;
    m.style.top = (r.bottom + 8) / z + "px";
    m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.right - mw)) / z + "px";
    setTimeout(() => {
      const off = (e) => { if (!m.contains(e.target) || e.target.closest("a,button")) { setTimeout(() => m.remove(), 0); document.removeEventListener("click", off, true); } };
      document.addEventListener("click", off, true);
    });
  }

  // Foto de perfil: recorta ao centro, reduz para 400×400 e envia
  function pickAvatar() {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      if (f.size > 15e6) return toast("A imagem é demasiado grande (máx. 15 MB).", true);
      try {
        const url = URL.createObjectURL(f);
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
        const side = Math.min(img.naturalWidth, img.naturalHeight), sz = 400;
        const cv = document.createElement("canvas"); cv.width = cv.height = sz;
        cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, sz, sz);
        URL.revokeObjectURL(url);
        const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.88));
        toast("A carregar a foto…");
        const r = await fetch("/api/admin?a=upload", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob, credentials: "same-origin" });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || "Falhou o envio.");
        ME.producer = await api("avatar_save", { avatar_url: j.url });
        paintNav(); toast("Foto de perfil atualizada ✓");
        if ((location.hash || "").startsWith("#/definicoes") || (location.hash || "#/painel").startsWith("#/painel") || !location.hash) route();
      } catch (x) { toast(x.message || "Não foi possível ler a imagem.", true); }
    };
    inp.click();
  }

  // ---------- Jornada de Midas (barra global + celebrações) ----------
  let journey = null;
  async function loadJourney(celebrate = true) {
    try { journey = await api("journey"); } catch (_) { return; }
    paintJourney();
    if (celebrate) checkMilestones();
  }
  function paintJourney() {
    if (!journey) return;
    const S = window.MidasStory, p = S.progress(journey.total);
    const pct = Math.round(p.pct * 100);
    const label = p.next ? `Rumo a ${p.next.name}` : "Lenda do Pactolo alcançada";
    const side = document.getElementById("jminiSide"), mob = document.getElementById("jminiMob");
    if (side) side.innerHTML = `<span class="jm-k">${ic("crown")} ${esc(label)}</span><span class="jm-bar"><i style="width:${p.next ? pct : 100}%"></i></span><span class="jm-v">${kz(journey.total)}${p.next ? ` <em>/ ${p.next.short}</em>` : ""}</span>`;
    if (mob) mob.innerHTML = `<span class="js-bar"><i style="width:${p.next ? pct : 100}%"></i></span><span class="js-t">${p.next ? `${pct}% · ${esc(p.next.name)} · faltam ${kz(p.remaining)}` : "És lenda: 25 milhões alcançados"}</span>`;
  }
  function checkMilestones() {
    const S = window.MidasStory;
    const reached = S.MILESTONES.filter((m) => journey.total >= m.value);
    const fresh = reached.filter((m) => !journey.seen.includes(m.id));
    if (!fresh.length) return;
    const m = fresh[fresh.length - 1];
    celebrate(m);
    api("journey_seen", { ids: reached.map((x) => x.id) }).catch(() => {});
    journey.seen = reached.map((x) => x.id);
  }
  function celebrate(m) {
    const S = window.MidasStory;
    const bg = document.createElement("div");
    bg.className = "celebrate";
    bg.innerHTML = `<div class="cel-rays"></div><div class="cel-box" role="dialog" aria-label="${esc(m.name)}">
      <p class="cel-ch">${esc(m.ch)} desbloqueado</p>
      <div class="cel-plaque">${S.plaque(m, { owner: (cache.settings && cache.settings.business_name) || "", uid: "cel" })}</div>
      <h2>${esc(m.name)}</h2>
      <p class="cel-story">${esc(m.story)}</p>
      <div class="row" style="justify-content:center"><button class="btn sm" data-dl="${m.id}">${ic("down")} Guardar a placa</button><button class="btn gold" data-act="celClose">Continuar a jornada</button></div>
    </div>`;
    document.body.appendChild(bg);
    coinBurst(innerWidth / 2, innerHeight / 2, 34);
    bg.addEventListener("click", (e) => { if (e.target.closest('[data-act="celClose"]')) bg.remove(); });
  }
  function coinBurst(x, y, n = 16) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < n; i++) {
      const c = document.createElement("span");
      c.className = "coin-fx";
      const ang = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 180;
      c.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist - 120}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 120}ms`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 1500);
    }
  }
  async function downloadPlaque(id) {
    const S = window.MidasStory, m = S.MILESTONES.find((x) => x.id === id);
    const svg = S.plaque(m, { owner: (cache.settings && cache.settings.business_name) || "", uid: "dl" });
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await new Promise((r, j) => { img.onload = r; img.onerror = j; });
    const cv = document.createElement("canvas"); cv.width = 1200; cv.height = 1600;
    cv.getContext("2d").drawImage(img, 0, 0, 1200, 1600);
    const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = `midas-${m.id}.png`; a.click();
  }
  function paintNav() {
    const cur = (location.hash.slice(2).split("/")[0]) || "painel";
    const nav = document.getElementById("nav");
    if (!nav) return;
    let lastG = "";
    nav.innerHTML = NAV.map(([k, l, i, g]) => {
      const head = g !== lastG ? `<span class="grp">${g}</span>` : ""; lastG = g;
      const badge = k === "vendas" && reviewCount ? reviewCount : k === "plataforma" && platReview ? platReview : 0;
      return `${head}<a href="#/${k}" class="${cur === k ? "on" : ""}" data-tip="${l}" aria-label="${l}">${ic(i)}<span class="nl">${l}</span>${badge ? `<span class="badge">${badge}</span>` : ""}</a>`;
    }).join("");
    const who = document.getElementById("who");
    if (who && ME) who.innerHTML = `${avatar(ME.producer, "sm")}<span><b>${esc(ME.producer.business_name || ME.producer.name)}</b><small>${ME.producer.owner ? "Administração MidasPay" : esc(ME.producer.email)}</small></span>`;
    const tm = document.getElementById("tbMe"), mm = document.getElementById("mtopMe"), bell = document.getElementById("tbBell");
    if (tm && ME) tm.innerHTML = `${avatar(ME.producer)}<span class="tm-t"><b>${esc(ME.producer.name)}</b><small>${esc(ME.producer.email)}</small></span>${ic("dn")}`;
    if (mm && ME) mm.innerHTML = avatar(ME.producer, "sm");
    if (bell) { const n = reviewCount + platReview; bell.innerHTML = ic("bell") + (n ? `<i>${n}</i>` : ""); bell.href = platReview && !reviewCount ? "#/plataforma/confirmar" : "#/vendas"; }
    document.getElementById("tabbar").innerHTML = TABS.map((k) => {
      const [, l, i] = NAV.find((n) => n[0] === k);
      return `<a href="#/${k}" class="${cur === k ? "on" : ""}">${ic(i)}${l}${k === "vendas" && reviewCount ? `<span class="dot">${reviewCount}</span>` : ""}</a>`;
    }).join("") + `<button data-act="more" class="${TABS.includes(cur) ? "" : "on"}">${ic("more")}Mais</button>`;
  }
  const view = () => document.getElementById("view");
  const top = (title, sub, right = "") => `<div class="top"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${right}</div>`;

  async function refreshBadge() {
    try {
      const s = await api("orders", undefined, "&status=review"); reviewCount = (s.counts && s.counts.review) || 0;
      if (ME && ME.producer.owner) { const a = await api("orders", undefined, "&status=review&scope=all"); platReview = Math.max(0, ((a.counts && a.counts.review) || 0) - reviewCount); }
      paintNav();
    } catch (_) {}
  }

  // ---------- Movimento ("toque de Midas": responde a ações e destaca o número principal) ----------
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const motionSeen = new Set();
  function countUp(el) {
    const m = el.textContent.trim().match(/^(-?)([\d.]+)( Kz)$/); if (!m) return;
    const end = Number(m[2].replace(/\./g, "")) * (m[1] ? -1 : 1); if (!end) return;
    const t0 = performance.now(), D = 850;
    el.style.minWidth = el.offsetWidth + "px";
    const step = (t) => { const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = kz(Math.round(end * e)); if (p < 1) requestAnimationFrame(step); else el.style.minWidth = ""; };
    requestAnimationFrame(step);
  }
  function motionIn() {
    const v = view(); if (!v || calm()) return;
    v.classList.remove("enter"); void v.offsetWidth; v.classList.add("enter");
    const key = location.hash.split("/")[1] || "painel";
    if (motionSeen.has(key)) return;
    motionSeen.add(key);
    v.querySelectorAll(".cp-main strong,.balcard .v,.cc-v strong,.hero .foil").forEach(countUp);
    v.querySelectorAll(".cchart,.ach,.cfun,.funnel,.hours,.brk,.ob-bar,.tprod,.mk-grid").forEach((e) => e.classList.add("grow"));
  }
  const SKEL = `<div class="skel" aria-busy="true" aria-label="A carregar"><i class="s-h"></i><i class="s-p"></i><div class="s-g"><i></i><i></i><i></i><i></i></div><i class="s-b"></i></div>`;

  // ---------- Rotas ----------
  async function route() {
    const [page, arg] = location.hash.slice(2).split("/");
    paintNav();
    document.querySelectorAll(".sheet-bg").forEach((n) => n.remove());
    const v = view();
    if (!v) return;
    v.innerHTML = SKEL;
    try {
      switch (page || "painel") {
        case "painel": await pageDash(); break;
        case "vendas": await pageOrders(arg); break;
        case "recuperacao": await pageRecovery(); break;
        case "produtos": await pageProducts(arg); break;
        case "checkouts": await pageCheckouts(); break;
        case "rastreamento": location.replace("#/integracoes/meta"); return;
        case "integracoes": await pageIntegrations(arg); break;
        case "campanhas": await pageCampaigns(); break;
        case "webhooks": location.replace("#/integracoes/webhooks"); return;
        case "definicoes": await pageSettings(); break;
        case "jornada": await pageJourney(); break;
        case "afiliados": await pageAffiliates(); break;
        case "mercado": await pageMarket(); break;
        case "conteudo": await pageContent(arg); break;
        case "cupoes": location.replace("#/produtos/cupoes"); return;
        case "quiz": await quizPages.page(arg); break;
        case "financeiro": await pageFinance(); break;
        case "plataforma": if (ME && ME.producer.owner) { await pagePlatform(arg); break; } location.hash = "#/painel"; break;
        default: location.hash = "#/painel";
      }
    } catch (x) {
      if (document.getElementById("view")) v.innerHTML = `<div class="card empty"><b>Não foi possível carregar</b>${esc(x.message)}</div>`;
    }
    window.scrollTo(0, 0);
    motionIn();
  }

  // ---------- Painel ----------
  let period = 30;
  const ORACLE = [
    "O rio não para: cada referência gerada é ouro a caminho.",
    "Midas não esperou pelo ouro. Tocou. Hoje, toca no teu próximo cliente.",
    "Um comprovativo por confirmar é ouro parado. Confirma e deixa-o correr.",
    "Os que ficaram a meio também são ouro: a Recuperação está à tua espera.",
    "Cada venda é um toque. Cada toque, um passo para a próxima placa.",
    "O Pactolo começou como um fio de água. Hoje corre sobre areias de ouro.",
    "Reis não contam moedas. Contam clientes satisfeitos.",
  ];
  function greeting() {
    const h = new Date().getHours();
    const n = firstName() || "Midas";
    return h < 5 ? `Ainda acordado, ${n}?` : h < 12 ? `Bom dia, ${n}.` : h < 19 ? `Boa tarde, ${n}.` : `Boa noite, ${n}.`;
  }
  let dashMetric = "revenue";
  function delta(cur, prev) {
    if (!prev && !cur) return `<span class="delta flat">—</span>`;
    if (!prev) return `<span class="delta up">Novo</span>`;
    const d = Math.round(((cur - prev) / prev) * 100);
    return d === 0 ? `<span class="delta flat">0%</span>` : `<span class="delta ${d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d)}%</span>`;
  }
  // Curva suave (Catmull-Rom → Bézier)
  function smooth(pts, lo = -Infinity, hi = Infinity) {
    const cl = (v) => Math.max(lo, Math.min(hi, v));
    if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      // Pontos de controlo presos à altura dos vizinhos: a curva nunca passa abaixo do zero nem acima do pico
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, cl(Math.max(Math.min(p1[1], p2[1]), Math.min(Math.max(p1[1], p2[1]), p1[1] + (p2[1] - p0[1]) / 6)))];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, cl(Math.max(Math.min(p1[1], p2[1]), Math.min(Math.max(p1[1], p2[1]), p2[1] - (p3[1] - p1[1]) / 6)))];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  }
  function spark(vals) {
    const W = 200, H = 36, max = Math.max(1, ...vals), n = Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => [(i / n) * W, H - 3 - (v / max) * (H - 6)]);
    const line = smooth(pts);
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${line} L${W},${H} L0,${H}Z"/><path class="l" d="${line}"/></svg>`;
  }
  const METRICS = { revenue: ["Faturação", (d) => d.revenue, (d) => d.prev_revenue, kz], paid: ["Vendas", (d) => d.paid, null, (n) => String(n)], visits: ["Visitas ao checkout", (d) => d.visits, null, (n) => String(n)] };
  function areaChart(series) {
    const [, get, getPrev, fmt] = METRICS[dashMetric];
    const W = 760, H = 240, pl = 0, pr = 0, pt = 14, pb = 26, n = series.length;
    const vals = series.map(get), prevs = getPrev ? series.map(getPrev) : [];
    const max = Math.max(1, ...vals, ...prevs) * 1.12;
    const x = (i) => pl + (n <= 1 ? (W - pl - pr) / 2 : (i / (n - 1)) * (W - pl - pr));
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const pts = vals.map((v, i) => [x(i), y(v)]);
    const line = smooth(pts);
    const prevLine = prevs.length && prevs.some(Boolean) ? smooth(prevs.map((v, i) => [x(i), y(v)])) : "";
    const grid = [0, .25, .5, .75, 1].map((f) => `<line class="gl" x1="0" x2="${W}" y1="${y(max * f / 1.12).toFixed(1)}" y2="${y(max * f / 1.12).toFixed(1)}"/>`).join("");
    const ylab = !vals.some(Boolean) && !prevs.some(Boolean) ? `<text class="ax" x="2" y="${(H - pb - 8).toFixed(1)}">Sem dados neste período</text>` : [.5, 1].map((f) => `<text class="ax" x="2" y="${(y(max * f / 1.12) - 6).toFixed(1)}" text-anchor="start">${fmt(Math.round(max * f / 1.12))}</text>`).join("");
    const step = Math.max(1, Math.ceil(n / 7));
    const xl = series.map((d, i) => (i % step === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < step / 2) ? `<text class="ax" x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${new Date(d.day + "T12:00").toLocaleDateString("pt-PT", { day: "numeric", month: "short" }).replace(".", "")}</text>` : "").join("");
    areaChart._s = { series, x, y, get, getPrev, fmt, W };
    return `<svg id="ach" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${METRICS[dashMetric][0]} por dia">
      <defs><linearGradient id="agr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2B54F" stop-opacity=".34"/><stop offset="1" stop-color="#E2B54F" stop-opacity="0"/></linearGradient>
      <linearGradient id="spk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2B54F" stop-opacity=".28"/><stop offset="1" stop-color="#E2B54F" stop-opacity="0"/></linearGradient></defs>
      ${grid}${ylab}
      ${prevLine ? `<path class="pv" d="${prevLine}" vector-effect="non-scaling-stroke"/>` : ""}
      <path d="${line} L${x(n - 1)},${H - pb} L${x(0)},${H - pb}Z" fill="url(#agr)"/>
      <path class="ln" d="${line}" vector-effect="non-scaling-stroke"/>
      ${xl}
      <line class="cur" id="achCur" x1="0" x2="0" y1="${pt}" y2="${H - pb}" visibility="hidden" vector-effect="non-scaling-stroke"/>
      <circle class="dot" id="achDot" r="4.5" visibility="hidden" vector-effect="non-scaling-stroke"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="transparent" id="achHit"/></svg>`;
  }
  function bindArea() {
    const svg = document.getElementById("ach"), tip = document.getElementById("achTip");
    if (!svg) return;
    const S = areaChart._s, n = S.series.length;
    const show = (clientX) => {
      const r = svg.getBoundingClientRect();
      const rel = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      const i = Math.round(rel * (n - 1));
      const d = S.series[i], cx = S.x(i), cy = S.y(S.get(d));
      const cur = document.getElementById("achCur"), dot = document.getElementById("achDot");
      cur.setAttribute("x1", cx); cur.setAttribute("x2", cx); cur.setAttribute("visibility", "visible");
      dot.setAttribute("cx", cx); dot.setAttribute("cy", cy); dot.setAttribute("visibility", "visible");
      tip.hidden = false;
      tip.innerHTML = `<b>${S.fmt(S.get(d))}</b><span>${new Date(d.day + "T12:00").toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" })} · ${d.paid} ${d.paid === 1 ? "venda" : "vendas"}${S.getPrev && S.getPrev(d) ? ` · antes ${S.fmt(S.getPrev(d))}` : ""}</span>`;
      const z = Z(), rw = r.width / z, rh = r.height / z;
      const px = (cx / S.W) * rw;
      tip.style.left = Math.max(70, Math.min(rw - 70, px)) + "px";
      tip.style.top = Math.max(-6, (cy / 240) * rh - 62) + "px";
    };
    svg.addEventListener("pointermove", (e) => show(e.clientX));
    svg.addEventListener("pointerdown", (e) => show(e.clientX));
    svg.addEventListener("pointerleave", () => { tip.hidden = true; ["achCur", "achDot"].forEach((id) => document.getElementById(id).setAttribute("visibility", "hidden")); });
  }
  async function pageDash() {
    const [s, h, st] = await Promise.all([api("stats", undefined, `&days=${period}`), api("health"), cache.settings ? Promise.resolve(cache.settings) : api("settings")]);
    cache.settings = st; cache.dash = s;
    const by = s.by;
    const totalOrders = Object.values(by).reduce((t, x) => t + x.n, 0);
    const ticket = by.paid.n ? by.paid.v / by.paid.n : 0;
    const prevTicket = s.prev.paid ? s.prev.revenue / s.prev.paid : 0;
    const conv = s.funnel.visits ? (by.paid.n / s.funnel.visits) * 100 : totalOrders ? (by.paid.n / totalOrders) * 100 : 0;
    reviewCount = by.review.n; paintNav();
    const needsSetup = h.owner && (!h.db || !h.resend || !h.notify_email);
    try { ME = await api("me"); paintNav(); } catch (_) {}
    const oracle = ORACLE[new Date().getDate() % ORACLE.length];
    const P = ME.producer;
    const per = period === 1 ? "hoje" : `nos últimos ${period} dias`;
    const vsTxt = period === 1 ? "vs. ontem" : `vs. ${period} dias anteriores`;
    const f = s.funnel, fmax = Math.max(1, f.visits, f.orders);
    const topMax = Math.max(1, ...s.top.map((t) => t.v));
    // Barras por blocos do período (como o gráfico "Investments" da referência)
    const NB = period === 1 ? 1 : 6, chunk = Math.ceil(s.series.length / NB);
    const blocks = Array.from({ length: NB }, (_, b) => s.series.slice(b * chunk, (b + 1) * chunk)).filter((x) => x.length)
      .map((x) => ({ v: x.reduce((t, d) => t + d.revenue, 0), n: x.reduce((t, d) => t + d.paid, 0), l: new Date(x[x.length - 1].day + "T12:00").toLocaleDateString("pt-PT", period > 30 ? { month: "short" } : { day: "numeric", month: "short" }).replace(".", "") }));
    const bmax = Math.max(1, ...blocks.map((b) => b.v));
    const short = (v) => v >= 1e6 ? (v / 1e6).toFixed(1).replace(".", ",").replace(",0", "") + " M" : v >= 1e3 ? Math.round(v / 1e3) + " mil" : String(Math.round(v));
    const o = ME.onboarding || {}, obSteps = [[o.product, "Cria o teu primeiro produto", "#/produtos", "Criar produto"], [o.content, "Adiciona o conteúdo", "#/conteudo", "Adicionar aulas"], [o.checkout, "Partilha o link do checkout", "#/checkouts", "Ver checkouts"], [o.bank, "Indica onde queres receber", "#/financeiro", "Pôr IBAN"]];
    const obDone = obSteps.filter((x) => x[0]).length, obNext = obSteps.find((x) => !x[0]);
    const lost = by.pending.n + by.expired.n, recentNames = s.recent.slice(0, 3);
    const promo = obNext
      ? `<span class="pr-k">Primeiros passos · ${obDone}/4</span><h3>Começa a vender <span>em 4 passos</span></h3><p>Próximo: ${obNext[1]}.</p>
         <div class="pr-bar"><i style="width:${obDone * 25}%"></i></div><a class="btn pr-btn" href="${obNext[2]}">${obNext[3]}</a>`
      : `<span class="pr-k">Recuperação</span><h3>Recupera <span>${kz(by.pending.v + by.expired.v)}</span></h3><p>${lost} ${lost === 1 ? "pedido ficou" : "pedidos ficaram"} a meio ${per}. Uma mensagem no WhatsApp traz muitos de volta.</p>
         <div class="pr-avs">${recentNames.map((r) => `<span>${esc(initials(r.customer_name))}</span>`).join("")}${lost > 3 ? `<span class="more">+</span>` : ""}</div><a class="btn pr-btn" href="#/recuperacao">Recuperar vendas</a>`;
    const iban = String((P.bank && P.bank.iban) || "").replace(/\D/g, "");
    const cardTail = iban.length >= 4 ? iban.slice(-4) : String(1000 + (Number(P.id) || 0) * 37 % 9000).slice(-4);
    const txRow = (r) => { const sign = r.status === "paid" ? "+" : r.status === "cancelled" || r.status === "expired" ? "−" : ""; const cls = r.status === "paid" ? "pos" : r.status === "cancelled" || r.status === "expired" ? "neg" : "pend";
      return `<a class="tx" href="#/vendas/${esc(r.id)}"><span class="av">${esc(initials(r.customer_name))}</span><span class="tx-t"><b>${esc(r.customer_name)}</b><small>${when(r.created_at)} · ${esc(STATUS[r.status] ? STATUS[r.status][0] : r.status)}</small></span><em class="${cls}">${sign}${kz(r.total)}</em></a>`; };
    view().innerHTML = `
      ${P.status === "pending" ? `<section class="card setup" style="margin-bottom:16px"><h2>${ic("shield")} Conta em análise</h2><p class="small" style="margin:0">Já podes criar produtos e conteúdo. Os teus checkouts ficam ativos assim que a MidasPay aprovar a conta (normalmente no mesmo dia).</p></section>` : ""}
      ${needsSetup ? setupCard(h) : ""}
      ${h.pw_strength < 3 ? `<section class="card setup" style="margin-bottom:16px"><h2>${ic("shield")} Protege a tua conta</h2><p class="small" style="margin:0">A palavra-passe do painel é fraca. Em Definições → Segurança, muda-a para uma com 14 ou mais caracteres, com maiúsculas, números e símbolos.</p></section>` : ""}
      <div class="dboard">
        <section class="card chartcard db-chart">
          <div class="cc-h">
            <div><span class="cc-t">${dashMetric === "revenue" ? "Faturação total" : dashMetric === "paid" ? "Vendas pagas" : "Visitas ao checkout"}</span>
              <div class="cc-v"><strong>${dashMetric === "revenue" ? kz(by.paid.v) : dashMetric === "paid" ? by.paid.n : f.visits}</strong>
              ${dashMetric === "revenue" ? delta(by.paid.v, s.prev.revenue) : dashMetric === "paid" ? delta(by.paid.n, s.prev.paid) : ""}</div></div>
            <div class="periods">${[[90, "90 dias"], [30, "30 dias"], [7, "7 dias"], [1, "Hoje"]].map(([d, l]) => `<button data-period="${d}" class="${period === d ? "on" : ""}">${l}</button>`).join("")}</div>
          </div>
          <div class="ach">${areaChart(s.series)}<div class="ach-tip" id="achTip" hidden></div></div>
          <div class="cc-f"><span class="muted">Ticket médio <b>${kz(ticket)}</b></span>
            <div class="cc-tabs" role="tablist">${Object.entries(METRICS).map(([k, [l]]) => `<button data-metric="${k}" class="${dashMetric === k ? "on" : ""}" role="tab" aria-selected="${dashMetric === k}"><i></i>${l.split(" ")[0]}</button>`).join("")}</div></div>
        </section>
        <section class="card promo db-promo">${promo}<div class="pr-art" aria-hidden="true"></div></section>
        <section class="card db-bars">
          <div class="cardh"><div><h2>Vendas pagas</h2><div class="bv"><strong>${by.paid.n}</strong>${delta(by.paid.n, s.prev.paid)}</div></div><a class="btn sm" href="#/vendas">Ver vendas</a></div>
          <div class="vbars">${blocks.map((b, k) => `<div class="vb ${k === blocks.length - 1 ? "hi" : ""}"><span class="vl">${short(b.v)}</span><i style="height:calc((100% - 56px) * ${Math.max(.03, b.v / bmax).toFixed(3)})"></i><small>${esc(b.l)}</small></div>`).join("")}</div>
        </section>
        <aside class="card wallet db-wallet">
          <div class="cardh"><h2>O teu saldo</h2><a class="btn sm" href="#/financeiro">${ic("plus")} IBAN</a></div>
          <div class="wstack" role="list" aria-label="Os teus cartões">${[
            ["dark", "Saldo disponível", (s.balance && s.balance.available) || 0, delta(by.paid.v, s.prev.revenue)],
            ["gold", "Por confirmar", by.review.v, `<span class="delta flat">${by.review.n} ${by.review.n === 1 ? "comprovativo" : "comprovativos"}</span>`],
            ["bronze", "A libertar", (s.balance && s.balance.pending) || 0, `<span class="delta flat">em garantia</span>`],
          ].map(([cls, label, v, badge], k) => `<button type="button" class="bcard ${cls}" data-pos="${k}" role="listitem" aria-label="${label}: ${kz(v)}">
              <span class="bc-top"><img src="/midas/logo-dark.svg" alt=""><span class="peek">${label}<b>${kz(v)}</b></span><span class="nfc">${NFC}</span></span>
              <span class="bc-mid"><span class="emv">${EMV}</span><span class="bc-bal"><span class="wc-k">${label}</span><strong>${kz(v)}</strong></span></span>
              <span class="bc-num">•••• •••• •••• ${esc(cardTail)}</span>
              <span class="bc-bot"><span class="bc-name">${esc((P.business_name || P.name || "").toUpperCase())}</span>${badge}<span class="bc-net">Multicaixa</span></span>
            </button>`).join("")}<span class="wsizer"></span></div>
          <div class="wbtns"><a class="btn wb" href="#/vendas" data-filter="review">${ic("sales")} Confirmar (${by.review.n})</a>
            <a class="btn gold wb" href="#/financeiro">${ic("bank")} Levantar</a></div>
          <div class="cardh tx-h"><h2>Últimas vendas</h2><a class="more" style="margin:0" href="#/vendas">Ver todas</a></div>
          <div class="txs">${s.recent.length ? s.recent.slice(0, 4).map(txRow).join("") : `<div class="empty" style="padding:16px 0"><b>Ainda sem pedidos</b>Partilha o link de um checkout para começar.</div>`}</div>
        </aside>
      </div>
      <div class="kpi4">
        <section class="card kpi"><span class="kh">Ticket médio ${delta(ticket, prevTicket)}</span><strong>${kz(ticket)}</strong><small>por venda paga</small>${spark(s.series.map((d) => (d.paid ? d.revenue / d.paid : 0)))}</section>
        <section class="card kpi"><span class="kh">Conversão</span><strong>${conv.toFixed(conv < 10 && conv > 0 ? 1 : 0).replace(".", ",")}%</strong><small>${s.funnel.visits ? "das visitas ao checkout" : "dos pedidos criados"}</small>${spark(s.series.map((d) => (d.visits ? (d.paid / d.visits) * 100 : 0)))}</section>
        <section class="card kpi"><span class="kh">Visitas ao checkout</span><strong>${f.visits}</strong><small>pessoas que abriram ${per}</small>${spark(s.series.map((d) => d.visits))}</section>
        <a class="card kpi" href="#/recuperacao"><span class="kh">Por recuperar</span><strong>${kz(by.pending.v + by.expired.v)}</strong><small>${lost} ${lost === 1 ? "pedido" : "pedidos"} a meio</small>${spark(s.series.map((d) => Math.max(0, d.orders - d.paid)))}</a>
      </div>
      <div class="row3 two">
        <section class="card"><div class="cardh"><h2>Funil de vendas</h2><span class="small muted">${per}</span></div>
          <div class="funnel">
            ${[["Visitas ao checkout", f.visits, ""], ["Pedidos criados", f.orders, f.visits ? `${Math.round((f.orders / f.visits) * 100)}% das visitas` : ""], ["Vendas pagas", f.paid, f.orders ? `${Math.round((f.paid / f.orders) * 100)}% dos pedidos` : ""]]
              .map(([l, v, r]) => `<div class="fstep"><div class="fl"><span>${l}</span><b>${v}</b></div><div class="fbar"><i style="width:${Math.max(v ? 3 : 0, (v / fmax) * 100)}%"></i></div>${r ? `<div class="rate">${r}</div>` : ""}</div>`).join("")}
          </div></section>
        <section class="card"><div class="cardh"><h2>Produtos que mais faturam</h2></div>
          ${s.top.length ? `<div class="tprod">${s.top.map((t) => `<div class="tp"><div class="tl"><span>${esc(t.name)}</span><b>${kz(t.v)}</b></div><div class="tb"><i style="width:${(t.v / topMax) * 100}%"></i></div></div>`).join("")}</div>`
            : `<div class="empty" style="padding:20px 0"><b>Sem vendas ${per}</b>Os produtos aparecem aqui à medida que vendes.</div>`}
          <a class="more" href="#/produtos">Gerir produtos →</a></section>
      </div>
      <div id="journeyCard" style="margin-top:16px"></div>`;
    bindArea();
    await loadJourney(true);
    paintJourneyCard();
  }

  function onboardingCard() {
    if (!ME || ME.producer.owner) return "";
    const o = ME.onboarding;
    const steps = [
      [o.product, "Cria o teu primeiro produto", "Nome, preço e tipo (curso, e-book, mentoria…). O checkout fica pronto sozinho.", "#/produtos", "Criar produto"],
      [o.content, "Adiciona o conteúdo", "Módulos e aulas na área de membros MidasPay, ou o link de entrega.", "#/conteudo", "Adicionar aulas"],
      [o.checkout, "Partilha o link do checkout", "Copia o link e põe-no na tua bio, no WhatsApp ou nos anúncios.", "#/checkouts", "Ver checkouts"],
      [o.bank, "Indica onde queres receber", "O teu IBAN para levantares o saldo das vendas.", "#/financeiro", "Pôr IBAN"],
    ];
    const done = steps.filter((x) => x[0]).length;
    if (done === steps.length) return "";
    const next = steps.findIndex((x) => !x[0]);
    return `<section class="card onboard" style="margin-bottom:14px">
      <div class="row"><div class="sp"><span class="jc-k">Primeiros passos</span><h2 style="margin:2px 0 0">Começa a vender em 4 passos</h2></div><span class="ob-count">${done}/4</span></div>
      <div class="ob-bar"><i style="width:${done * 25}%"></i></div>
      <ol class="steps">${steps.map(([ok, t, d, href, cta], i) => `<li class="${ok ? "ok" : i === next ? "now" : ""}">
        <span class="st-n">${ok ? ic("check") : i + 1}</span>
        <span class="st-t"><b>${t}</b><span>${d}</span></span>
        ${ok ? "" : `<a class="btn sm ${i === next ? "gold" : ""}" href="${href}">${cta}</a>`}</li>`).join("")}</ol>
    </section>`;
  }

  function journeyTrack(total) {
    const S = window.MidasStory, pos = S.trackPos(total), n = S.MILESTONES.length;
    return `<div class="track" role="img" aria-label="Progresso da jornada">
      <div class="track-line"><i style="width:${(pos * 100).toFixed(2)}%"></i></div>
      ${S.MILESTONES.map((m, i) => `<span class="track-m ${total >= m.value ? "got" : ""}" style="left:${(((i + 1) / n) * 100).toFixed(2)}%"><b>${m.tag}</b></span>`).join("")}
      <span class="track-zero">0</span>
    </div>`;
  }
  function paintJourneyCard() {
    const box = document.getElementById("journeyCard");
    if (!box || !journey) return;
    const S = window.MidasStory, p = S.progress(journey.total);
    box.innerHTML = `<section class="card jcard">
      <div class="row"><div class="sp"><span class="jc-k">A Jornada de Midas</span><h2 style="margin:2px 0 0">${p.next ? `${esc(p.next.ch)}: ${esc(p.next.name)}` : "Lenda completa"}</h2></div><a class="btn sm" href="#/jornada">Ver a jornada</a></div>
      ${journeyTrack(journey.total)}
      <p class="jc-msg">${p.next ? (p.pct >= .8 ? `Estás quase lá: faltam só <b>${kz(p.remaining)}</b> para ${esc(p.next.name)}.` : `Já forjaste <b>${kz(journey.total)}</b>. Faltam <b>${kz(p.remaining)}</b> para ${esc(p.next.name)}.`) : "Alcançaste as Areias do Pactolo. O teu ouro corre como um rio."}</p>
    </section>`;
  }

  async function pageJourney() {
    if (!cache.settings) cache.settings = await api("settings");
    await loadJourney(false);
    const S = window.MidasStory, j = journey, p = S.progress(j.total);
    const owner = cache.settings.business_name || "";
    view().innerHTML = top("A Jornada de Midas", "Do primeiro toque às areias de ouro do Pactolo") + `
      <section class="card hero" style="margin-bottom:14px">
        <span class="lab">Ouro forjado desde o início</span>
        <span class="foil">${kz(j.total)}</span>
        <span class="sub"><b>${j.sales}</b> ${j.sales === 1 ? "venda paga" : "vendas pagas"} · melhor dia <b>${kz(j.best_day)}</b> · hoje <b>${kz(j.today)}</b></span>
        <div class="hero-track">${journeyTrack(j.total)}</div>
      </section>
      <div class="chapters">${S.MILESTONES.map((m, i) => {
        const got = j.total >= m.value, isNext = p.next && p.next.id === m.id;
        const prev = i ? S.MILESTONES[i - 1].value : 0;
        const pct = got ? 100 : isNext ? Math.round(p.pct * 100) : 0;
        return `<article class="chapter ${got ? "got" : ""} ${isNext ? "next" : ""}">
          <div class="ch-plaque ${got ? "" : "locked"}">${S.plaque(m, { owner, uid: "j" + i })}${got ? "" : `<span class="lock">${ic("shield")}</span>`}</div>
          <div class="ch-body">
            <span class="ch-k">${esc(m.ch)} · ${m.short} Kz</span>
            <h3>${esc(m.name)}</h3>
            <p>${esc(m.story)}</p>
            <div class="ch-bar"><i style="width:${pct}%"></i></div>
            <p class="ch-st">${got ? "✓ Conquistado" : isNext ? `Faltam <b>${kz(m.value - j.total)}</b> · ${pct}% do caminho desde ${kz(prev)}` : "Bloqueado: conquista primeiro o capítulo anterior"}</p>
            ${got ? `<button class="btn sm" data-dl="${m.id}">${ic("down")} Guardar a placa</button>` : ""}
          </div>
        </article>`;
      }).join("")}</div>`;
  }

  function stat(status, label, x, style, act, extra) {
    return `<a class="stat${act ? " act" : ""}" href="#/vendas" data-filter="${status}" style="${style}"><span class="k">${label}</span><span class="v">${x.n}</span><span class="m">${extra || kz(x.v)}</span></a>`;
  }
  function setupCard(h) {
    const it = (ok, txt) => `<li><span class="${ok ? "ok" : "no"}">${ok ? "✓" : "✕"}</span> ${txt}</li>`;
    return `<section class="card setup" style="margin-bottom:14px"><h2>Falta pouco para ficar tudo pronto</h2><ol style="list-style:none;padding:0">
      ${it(h.db, "Base de dados (Supabase) ligada")}
      ${it(h.resend, "Envio de e-mails (RESEND_API_KEY na Vercel)")}
      ${it(!!h.notify_email, `E-mail para receber as notificações de venda <a href="#/definicoes">definir agora</a>`)}
    </ol></section>`;
  }
  function chart(series) {
    const W = 640, H = 230, pl = 6, pr = 6, pt = 26, pb = 26, n = series.length || 1;
    const max = Math.max(1, ...series.map((d) => d.revenue));
    const ih = H - pt - pb, bw = (W - pl - pr) / n;
    const yv = (v) => pt + ih - (v / max) * ih;
    let ingots = "", hits = "", pts = [];
    series.forEach((d, i) => {
      const cx = pl + i * bw + bw / 2, top = yv(d.revenue), w1 = Math.max(4, bw * .46), w2 = Math.max(5, bw * .66);
      if (d.revenue) {
        ingots += `<path class="ingot" d="M${(cx - w2 / 2).toFixed(1)} ${(pt + ih).toFixed(1)} L${(cx - w1 / 2).toFixed(1)} ${top.toFixed(1)} L${(cx + w1 / 2).toFixed(1)} ${top.toFixed(1)} L${(cx + w2 / 2).toFixed(1)} ${(pt + ih).toFixed(1)}Z"/>
          <rect class="ingot-top" x="${(cx - w1 / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${w1.toFixed(1)}" height="3"/>`;
        pts.push(`${cx.toFixed(1)},${top.toFixed(1)}`);
      } else {
        ingots += `<rect class="ingot-empty" x="${(cx - w1 / 2).toFixed(1)}" y="${(pt + ih - 2).toFixed(1)}" width="${w1.toFixed(1)}" height="2"/>`;
      }
      hits += `<rect class="hit" x="${(pl + i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" data-i="${i}"/>`;
    });
    const grid = [0.25, .5, .75, 1].map((f) => `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${yv(max * f).toFixed(1)}" y2="${yv(max * f).toFixed(1)}"/>`).join("");
    const step = Math.ceil(n / 6);
    const labels = series.map((d, i) => i % step === 0 || i === n - 1 ? `<text class="xl" x="${(pl + i * bw + bw / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle">${d.day.slice(8)}/${d.day.slice(5, 7)}</text>` : "").join("");
    chart._data = series;
    return `<svg class="chart" id="chartSvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Faturação por dia">
      <defs><linearGradient id="ing" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8E5F10"/><stop offset=".35" stop-color="#F2D27A"/><stop offset=".6" stop-color="#D9A93F"/><stop offset="1" stop-color="#8E5F10"/></linearGradient>
        <filter id="glw" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      ${grid}<text class="yl" x="${W - pr}" y="${(pt - 8).toFixed(1)}" text-anchor="end">${kz(max)}</text>
      ${ingots}
      ${pts.length > 1 ? `<polyline class="pulse" points="${pts.join(" ")}" filter="url(#glw)"/>` : ""}
      ${pts.map((p) => `<circle class="pdot" cx="${p.split(",")[0]}" cy="${p.split(",")[1]}" r="2.6"/>`).join("")}
      ${labels}<line class="cursor" id="chartCursor" x1="0" x2="0" y1="${pt}" y2="${pt + ih}" visibility="hidden"/>${hits}</svg>`;
  }
  function bindChart() {
    const svg = document.getElementById("chartSvg"), tip = document.getElementById("chartTip");
    if (!svg || !tip) return;
    const showAt = (el) => {
      const d = chart._data[Number(el.dataset.i)];
      const cur = document.getElementById("chartCursor");
      const x = Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2;
      cur.setAttribute("x1", x); cur.setAttribute("x2", x); cur.setAttribute("visibility", "visible");
      tip.hidden = false;
      tip.innerHTML = `<b>${kz(d.revenue)}</b><span>${d.day.split("-").reverse().join("/")} · ${d.orders} ${d.orders === 1 ? "pedido" : "pedidos"}</span>`;
      const r = svg.getBoundingClientRect(), box = svg.parentNode.getBoundingClientRect();
      const z = Z(), px = (r.left - box.left + (x / 640) * r.width) / z;
      tip.style.left = Math.max(8, Math.min(box.width / z - 150, px - 70)) + "px";
    };
    svg.addEventListener("pointermove", (e) => { const el = e.target.closest(".hit"); if (el) showAt(el); });
    svg.addEventListener("pointerdown", (e) => { const el = e.target.closest(".hit"); if (el) showAt(el); });
    svg.addEventListener("pointerleave", () => { tip.hidden = true; document.getElementById("chartCursor").setAttribute("visibility", "hidden"); });
  }
  function orderRow(o) {
    return `<a class="li" href="#/vendas/${esc(o.id)}"><span class="av">${esc(initials(o.customer_name))}</span>
      <span class="t"><b>${esc(o.customer_name)}</b><span>${esc(o.product_name || "Produto")}${(o.items || []).length > 1 ? ` + ${o.items.length - 1}` : ""} · ${when(o.created_at)}</span></span>
      <span class="r"><b>${kz(o.total)}</b>${pill(o.status)}</span></a>`;
  }

  // ---------- Vendas ----------
  let orderFilter = "", orderQuery = "";
  async function pageOrders(openId) {
    const r = await api("orders", undefined, `&status=${orderFilter}&q=${encodeURIComponent(orderQuery)}`);
    reviewCount = r.counts.review || 0; paintNav();
    const all = Object.values(r.counts).reduce((a, b) => a + b, 0);
    const F = [["", "Todas", all], ["review", "Por confirmar", r.counts.review], ["pending", "Aguardam pagamento", r.counts.pending], ["paid", "Pagas", r.counts.paid], ["cancelled", "Canceladas", r.counts.cancelled], ["expired", "Expiradas", r.counts.expired]];
    view().innerHTML = top("Vendas", r.can_confirm ? "Cada comprovativo é um toque à espera de ser confirmado" : "Todas as tuas vendas. A MidasPay confirma os pagamentos e liberta o acesso ao cliente.",
      `<a class="btn sm" href="/api/admin?a=orders_csv" download>${ic("down")} Exportar CSV</a>`) + `
      <div class="filters">${F.map(([k, l, n]) => `<button data-ofilter="${k}" class="${orderFilter === k ? "on" : ""}">${l}<i>${n || 0}</i></button>`).join("")}</div>
      <div class="search">${ic("search")}<input class="in" id="oq" placeholder="Procurar por nome, telefone, e-mail ou nº do pedido" value="${esc(orderQuery)}"></div>
      <section class="card" style="padding:6px 14px"><div class="list">${r.orders.length ? r.orders.map(orderRow).join("") : `<div class="empty"><b>${orderQuery ? "Nenhum pedido encontrado" : "Sem pedidos aqui"}</b>${orderQuery ? "Experimenta outro nome ou número." : "Quando chegarem pedidos com este estado, aparecem aqui."}</div>`}</div></section>`;
    const q = document.getElementById("oq");
    let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { orderQuery = q.value.trim(); pageOrders().then(() => { const n = document.getElementById("oq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 350); });
    if (openId) openOrder(openId);
  }

  async function openOrder(id) {
    const o = await api("order", undefined, `&id=${encodeURIComponent(id)}`);
    const bg = document.createElement("div");
    bg.className = "drawer-bg";
    const waText = encodeURIComponent(`Olá ${o.customer_name.split(" ")[0]}! Sobre o teu pedido ${o.id} de ${o.product_name || ""}: `);
    const utm = Object.entries(o.utm || {}).map(([k, v]) => `${esc(k)}=${esc(v)}`).join(" · ");
    bg.innerHTML = `<div class="drawer" role="dialog" aria-label="Pedido ${esc(o.id)}">
      <div class="drawer-h"><h3>Pedido ${esc(o.id)}</h3><button data-act="close" aria-label="Fechar">×</button></div>
      <div class="drawer-b">
        <div class="card"><div class="row"><div class="sp"><span class="muted small">Total</span><div style="font-size:28px;font-weight:800">${kz(o.total)}</div></div>${pill(o.status)}</div></div>
        ${o.has_proof ? `<div class="proof" id="proofBox"><div class="loading">A carregar comprovativo…</div></div>` : o.status === "pending" || o.status === "expired" ? `<div class="card muted">O cliente ainda não enviou o comprovativo.</div>` : ""}
        <div class="actions">${orderActions(o)}</div>
        <div class="card"><h2>Cliente</h2><dl class="kv">
          <dt>Nome</dt><dd>${esc(o.customer_name)}</dd>
          <dt>Telefone</dt><dd>+244 ${esc(fmtPhone(o.customer_phone))}</dd>
          <dt>E-mail</dt><dd>${esc(o.customer_email || "—")}</dd></dl>
          <div class="row" style="margin-top:12px"><a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/244${esc(o.customer_phone)}?text=${waText}">${ic("wa")} WhatsApp</a>${o.customer_email ? `<a class="btn sm" href="mailto:${esc(o.customer_email)}">${ic("mail")} E-mail</a>` : ""}</div>
        </div>
        <div class="card items"><h2>Itens</h2>${(o.items || []).map((i) => `<div class="it"><span>${esc(i.name)}${i.bump ? ` <span class="muted small">(order bump)</span>` : ""}</span><b>${kz(i.price)}</b></div>`).join("")}
          ${o.discount ? `<div class="it"><span>Cupão <b>${esc(o.coupon)}</b></span><b>− ${kz(o.discount)}</b></div>` : ""}
          <div class="tot"><span>Total</span><span>${kz(o.total)}</span></div>
          ${o.fee || o.commission ? `<div class="split">${o.fee ? `<span>Taxa MidasPay <b>− ${kz(o.fee)}</b></span>` : ""}${o.commission ? `<span>Comissão do afiliado <b>− ${kz(o.commission)}</b></span>` : ""}<span class="net">Líquido para o produtor <b>${kz(o.total - o.fee - o.commission)}</b></span></div>` : ""}</div>
        <div class="card"><h2>Detalhes</h2><dl class="kv">
          <dt>Criado</dt><dd>${fullDate(o.created_at)}</dd>
          ${o.proof_at ? `<dt>Comprovativo</dt><dd>${fullDate(o.proof_at)}</dd>` : ""}
          ${o.paid_at ? `<dt>Pago</dt><dd>${fullDate(o.paid_at)}</dd>` : ""}
          ${o.cancelled_at ? `<dt>Cancelado</dt><dd>${fullDate(o.cancelled_at)}</dd>` : ""}
          <dt>Referência válida até</dt><dd>${fullDate(o.expires_at)}</dd>
          <dt>Pagamento</dt><dd>${o.pay_method === "proxypay" ? `Automático · Ent. ${esc(o.pay_entity)} · Ref. ${esc(o.pay_ref)}` : "Referência + comprovativo"}</dd>
          ${o.mine ? "" : `<dt>Produtor</dt><dd>${esc(o.producer_name || "—")}</dd>`}
          <dt>Checkout</dt><dd>/c/${esc(o.checkout_slug || "—")}</dd>
          ${o.recovery_count ? `<dt>Contactos de recuperação</dt><dd>${o.recovery_count}</dd>` : ""}
          ${o.affiliate_name ? `<dt>Afiliado</dt><dd>${esc(o.affiliate_name)} · comissão ${kz(o.commission)}</dd>` : ""}
          ${utm ? `<dt>Origem</dt><dd class="small">${utm}</dd>` : ""}
        </dl></div>
        ${o.status === "paid" ? `<div class="card"><h2>Entrega do acesso</h2>
          ${(o.deliveries || []).length ? `<div class="dlog">${o.deliveries.map((d) => `<div class="${d.ok ? "ok" : "bad"}"><b>${{ email: "E-mail de acesso", whatsapp: "WhatsApp de acesso", pedido: "E-mail de pedido recebido" }[d.channel] || d.channel} ${d.ok ? "enviado" : "não enviado"}</b><span>${esc(d.to_addr || "")}${d.ok ? "" : " · " + esc(d.detail)} · ${fullDate(d.at)}</span></div>`).join("")}</div>`
            : `<p class="muted small" style="margin:0 0 10px">Ainda não há registo de envio para este pedido (vendas aprovadas antes de 31/12 não ficaram registadas).</p>`}
          <label class="f" style="margin-top:10px"><span>E-mail do cliente</span><input class="in" id="dlEmail" type="email" value="${esc(o.customer_email || "")}" placeholder="email@exemplo.com"><small>Se o cliente se enganou no e-mail, corrige aqui antes de reenviar.</small></label>
          <button class="btn gold wide" data-act="resend2">${ic("mail")} Reenviar acesso (e-mail${o.customer_phone ? " e WhatsApp" : ""})</button></div>` : ""}
        <div class="card"><h2>Notas</h2><textarea class="in" id="notes" placeholder="Notas internas sobre este pedido">${esc(o.notes || "")}</textarea></div>
      </div></div>`;
    document.body.appendChild(bg);
    const close = () => { bg.remove(); if (location.hash.startsWith("#/vendas/")) history.replaceState(null, "", "#/vendas"); };
    bg.querySelectorAll('[data-act="resend"],[data-act="resend2"]').forEach((b) => b.addEventListener("click", async (e) => {
      const btn = e.currentTarget, inp = bg.querySelector("#dlEmail");
      btn.disabled = true;
      try {
        const r = await api("order_resend_access", { id: o.id, ...(inp ? { email: inp.value } : {}) });
        const ok = r.email === "enviado";
        toast(ok ? "Acesso reenviado para " + (inp ? inp.value : o.customer_email) : "E-mail não enviado: " + r.email, !ok);
        bg.remove(); openOrder(o.id);
      } catch (x) { toast(x.message, true); btn.disabled = false; }
    }));
    bg.addEventListener("click", async (e) => {
      if (e.target === bg || e.target.closest('[data-act="close"]')) return close();
      const b = e.target.closest("[data-status]");
      if (!b) return;
      const to = b.dataset.status;
      const msg = { paid: `Confirmar que recebeste ${kz(o.total)} de ${o.customer_name}? O cliente recebe o acesso por e-mail e WhatsApp.`, cancelled: "Cancelar este pedido?", pending: "Voltar a pôr este pedido como 'Aguarda pagamento'?", refunded: `Marcar como reembolsada? Os ${kz(o.total - o.fee - o.commission)} saem do saldo do produtor.` }[to];
      if (msg && !await ask(msg)) return;
      b.disabled = true;
      try {
        await api("order_status", { id: o.id, status: to });
        if (to === "paid") {
          const r = b.getBoundingClientRect();
          coinBurst((r.left + r.width / 2) / Z(), (r.top + r.height / 2) / Z(), 22);
          toast(`✨ +${kz(o.total)} transformados em ouro`);
        } else toast("Pedido atualizado");
        close(); route(); loadJourney(true);
      }
      catch (x) { toast(x.message, true); b.disabled = false; }
    });
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
    bg.querySelector("#notes").addEventListener("change", (e) => api("order_note", { id: o.id, notes: e.target.value }).then(() => toast("Nota guardada")).catch((x) => toast(x.message, true)));
    if (o.has_proof) {
      try {
        const r = await fetch(`/api/admin?a=proof&id=${encodeURIComponent(o.id)}`, { credentials: "same-origin" });
        const blob = await r.blob();
        const url = URL.createObjectURL(blob);
        const box = bg.querySelector("#proofBox");
        box.innerHTML = blob.type === "application/pdf"
          ? `<div class="row" style="padding:16px"><b class="sp">Comprovativo em PDF</b><a class="btn sm dark" href="${url}" target="_blank" rel="noopener">${ic("open")} Abrir PDF</a></div>`
          : `<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="Comprovativo de pagamento"></a>`;
      } catch (_) { bg.querySelector("#proofBox").innerHTML = `<div class="empty">Não foi possível abrir o comprovativo.</div>`; }
    }
  }
  function orderActions(o) {
    const resend = o.status === "paid" && o.customer_email ? `<button class="btn wide" data-act="resend">${ic("mail")} Reenviar acesso ao cliente</button>` : "";
    if (!o.can_confirm) {
      if (o.status === "review") return `<div class="card info wide">${ic("shield")}<span><b>Em análise pela MidasPay.</b> O cliente enviou o comprovativo. Assim que o pagamento for confirmado, o acesso é enviado e recebes um e-mail.</span></div>`;
      if (o.status === "pending" || o.status === "expired") return `<button class="btn red wide" data-status="cancelled">Cancelar pedido</button>`;
      return resend;
    }
    if (o.status === "paid") return `${resend}<button class="btn" data-status="pending">Desfazer confirmação</button><button class="btn red" data-status="refunded">Reembolsar</button>`;
    if (o.status === "cancelled" || o.status === "refunded") return `<button class="btn wide" data-status="pending">Reabrir pedido</button>`;
    return `<button class="btn green wide" data-status="paid">✓ Confirmar pagamento</button><button class="btn red wide" data-status="cancelled">Cancelar pedido</button>`;
  }

  // ---------- Recuperação ----------
  async function pageRecovery() {
    const r = await api("recovery");
    cache.recovery = r;
    const value = r.orders.reduce((t, o) => t + o.total, 0);
    view().innerHTML = top("Recuperação", "Ouro que ficou no rio: traz de volta quem gerou a referência e não pagou") + `
      <div class="grid g3" style="margin-bottom:14px">
        <div class="stat" style="--c:#B7791F"><span class="k">Por recuperar</span><span class="v">${r.orders.length}</span><span class="m">${kz(value)} em pedidos abertos</span></div>
        <div class="stat" style="--c:var(--paid)"><span class="k">Recuperadas</span><span class="v">${r.recovered.n}</span><span class="m">${kz(r.recovered.v)} depois de contactar</span></div>
        <a class="stat" href="#/definicoes" style="--c:var(--gold)"><span class="k">Mensagem</span><span class="v" style="font-size:16px;margin-top:8px">Editar texto</span><span class="m">em Definições</span></a>
      </div>
      <section class="card" style="padding:6px 14px"><div class="list">${r.orders.length ? r.orders.map(recRow).join("") : `<div class="empty"><b>Nada por recuperar</b>Todos os pedidos dos últimos 30 dias foram pagos ou cancelados.</div>`}</div></section>`;
  }
  function recMessage(o) {
    const r = cache.recovery;
    const link = `${o.checkout_domain ? "https://" + o.checkout_domain : r.site}/c/${o.checkout_slug}?o=${o.id}&t=${o.token}`;
    return (r.template || "").replace(/\{nome\}/g, o.customer_name.split(" ")[0]).replace(/\{produto\}/g, o.product_name || "o teu produto")
      .replace(/\{valor\}/g, kz(o.total)).replace(/\{entidade\}/g, o.pay_entity || r.entity).replace(/\{referencia\}/g, o.pay_ref || r.reference).replace(/\{link\}/g, link);
  }
  function recRow(o) {
    return `<div class="li" style="cursor:default;flex-wrap:wrap"><span class="av">${esc(initials(o.customer_name))}</span>
      <span class="t"><b>${esc(o.customer_name)} · ${kz(o.total)}</b><span>${esc(o.product_name || "")} · ${when(o.created_at)}${o.recovery_count ? ` · contactado ${o.recovery_count}×` : ""}</span></span>
      <span class="row">${pill(o.status)}
        <a class="btn wa sm" data-rec-wa="${esc(o.id)}" target="_blank" rel="noopener" href="https://wa.me/244${esc(o.customer_phone)}?text=${encodeURIComponent(recMessage(o))}">${ic("wa")} WhatsApp</a>
        ${o.customer_email ? `<button class="btn sm" data-rec-mail="${esc(o.id)}">${ic("mail")} E-mail</button>` : ""}
      </span></div>`;
  }

  // ---------- Produtos ----------
  const PTYPES = { curso: ["Curso online", "play"], ebook: ["E-book", "prod"], mentoria: ["Mentoria", "people"], comunidade: ["Comunidade", "people"], evento: ["Evento / presencial", "crown"], servico: ["Serviço / consulta", "user"], assinatura: ["Assinatura", "rec"], outro: ["Outro", "prod"] };
  const PDELIV = { area: ["Área de membros MidasPay", "O cliente entra em /aluno e vê as aulas que criares. Ideal para cursos."], link: ["Link externo", "Enviamos um link (Drive, Notion, Telegram, outra plataforma) por e-mail."], manual: ["Entrega manual", "Só enviamos as tuas instruções (ex.: vamos ligar-te para marcar)."] };
  const salesUrl = (p) => p.sales_url || (p.ck_slug ? `/p/${p.ck_slug}` : "");
  const absUrl = (u) => (/^https?:/.test(u) ? u : origin + u);
  let pFilter = "all", pSearch = "";
  const prodTabs = (k) => `<nav class="subtabs" aria-label="Produtos"><a href="#/produtos" class="${k === "produtos" ? "on" : ""}">Produtos</a><a href="#/produtos/cupoes" class="${k === "cupoes" ? "on" : ""}">Cupões</a></nav>`;
  async function pageProducts(arg) {
    if (arg === "cupoes") return pageCoupons();
    if (arg) return pageProductEdit(arg);
    const prods = await api("products");
    cache.products = prods;
    const active = prods.filter((p) => p.active), sales = prods.reduce((s, p) => s + p.sales, 0), rev = prods.reduce((s, p) => s + p.revenue, 0);
    const visits = prods.reduce((s, p) => s + (p.visits || 0), 0);
    view().innerHTML = top("Produtos", "O que as tuas mãos transformam em ouro", `<a class="btn gold" href="#/produtos/novo">${ic("plus")} Novo produto</a>`) + prodTabs("produtos") + (prods.length ? `
      <div class="pkpis">
        <div class="card"><span>Produtos à venda</span><b>${active.length}<em>/${prods.length}</em></b></div>
        <div class="card"><span>Vendas</span><b>${sales}</b></div>
        <div class="card"><span>Faturação</span><b>${kz(rev)}</b></div>
        <div class="card"><span>Conversão do checkout</span><b>${visits ? (Math.round((sales / visits) * 1000) / 10).toString().replace(".", ",") + "%" : "—"}</b></div>
      </div>
      <div class="ptools">
        <label class="psearch">${ic("search")}<span class="sr-only">Procurar produtos</span><input type="search" data-psearch placeholder="Procurar produtos…" value="${esc(pSearch)}"></label>
        <button type="button" class="btn sm" data-act="sortOn" title="Mudar a ordem dos produtos">${ic("filter")} Ordenar</button>
        <div class="pfilters" role="group" aria-label="Filtrar">${[["all", "Todos"], ["on", "À venda"], ["off", "Inativos"], ["mk", "No mercado"]].map(([k, l]) => `<button type="button" class="${pFilter === k ? "on" : ""}" data-pfilter="${k}">${l}</button>`).join("")}</div>
      </div>
      <div class="psort-bar" id="psortBar" hidden><span>${ic("arrow")} Arrasta os cartões ou usa as setas para mudar a ordem.</span><button class="btn sm" data-act="sortCancel">Cancelar</button><button class="btn sm gold" data-act="sortSave">Guardar ordem</button></div>
      <div class="pgrid" id="pgrid"></div>` : `<div class="card empty big"><span class="empty-ic">${ic("prod")}</span><b>Ainda sem produtos</b>Cria o primeiro produto: o checkout, a página de vendas e a área de membros ficam prontos automaticamente.<a class="btn gold" href="#/produtos/novo" style="margin-top:14px">${ic("plus")} Criar o meu primeiro produto</a></div>`);
    if (prods.length) paintProducts();
  }
  let pSorting = false;
  function paintProducts() {
    const box = document.getElementById("pgrid"); if (!box) return;
    box.classList.toggle("sorting", pSorting);
    const bar = document.getElementById("psortBar"); if (bar) bar.hidden = !pSorting;
    if (pSorting) {
      box.innerHTML = (cache.products || []).map((p, i, a) => `<article class="pc ps" draggable="true" data-pid="${p.id}">
        <span class="ps-h" aria-hidden="true">⋮⋮</span>${p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : `<span class="ps-ph">${esc(initials(p.name))}</span>`}
        <b>${esc(p.name)}</b><span class="ps-a"><button type="button" class="btn sm" data-mv="-1" aria-label="Subir" ${i ? "" : "disabled"}>↑</button><button type="button" class="btn sm" data-mv="1" aria-label="Descer" ${i < a.length - 1 ? "" : "disabled"}>↓</button></span></article>`).join("");
      return;
    }
    const qn = pSearch.trim().toLowerCase();
    const list = (cache.products || []).filter((p) => (pFilter === "all" || (pFilter === "on" && p.active) || (pFilter === "off" && !p.active) || (pFilter === "mk" && p.marketplace)) && (!qn || p.name.toLowerCase().includes(qn)));
    box.innerHTML = list.length ? list.map((p) => {
      const t = PTYPES[p.type] || PTYPES.outro;
      const conv = p.visits ? (Math.round((p.sales / p.visits) * 1000) / 10).toString().replace(".", ",") + "%" : "—";
      const ok = p.delivery === "area" ? p.lessons > 0 : p.delivery === "link" ? !!p.delivery_url : !!p.delivery_note;
      const warn = !(p.price > 0) ? "Sem preço: o checkout está desligado" : !ok ? (p.delivery === "area" ? "A área de membros ainda não tem aulas" : p.delivery === "link" ? "Falta o link de acesso" : "Faltam as instruções de entrega") : "";
      const su = salesUrl(p);
      return `<article class="pc">
        <a class="pc-cover" href="#/produtos/${p.id}" aria-label="Editar ${esc(p.name)}">${p.image_url ? `<img src="${esc(p.image_url)}" alt="" loading="lazy">` : `<span class="pc-ph">${esc(initials(p.name))}</span>`}
          <span class="pc-st ${p.active && p.price > 0 ? "on" : "off"}">${p.active ? (p.price > 0 ? "À venda" : "Sem preço") : "Inativo"}</span>
          ${p.marketplace ? `<span class="pc-mk">${ic("store")} Mercado · ${p.aff_pct || "—"}%</span>` : ""}</a>
        <div class="pc-b">
          <span class="ptype">${ic(t[1])}${t[0]}</span>
          <a class="pc-n" href="#/produtos/${p.id}">${esc(p.name)}</a>
          <b class="pc-p">${p.price > 0 ? kz(p.price) : "—"}</b>
          <div class="pc-rev"><span>Faturação</span><strong>${kz(p.revenue)}</strong><em>${p.revenue30 ? `${kz(p.revenue30)} nos últimos 30 dias` : "Sem vendas nos últimos 30 dias"}</em></div>
          <div class="pc-s"><span><b>${p.sales}</b>vendas${p.bump_sales ? ` · ${p.bump_sales} bump` : ""}</span><span><b>${conv}</b>conversão</span><span><b>${p.open_n ? kz(p.open_v) : "—"}</b>a aguardar</span></div>
          ${warn ? `<a class="pc-w" href="#/produtos/${p.id}">${ic("clock")} ${warn}</a>` : `<span class="pc-ok">${ic("check")} Pronto a vender</span>`}
        </div>
        <div class="pc-a">
          <a class="btn sm gold" href="#/produtos/${p.id}">${ic("edit")} Editar</a>
          ${su ? `<a class="btn sm" href="${esc(su)}" target="_blank" rel="noopener" title="Ver página de vendas">${ic("eye")}<span class="hide-s">Página</span></a>` : ""}
          ${p.ck_slug ? `<button class="btn sm" data-copy="${esc(p.ck_domain ? "https://" + p.ck_domain : origin)}/c/${esc(p.ck_slug)}" title="Copiar link do checkout">${ic("copy")}<span class="hide-s">Checkout</span></button>` : ""}
          <details class="pc-more"><summary class="btn sm" aria-label="Mais ações">${ic("more")}</summary><div class="pc-menu">
            ${p.ck_slug ? `<a href="/c/${esc(p.ck_slug)}" target="_blank" rel="noopener">${ic("open")} Abrir checkout</a>` : ""}
            ${su ? `<button type="button" data-copy="${esc(absUrl(su))}">${ic("copy")} Copiar link da página de vendas</button>` : ""}
            ${p.delivery === "area" ? `<a href="#/conteudo/${p.id}">${ic("play")} Gerir aulas</a>` : ""}
            <button type="button" data-act="dupProduct" data-id="${p.id}">${ic("copy")} Duplicar produto</button>
          </div></details>
        </div>
      </article>`;
    }).join("") : `<div class="card empty">Nenhum produto corresponde à pesquisa.</div>`;
  }
  async function pageProductEdit(arg) {
    const [pid, jump] = String(arg).split("#"); arg = pid;
    const isNew = arg === "novo";
    const [prods, cks] = await Promise.all([cache.products && !isNew ? cache.products : api("products"), isNew ? [] : api("checkouts")]);
    cache.products = prods; cache.checkouts = cks;
    const p = isNew ? {} : prods.find((x) => x.id === Number(arg));
    const ck = isNew ? null : cks.find((c) => c.product_id === p.id) || null;
    const ccfg = (ck && ck.config) || {};
    const others = prods.filter((x) => x.id !== p.id);
    const popt = (sel, none) => (none ? `<option value="">${none}</option>` : "") + others.map((x) => `<option value="${x.id}" ${Number(sel) === x.id ? "selected" : ""}>${esc(x.name)} · ${x.price > 0 ? kz(x.price) : "sem preço"}${x.active ? "" : " (inativo)"}</option>`).join("");
    const bumpRow = (b = {}) => `<div class="rep-row bump"><div class="rep-f">
      <div class="row" style="margin-bottom:6px"><b class="sp">Order bump</b><label class="check" style="margin:0"><input type="checkbox" name="b_active" ${b.active !== false ? "checked" : ""}> Ativo</label></div>
      <label class="f"><span>Produto oferecido</span><select class="in" name="b_product">${popt(b.product_id)}</select></label>
      <div class="grid g2 form2"><label class="f"><span>Título no checkout</span><input class="in" name="b_title" maxlength="80" value="${esc(b.title || "")}" placeholder="Por defeito, o nome do produto"></label>
      <label class="f"><span>Preço especial</span><div class="pfx"><input class="in" name="b_price" type="number" min="0" step="100" value="${b.price || ""}" placeholder="Preço normal"><span>Kz</span></div></label></div>
      <label class="f"><span>Frase de venda</span><input class="in" name="b_desc" maxlength="200" value="${esc(b.description || "")}" placeholder="Ex.: Junta já e poupa 40%. Só aparece nesta página."></label>
      <input type="hidden" name="b_image" value="${esc(b.image_url || "")}"></div>
      <button type="button" class="rep-x" data-rep-rm aria-label="Remover">${ic("x")}</button></div>`;
    if (!p) { location.hash = "#/produtos"; return; }
    const type = p.type || "curso", delivery = p.delivery || (p.id ? "link" : "area");
    const fee = ME ? ME.platform : { fee_pct: 0, fee_fixed: 0 };
    const su = salesUrl(p);
    const SECS = [["info", "Informações"], ["imagens", "Imagens"], ["pagina", "Página de vendas"], ["entrega", "Entrega"], ...(ck ? [["ofertas", "Order bumps e upsell"]] : []), ["afiliados", "Afiliados"], ...(p.id ? [["links", "Links e ações"]] : [])];
    view().innerHTML = `
      <div class="pe-top">
        <a class="pe-back" href="#/produtos">${ic("arrow")} Produtos</a>
        <div class="pe-h"><h1>${isNew ? "Novo produto" : esc(p.name)}</h1>${isNew ? "" : `<span class="pill ${p.active ? "s-paid" : "s-expired"}">${p.active ? "Ativo" : "Inativo"}</span>`}</div>
        <div class="pe-act">${su ? `<a class="btn" href="${esc(su)}" target="_blank" rel="noopener" title="Ver página de vendas">${ic("eye")}<span class="pe-lbl">Ver página de vendas</span></a>` : ""}<button class="btn gold" type="submit" form="pform">${isNew ? "Criar produto" : "Guardar"}</button></div>
      </div>
      ${isNew ? "" : `<div class="pe-stats">
        <div class="card"><span>Faturação total</span><b>${kz(p.revenue)}</b></div>
        <div class="card"><span>Últimos 30 dias</span><b>${kz(p.revenue30)}</b></div>
        <div class="card"><span>Vendas</span><b>${p.sales}</b>${p.bump_sales ? `<em>${p.bump_sales} como order bump (${kz(p.bump_revenue)})</em>` : ""}</div>
        <div class="card"><span>A aguardar pagamento</span><b>${kz(p.open_v)}</b><em>${p.open_n} ${p.open_n === 1 ? "pedido" : "pedidos"}</em></div>
      </div>`}
      <nav class="pe-nav" aria-label="Secções">${SECS.map(([k, l], i) => `<a href="#pe-${k}" data-pe-nav="${k}" class="${i ? "" : "on"}">${l}</a>`).join("")}</nav>
      <div class="pe-grid">
      <form id="pform" class="pe-form" novalidate>
        <section class="card pe-sec" id="pe-info"><h2>Informações</h2>
          <div class="sect">O que vais vender?</div>
          <div class="chips">${Object.entries(PTYPES).map(([k, [l, i]]) => `<label class="chip"><input type="radio" name="type" value="${k}" ${type === k ? "checked" : ""}>${ic(i)}<span>${l}</span></label>`).join("")}</div>
          <label class="f"><span>Nome do produto</span><input class="in" name="name" value="${esc(p.name || "")}" required maxlength="120" placeholder="Ex.: Curso de Excel do Zero ao Avançado"></label>
          <div class="grid g2 form2">
            <label class="f"><span>Preço</span><div class="pfx"><input class="in" name="price" type="number" min="0" step="100" inputmode="numeric" value="${p.price || ""}" placeholder="Ex.: 9900"><span>Kz</span></div><small id="netHint">&nbsp;</small></label>
            <label class="f"><span>Garantia</span><div class="pfx"><input class="in" name="guarantee_days" type="number" min="0" max="365" value="${p.guarantee_days ?? 7}"><span>dias</span></div><small>Aparece no checkout e na página. 0 esconde.</small></label>
          </div>
          <label class="f"><span>Descrição</span><textarea class="in" name="description" maxlength="600" rows="4" placeholder="Para quem é e o que a pessoa vai conseguir.">${esc(p.description || "")}</textarea><small><span data-count="description">0</span>/600</small></label>
          <label class="check"><input type="checkbox" name="active" ${p.active !== false ? "checked" : ""}> Produto ativo (à venda)</label>
        </section>
        <section class="card pe-sec" id="pe-imagens"><h2>Imagens</h2>
          <div class="pe-img">
            <div><div class="sect">Capa (quadrada, 1080 × 1080)</div>${imgPick("image_url", p.image_url, true)}</div>
            <div><div class="sect">Galeria <em class="muted">(até 6, aparecem na página de vendas)</em></div>${galleryPick(p.gallery || [])}</div>
          </div>
        </section>
        <section class="card pe-sec" id="pe-pagina"><h2>Página de vendas</h2>
          <div class="radios">
            <label class="radio"><input type="radio" name="sp_mode" value="auto" ${p.sales_url ? "" : "checked"}><span><b>Página automática da MidasPay</b><small>Criada com a capa, a galeria, o título e os benefícios abaixo.${p.ck_slug ? ` Fica em ${esc(origin)}/p/${esc(p.ck_slug)}` : ""}</small></span></label>
            <label class="radio"><input type="radio" name="sp_mode" value="own" ${p.sales_url ? "checked" : ""}><span><b>A minha própria página</b><small>Uma página tua (site, VSL, landing). Os botões dela devem levar ao checkout.</small></span></label>
          </div>
          <div data-sp="own"><label class="f"><span>Endereço da tua página de vendas</span><input class="in" name="sales_url" value="${esc(p.sales_url || "")}" placeholder="https://… ou /"></label></div>
          <div data-sp="auto">
            <label class="f"><span>Título de venda <em class="muted">(opcional)</em></span><input class="in" name="headline" value="${esc(p.headline || "")}" maxlength="160" placeholder="Ex.: Aprende Excel em 30 dias, mesmo que nunca tenhas aberto uma folha de cálculo"></label>
            <label class="f"><span>O que a pessoa recebe <em class="muted">(um benefício por linha)</em></span><textarea class="in" name="benefits" rows="5" maxlength="1500" placeholder="42 aulas em vídeo&#10;Certificado de conclusão&#10;Grupo de alunos no WhatsApp">${esc(p.benefits || "")}</textarea></label>
            <div class="sect">Depoimentos <em class="muted">(até 6)</em></div>
            <p class="small muted" style="margin:-4px 0 10px">Usa só depoimentos reais, com autorização da pessoa. Resultados inventados podem bloquear os teus anúncios.</p>
            <div class="rep" data-rep="tst">${(p.testimonials || []).map(tstRow).join("")}</div>
            <button type="button" class="btn sm" data-rep-add="tst">${ic("plus")} Adicionar depoimento</button>
            <div class="sect" style="margin-top:18px">Perguntas frequentes <em class="muted">(até 8)</em></div>
            <div class="rep" data-rep="faq">${(p.faq || []).map(faqRow).join("")}</div>
            <button type="button" class="btn sm" data-rep-add="faq">${ic("plus")} Adicionar pergunta</button>
          </div>
        </section>
        <section class="card pe-sec" id="pe-entrega"><h2>Entrega</h2>
          <div class="radios">${Object.entries(PDELIV).map(([k, [l, d]]) => `<label class="radio"><input type="radio" name="delivery" value="${k}" ${delivery === k ? "checked" : ""}><span><b>${l}</b><small>${d}</small></span></label>`).join("")}</div>
          <div data-show="link"><label class="f"><span>Link de acesso</span><div class="row" style="gap:8px"><input class="in" name="delivery_url" value="${esc(p.delivery_url || "")}" placeholder="https://…" style="flex:1"><button type="button" class="btn sm" data-act="pdfUp">Carregar PDF</button></div><small>Enviado por e-mail e WhatsApp ao cliente quando o pagamento é confirmado. Podes colar um link ou carregar um PDF (até 4 MB).</small></label></div>
          <label class="f"><span>Instruções no e-mail de acesso <em class="muted">(opcional)</em></span><textarea class="in" name="delivery_note" maxlength="1500" rows="3" placeholder="Ex.: Entra no grupo do Telegram com este link… / A secretária vai ligar-te para marcar.">${esc(p.delivery_note || "")}</textarea></label>
          ${p.id && delivery === "area" ? `<a class="btn sm dark" href="#/conteudo/${p.id}">${ic("play")} Gerir aulas (${p.lessons || 0})</a>` : ""}
        </section>
        ${ck ? `<section class="card pe-sec" id="pe-ofertas"><h2>Order bumps e upsell</h2>
          <div class="sect">Order bumps <em class="muted">(até 3, aparecem no checkout com uma caixa para marcar)</em></div>
          ${others.length ? `<div class="rep" data-rep="bump">${(ccfg.bumps || []).map(bumpRow).join("")}</div>
          <button type="button" class="btn sm" data-act="addBumpRow">${ic("plus")} Adicionar order bump</button>` : `<p class="small muted">Cria outro produto (por ex. um e-book ou uma aula extra) para o poderes oferecer aqui.</p>`}
          <div class="sect" style="margin-top:20px">Upsell <em class="muted">(depois de o cliente enviar o comprovativo)</em></div>
          <label class="f"><span>Oferecer a seguir</span><select class="in" name="upsell_product_id">${popt(ccfg.upsell_product_id, "Nenhum: o cliente fica na página de confirmação")}</select><small>O cliente vai para a página de vendas desse produto, com a mensagem "uma oferta só para ti".</small></label>
          <div data-show="down"><label class="f"><span>Se recusar, oferecer (downsell)</span><select class="in" name="downsell_product_id">${popt(ccfg.downsell_product_id, "Nenhum")}</select><small>Uma opção mais barata, para quem disse "Não, obrigado".</small></label></div>
          <details class="drop-link"${ccfg.redirect_url ? " open" : ""}><summary>Usar uma página minha em vez disso</summary><input class="in" name="redirect_url" value="${esc(ccfg.redirect_url || "")}" placeholder="Ex.: /upsell ou https://…"><small class="muted">Se preencheres, tem prioridade sobre o upsell acima.</small></details>
        </section>` : ""}
        <section class="card pe-sec" id="pe-afiliados"><h2>Afiliados</h2>
          <label class="check"><input type="checkbox" name="marketplace" ${p.marketplace ? "checked" : ""}> Mostrar no Mercado MidasPay para afiliados venderem</label>
          <label class="f" data-show="mk"><span>Comissão dos afiliados neste produto</span><div class="pfx"><input class="in" name="aff_pct" type="number" min="0" max="90" value="${p.aff_pct || ""}" placeholder="Ex.: 40"><span>%</span></div><small id="affHint">Vazio = a comissão padrão das Definições.</small></label>
        </section>
        ${p.id ? `<section class="card pe-sec" id="pe-links"><h2>Links e ações</h2>
          ${p.ck_slug ? `<div class="sect">Checkout</div><div class="linkbox"><code>${esc(p.ck_domain ? "https://" + p.ck_domain : origin)}/c/${esc(p.ck_slug)}</code><a class="btn sm" href="${esc(p.ck_domain ? "https://" + p.ck_domain : "")}/c/${esc(p.ck_slug)}" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button type="button" class="btn sm" data-copy="${esc(p.ck_domain ? "https://" + p.ck_domain : origin)}/c/${esc(p.ck_slug)}">Copiar</button></div>` : ""}
          ${su ? `<div class="sect">Página de vendas</div><div class="linkbox"><code>${esc(absUrl(su))}</code><a class="btn sm" href="${esc(su)}" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button type="button" class="btn sm" data-copy="${esc(absUrl(su))}">Copiar</button></div>` : ""}
          <div class="row" style="margin-top:16px;flex-wrap:wrap;gap:8px"><a class="btn sm" href="#/checkouts">${ic("cart")} Personalizar checkout</a><button type="button" class="btn sm" data-act="dupProduct" data-id="${p.id}">${ic("copy")} Duplicar</button><button type="button" class="btn sm red" data-act="delProduct" data-id="${p.id}">Apagar produto</button></div>
        </section>` : ""}
        <div class="pe-save"><span class="pe-dirty" id="peDirty"></span><button class="btn gold" type="submit">${isNew ? "Criar produto" : "Guardar alterações"}</button></div>
      </form>
      <aside class="pe-prev" aria-label="Pré-visualização"><div class="card">
        <div class="pe-prev-img" id="pvImg"></div>
        <span class="ptype" id="pvType"></span><b class="pe-prev-n" id="pvName"></b><span class="pe-prev-p" id="pvPrice"></span>
        <small class="muted" id="pvNet"></small>
      </div><p class="muted small">Assim aparece no Mercado e na página de vendas.</p></aside>
      </div>`;
    const f = document.getElementById("pform");
    window.__bumpRow = () => bumpRow();
    if (jump && document.getElementById("pe-" + jump)) setTimeout(() => document.getElementById("pe-" + jump).scrollIntoView({ block: "start" }), 60);
    let dirty = false;
    const sync = () => {
      const d = (f.querySelector('[name="delivery"]:checked') || {}).value;
      f.querySelector('[data-show="link"]').hidden = d !== "link";
      f.querySelector('[data-show="mk"]').hidden = !f.marketplace.checked;
      if (f.upsell_product_id) f.querySelector('[data-show="down"]').hidden = !f.upsell_product_id.value;
      const own = f.querySelector('[name="sp_mode"]:checked').value === "own";
      f.querySelector('[data-sp="own"]').hidden = !own; f.querySelector('[data-sp="auto"]').hidden = own;
      const price = Number(f.price.value) || 0;
      const net = price - Math.round(price * (fee.fee_pct || 0) / 100) - (fee.fee_fixed || 0);
      const hint = price > 0 && (fee.fee_pct || fee.fee_fixed) ? `Recebes cerca de <b>${kz(net)}</b> por venda (taxa ${String(fee.fee_pct).replace(".", ",")}%${fee.fee_fixed ? ` + ${kz(fee.fee_fixed)}` : ""}).` : price > 0 ? "Sem taxa na tua conta." : "Com o preço a 0, o checkout fica desligado.";
      f.querySelector("#netHint").innerHTML = hint;
      const pct = Number(f.aff_pct.value) || 0;
      f.querySelector("#affHint").innerHTML = pct && price ? `O afiliado ganha <b>${kz(Math.round(net * pct / 100))}</b> por venda.` : "Vazio = a comissão padrão das Definições.";
      f.querySelector('[data-count="description"]').textContent = f.description.value.length;
      const t = PTYPES[f.type.value] || PTYPES.outro;
      document.getElementById("pvImg").style.backgroundImage = f.image_url.value ? `url('${f.image_url.value.replace(/'/g, "%27")}')` : "";
      document.getElementById("pvImg").textContent = f.image_url.value ? "" : initials(f.name.value || "P");
      document.getElementById("pvType").innerHTML = ic(t[1]) + t[0];
      document.getElementById("pvName").textContent = f.name.value || "Nome do produto";
      document.getElementById("pvPrice").textContent = price > 0 ? kz(price) : "Sem preço";
      document.getElementById("pvNet").innerHTML = price > 0 && (fee.fee_pct || fee.fee_fixed) ? `Recebes ${kz(net)}` : "";
    };
    const mark = () => { dirty = true; document.getElementById("peDirty").textContent = "Alterações por guardar"; };
    f.addEventListener("input", () => { sync(); mark(); }); f.addEventListener("change", () => { sync(); mark(); }); f.addEventListener("imgchange", () => { sync(); mark(); });
    sync();
    const nav = view().querySelector(".pe-nav");
    nav.addEventListener("click", (e) => {
      const a = e.target.closest("[data-pe-nav]"); if (!a) return; e.preventDefault();
      document.getElementById("pe-" + a.dataset.peNav).scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) nav.querySelectorAll("a").forEach((a) => a.classList.toggle("on", "pe-" + a.dataset.peNav === e.target.id)); }), { rootMargin: "-30% 0px -60% 0px" });
      f.querySelectorAll(".pe-sec").forEach((s) => io.observe(s));
    }
    const leave = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", leave);
    window.addEventListener("hashchange", () => window.removeEventListener("beforeunload", leave), { once: true });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!f.name.value.trim()) { f.name.focus(); return toast("Dá um nome ao produto.", true); }
      if (view().querySelector(".drop.busy")) return toast("Espera que as imagens acabem de enviar.", true);
      const own = f.querySelector('[name="sp_mode"]:checked').value === "own";
      if (own && !f.sales_url.value.trim()) { f.sales_url.focus(); return toast("Escreve o endereço da tua página de vendas.", true); }
      const btns = [...document.querySelectorAll('[form="pform"],#pform button[type="submit"]')]; btns.forEach((b) => (b.disabled = true));
      try {
        const body = { id: p.id, name: f.name.value, price: Number(f.price.value), description: f.description.value, image_url: f.image_url.value, delivery_url: f.delivery_url.value, delivery_note: f.delivery_note.value,
          active: f.active.checked, type: f.type.value, delivery: f.delivery.value, marketplace: f.marketplace.checked, aff_pct: Number(f.aff_pct.value) || 0, guarantee_days: Number(f.guarantee_days.value),
          sales_url: own ? f.sales_url.value.trim() : "", headline: f.headline.value, benefits: f.benefits.value,
          gallery: [...f.querySelectorAll('[name="gallery"]')].map((i) => i.value).filter(Boolean),
          testimonials: [...f.querySelectorAll('[data-rep="tst"] .rep-row')].map((r) => ({ name: r.querySelector('[name="t_name"]').value, result: r.querySelector('[name="t_result"]').value, text: r.querySelector('[name="t_text"]').value, photo: r.querySelector('[name="t_photo"]').value })).filter((t) => t.name.trim() || t.text.trim()),
          faq: [...f.querySelectorAll('[data-rep="faq"] .rep-row')].map((r) => ({ q: r.querySelector('[name="f_q"]').value, a: r.querySelector('[name="f_a"]').value })).filter((x) => x.q.trim() || x.a.trim()) };
        if (body.testimonials.some((t) => !t.name.trim() || !t.text.trim())) throw new Error("Cada depoimento precisa do nome e do texto.");
        if (body.faq.some((x) => !x.q.trim() || !x.a.trim())) throw new Error("Cada pergunta precisa da resposta.");
        let ckBody = null;
        if (ck) {
          const bumps = [...f.querySelectorAll('[data-rep="bump"] .rep-row')].map((r) => ({ product_id: Number(r.querySelector('[name="b_product"]').value), title: r.querySelector('[name="b_title"]').value,
            description: r.querySelector('[name="b_desc"]').value, price: Number(r.querySelector('[name="b_price"]').value) || 0, image_url: r.querySelector('[name="b_image"]').value, active: r.querySelector('[name="b_active"]').checked }));
          if (new Set(bumps.map((b) => b.product_id)).size < bumps.length) throw new Error("Há um order bump repetido.");
          ckBody = { id: ck.id, slug: ck.slug, product_id: ck.product_id, active: ck.active, config: Object.assign({}, ccfg, { bumps,
            upsell_product_id: Number(f.upsell_product_id.value) || 0, downsell_product_id: Number(f.downsell_product_id.value) || 0, redirect_url: f.redirect_url.value.trim() }) };
        }
        const row = await api("product_save", body);
        if (ckBody) await api("checkout_save", ckBody);
        dirty = false; cache.products = null;
        toast(isNew ? "Produto criado, com checkout e página de vendas ✨" : "Produto guardado");
        refreshMe();
        if (isNew && row.delivery === "area") location.hash = "#/conteudo/" + row.id;
        else if (isNew) location.hash = "#/produtos/" + row.id;
        else route();
      } catch (x) { toast(x.message, true); btns.forEach((b) => (b.disabled = false)); }
    });
  }
  function tstRow(t = {}) {
    return `<div class="rep-row tst"><div class="tst-ph">${imgPick("t_photo", t.photo || "", true)}</div><div class="tst-f">
      <div class="grid g2 form2"><label class="f"><span>Nome</span><input class="in" name="t_name" maxlength="60" value="${esc(t.name || "")}" placeholder="Ex.: Ana, Luanda"></label>
      <label class="f"><span>Destaque <em class="muted">(opcional)</em></span><input class="in" name="t_result" maxlength="50" value="${esc(t.result || "")}" placeholder="Ex.: Cliente desde 2025"></label></div>
      <label class="f"><span>Depoimento</span><textarea class="in" name="t_text" maxlength="400" rows="3" placeholder="O que a pessoa disse, com as palavras dela.">${esc(t.text || "")}</textarea></label></div>
      <button type="button" class="rep-x" data-rep-rm aria-label="Remover">${ic("x")}</button></div>`;
  }
  function faqRow(x = {}) {
    return `<div class="rep-row"><div class="rep-f"><label class="f"><span>Pergunta</span><input class="in" name="f_q" maxlength="160" value="${esc(x.q || "")}" placeholder="Ex.: Como recebo o acesso?"></label>
      <label class="f"><span>Resposta</span><textarea class="in" name="f_a" maxlength="800" rows="2" placeholder="Ex.: Logo que o pagamento é confirmado, recebes o acesso no teu e-mail.">${esc(x.a || "")}</textarea></label></div>
      <button type="button" class="rep-x" data-rep-rm aria-label="Remover">${ic("x")}</button></div>`;
  }
  // Imagens: tocar/arrastar para enviar (comprimidas no navegador); o link fica como alternativa
  function imgPick(name, val, square) {
    return `<div class="drop${square ? " sq" : ""}${val ? " has" : ""}" data-drop>
      <div class="drop-pv" style="${val ? `background-image:url('${esc(val)}')` : ""}"></div>
      <div class="drop-empty">${ic("cam")}<b>Toca para escolher uma imagem</b><small>ou arrasta-a para aqui · JPG, PNG ou WEBP</small></div>
      <div class="drop-busy"><i></i>A enviar…</div>
      <input type="file" accept="image/*" class="drop-file" aria-label="Escolher imagem">
      <div class="drop-acts"><button type="button" class="btn sm" data-drop-pick>Trocar</button><button type="button" class="btn sm" data-drop-rm>Remover</button></div>
    </div>
    <details class="drop-link"${val && !/^\/api\/p\?a=file/.test(val) ? " open" : ""}><summary>Usar um link em vez de enviar</summary><input class="in" name="${name}" value="${esc(val || "")}" placeholder="https://…"></details>`;
  }
  function galleryPick(list) {
    const tile = (u) => `<div class="gal-t" style="background-image:url('${esc(u)}')"><input type="hidden" name="gallery" value="${esc(u)}"><button type="button" class="gal-x" data-gal-rm aria-label="Remover imagem">${ic("x")}</button></div>`;
    return `<div class="gal" data-gal>${list.map(tile).join("")}<label class="gal-add"${list.length >= 6 ? " hidden" : ""}>${ic("plus")}<span>Adicionar</span><input type="file" accept="image/*" multiple data-gal-add aria-label="Adicionar imagens à galeria"></label></div>`;
  }
  async function compressImage(file) {
    if (!/^image\//.test(file.type)) throw new Error("Escolhe um ficheiro de imagem.");
    if (file.type === "image/gif") { if (file.size > 4 * 1024 * 1024) throw new Error("O GIF tem mais de 4 MB."); return file; }
    let src;
    try { src = await createImageBitmap(file); }
    catch (_) {
      src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("Não foi possível ler esta imagem. Experimenta outra.")); im.src = URL.createObjectURL(file); });
    }
    const W = src.width || src.naturalWidth, H = src.height || src.naturalHeight, max = 1600, k = Math.min(1, max / Math.max(W, H));
    const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * k);
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    const blob = (t, qq) => new Promise((ok) => c.toBlob(ok, t, qq));
    let out = await blob("image/webp", 0.85);
    if (!out || out.type !== "image/webp") out = await blob("image/jpeg", 0.86);
    if (!out) throw new Error("Não foi possível preparar a imagem.");
    if (file.size < out.size && file.size <= 4 * 1024 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type) && k === 1) return file;
    if (out.size > 4 * 1024 * 1024) throw new Error("A imagem continua grande demais. Experimenta outra.");
    return out;
  }

  // ---------- Checkouts ----------
  async function pageCheckouts() {
    const [cks, prods] = await Promise.all([api("checkouts"), api("products")]);
    cache.checkouts = cks; cache.products = prods;
    view().innerHTML = top("Checkouts", "Os portões por onde o ouro entra no teu reino", `<button class="btn gold" data-act="newCheckout">${ic("plus")} Novo checkout</button>`) + `
      <div class="grid g2 stack">${cks.map((c) => {
        const conv = c.visits ? Math.round((c.paid / c.visits) * 1000) / 10 : 0;
        const cfg = c.config || {};
        return `<section class="card">
          ${cfg.banner_url ? `<div style="aspect-ratio:12/5;border-radius:12px;background:#1C1712 url('${esc(cfg.banner_url)}') center/cover;margin-bottom:12px"></div>` : ""}
          <div class="row"><div class="sp"><b style="font-size:16px">${esc(cfg.title || c.product_name)}</b><div class="muted small">${esc(c.product_name)} · ${c.product_price > 0 ? kz(c.product_price) : "sem preço"}${(cfg.bumps || []).length ? ` · ${cfg.bumps.length} order bump${cfg.bumps.length > 1 ? "s" : ""}` : ""}</div></div>
          ${c.active && c.product_price > 0 ? `<span class="pill s-paid">Ativo</span>` : `<span class="pill s-expired">Desligado</span>`}</div>
          <div class="kpis"><span><b>${c.visits}</b> visitas</span><span><b>${c.orders}</b> pedidos</span><span><b>${c.paid}</b> pagos</span><span><b>${conv}%</b> conversão</span></div>
          ${(cfg.bumps || []).length ? `<div class="bumplist">${cfg.bumps.map((b, i) => {
            const p = prods.find((x) => x.id === b.product_id) || {};
            const on = b.active !== false;
            return `<div class="bumprow"><span class="t"><b>${esc(b.title || p.name || "Order bump")}</b><span>+ ${kz(b.price || p.price)}</span></span>
              <button type="button" class="switch${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="Ligar ou desligar este order bump" data-bump-toggle="${c.id}:${i}:${on ? 0 : 1}"><i></i></button></div>`;
          }).join("")}</div>` : ""}
          <div class="linkbox"><code>${esc((c.config || {}).domain ? "https://" + c.config.domain : origin)}/c/${esc(c.slug)}</code><a class="btn sm" href="${esc((c.config || {}).domain ? "https://" + c.config.domain : "")}/c/${esc(c.slug)}" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button class="btn sm" data-copy="${esc((c.config || {}).domain ? "https://" + c.config.domain : origin)}/c/${esc(c.slug)}">Copiar</button></div>
          <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap"><button class="btn sm dark" data-edit-checkout="${c.id}">Personalizar</button><a class="btn sm" href="#/produtos/${c.product_id}#ofertas">${ic("plus")} Order bumps e upsell</a></div>
        </section>`;
      }).join("") || `<div class="card empty"><b>Ainda sem checkouts</b>Cria um produto primeiro.</div>`}</div>`;
  }
  function checkoutModal(c = {}) {
    const prods = cache.products || [];
    const cfg = c.config || { guarantee_days: 7, ask_email: true, bumps: [] };
    const opts = (sel) => prods.map((p) => `<option value="${p.id}" ${Number(sel) === p.id ? "selected" : ""}>${esc(p.name)} (${kz(p.price)})</option>`).join("");
    const bumpBlock = (b, i) => `<div class="bumped" data-bump="${i}">
      <div class="row" style="margin-bottom:10px"><b class="sp">Order bump ${i + 1}</b><label class="check" style="margin:0"><input type="checkbox" name="b_active" ${b.active !== false ? "checked" : ""}> Ativo</label><button type="button" class="btn sm red" data-act="rmBump">Remover</button></div>
      <label class="f"><span>Produto oferecido</span><select class="in" name="b_product">${opts(b.product_id)}</select></label>
      <label class="f"><span>Título no checkout</span><input class="in" name="b_title" value="${esc(b.title || "")}" placeholder="Por defeito, o nome do produto"></label>
      <label class="f"><span>Frase de venda</span><input class="in" name="b_desc" value="${esc(b.description || "")}" placeholder="Ex.: Acelera os teus resultados com…"></label>
      <div class="grid g2 form2"><label class="f"><span>Preço especial</span><div class="pfx"><input class="in" name="b_price" type="number" min="0" step="100" value="${b.price || ""}" placeholder="Preço normal"><span>Kz</span></div></label>
      <label class="f"><span>Imagem</span><input class="in" name="b_image" value="${esc(b.image_url || "")}" placeholder="Por defeito, a do produto"></label></div>
    </div>`;
    modal(c.id ? "Personalizar checkout" : "Novo checkout", `
      <div class="sect">Endereço e produto</div>
      <label class="f"><span>Endereço</span><div class="pfx"><span>/c/</span><input class="in" name="slug" value="${esc(c.slug || "")}" required placeholder="nome-do-produto"></div></label>
      <label class="f"><span>Produto principal</span><select class="in" name="product_id">${opts(c.product_id)}</select></label>
      <div class="sect">Aparência</div>
      <label class="f"><span>Banner (1200 × 500)</span>${imgPick("banner_url", cfg.banner_url)}</label>
      <label class="f"><span>Título</span><input class="in" name="title" value="${esc(cfg.title || "")}" placeholder="Por defeito, o nome do produto"></label>
      <label class="f"><span>Subtítulo</span><input class="in" name="subtitle" value="${esc(cfg.subtitle || "")}" maxlength="220"></label>
      <div class="grid g2 form2">
        <label class="f"><span>Texto do botão</span><input class="in" name="cta_text" value="${esc(cfg.cta_text || "")}" placeholder="Gerar a minha referência"></label>
        <label class="f"><span>Dias de garantia</span><input class="in" name="guarantee_days" type="number" min="0" max="365" value="${cfg.guarantee_days ?? 7}"><small>0 esconde a garantia.</small></label>
      </div>
      <label class="f"><span>Nota no rodapé</span><input class="in" name="footer_note" value="${esc(cfg.footer_note || "")}" maxlength="240" placeholder="Ex.: Este produto não substitui acompanhamento médico."></label>
      <label class="check"><input type="checkbox" name="ask_email" ${cfg.ask_email !== false ? "checked" : ""}> Pedir e-mail ao cliente (necessário para enviar o acesso)</label>
      <div class="sect">Order bumps</div>
      <div id="bumps">${(cfg.bumps || []).map(bumpBlock).join("")}</div>
      <button type="button" class="btn sm" data-act="addBump" ${prods.length < 2 ? "disabled" : ""}>${ic("plus")} Adicionar order bump</button>
      <div class="sect" style="margin-top:16px">Depois do comprovativo</div>
      <label class="f"><span>Enviar o cliente para</span><input class="in" name="redirect_url" value="${esc(cfg.redirect_url || "")}" placeholder="Ex.: /upsell"><small>Página de upsell ou de obrigado. Vazio = fica no checkout.</small></label>
      <div class="sect" style="margin-top:16px">Domínio do checkout</div>
      <label class="f"><span>Domínio próprio (opcional)</span><input class="in mono" name="domain" value="${esc(cfg.domain || "")}" placeholder="Ex.: checkout.amarca.com"><small>Os links de recuperação de vendas (WhatsApp e e-mail) e o link para partilhar usam este domínio. Tem de estar ligado ao projeto na Vercel. Vazio = domínio da MidasPay.</small></label>
      <label class="f"><span>Marca nos e-mails ao cliente (opcional)</span><input class="in" name="brand" value="${esc(cfg.brand || "")}" placeholder="Ex.: Código Drop"><small>Os e-mails de pedido e de acesso saem com esta marca em vez da MidasPay.</small></label>
      <label class="f"><span>Logótipo dos e-mails (opcional)</span><input class="in mono" name="brand_logo" value="${esc(cfg.brand_logo || "")}" placeholder="https://…/logo.png"><small>Imagem PNG com 40 px de altura (ou 80 px para ecrãs nítidos), em fundo escuro.</small></label>
      <label class="f"><span>E-mail de envio da marca (opcional)</span><input class="in mono" name="brand_from" value="${esc(cfg.brand_from || "")}" placeholder="vendas@amarca.com"><small>O domínio tem de estar verificado na Resend. Se falhar, envia pelo e-mail da plataforma.</small></label>
      <label class="check"><input type="checkbox" name="active" ${c.active !== false ? "checked" : ""}> Checkout ativo</label>
    `, async (f) => {
      const bumps = [...f.querySelectorAll("[data-bump]")].map((d) => ({
        product_id: Number(d.querySelector('[name="b_product"]').value), title: d.querySelector('[name="b_title"]').value,
        description: d.querySelector('[name="b_desc"]').value, price: Number(d.querySelector('[name="b_price"]').value) || 0, image_url: d.querySelector('[name="b_image"]').value,
        active: d.querySelector('[name="b_active"]').checked,
      }));
      await api("checkout_save", { id: c.id, slug: f.slug.value, product_id: Number(f.product_id.value), active: f.active.checked, config: {
        banner_url: f.banner_url.value, title: f.title.value, subtitle: f.subtitle.value, cta_text: f.cta_text.value, guarantee_days: Number(f.guarantee_days.value),
        footer_note: f.footer_note.value, ask_email: f.ask_email.checked, redirect_url: f.redirect_url.value, bumps, badges: cfg.badges || [],
        upsell_product_id: cfg.upsell_product_id || 0, downsell_product_id: cfg.downsell_product_id || 0, coupons: cfg.coupons, accent: cfg.accent, domain: f.domain.value,
        brand: f.brand.value, brand_logo: f.brand_logo.value, brand_from: f.brand_from.value, brand_banner: cfg.brand_banner || "", brand_site: cfg.brand_site || "", brand_support: cfg.brand_support || "", brand_color: cfg.brand_color || "", brand_accent: cfg.brand_accent || "", brand_ink: cfg.brand_ink || "" } });
      toast("Checkout guardado");
      route();
    }, c.id ? `<button type="button" class="btn red" data-act="delCheckout" data-id="${c.id}">Apagar</button>` : "");
    const mb = document.querySelector(".modal");
    mb.addEventListener("click", (e) => {
      if (e.target.closest('[data-act="addBump"]')) {
        const box = mb.querySelector("#bumps");
        if (box.children.length >= 3) return toast("Máximo de 3 order bumps por checkout.", true);
        box.insertAdjacentHTML("beforeend", bumpBlock({ product_id: (prods.find((p) => p.id !== Number(mb.querySelector('[name="product_id"]').value)) || {}).id }, box.children.length));
      }
      if (e.target.closest('[data-act="rmBump"]')) e.target.closest("[data-bump]").remove();
    });
  }

  // ---------- Rastreamento ----------
  const UTM_PATTERN = "utm_source=FB&utm_campaign={{campaign.name}}|{{campaign.id}}&utm_medium={{adset.name}}|{{adset.id}}&utm_content={{ad.name}}|{{ad.id}}&utm_term={{placement}}";
  // ---------- Integrações ----------
  const intBack = () => `<a class="pe-back" href="#/integracoes" style="margin-bottom:8px">${ic("arrow")} Integrações</a>`;
  const INT = {
    meta: { n: "Pixel da Meta", c: "#1877F2", l: "M", d: "Mais um pixel da Meta, para todos os produtos ou só para alguns. Com o token, os eventos também vão pelo servidor." },
    utmify: { n: "Utmify", c: "#1A3BD8", l: "U", d: "Cada venda (gerada, paga, cancelada, reembolsada) vai para o teu painel da Utmify, com as UTMs das campanhas." },
    tiktok: { n: "Pixel do TikTok", c: "#111", l: "T", d: "Rastreia visitas, checkout e pagamento nas tuas campanhas do TikTok." },
    google: { n: "Google Analytics / Ads", c: "#EA4335", l: "G", d: "Etiqueta G- (Analytics 4) ou AW- (Google Ads) nas páginas e no checkout." },
  };
  const BRAND = {"meta":["M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z","#0467DF","#fff"],"tiktok":["M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z","#fff","#000"],"google":["M22.84 2.9982v17.9987c.0086 1.6473-1.3197 2.9897-2.967 2.9984a2.9808 2.9808 0 01-.3677-.0208c-1.528-.226-2.6477-1.5558-2.6105-3.1V3.1204c-.0369-1.5458 1.0856-2.8762 2.6157-3.1 1.6361-.1915 3.1178.9796 3.3093 2.6158.014.1201.0208.241.0202.3619zM4.1326 18.0548c-1.6417 0-2.9726 1.331-2.9726 2.9726C1.16 22.6691 2.4909 24 4.1326 24s2.9726-1.3309 2.9726-2.9726-1.331-2.9726-2.9726-2.9726zm7.8728-9.0098c-.0171 0-.0342 0-.0513.0003-1.6495.0904-2.9293 1.474-2.891 3.1256v7.9846c0 2.167.9535 3.4825 2.3505 3.763 1.6118.3266 3.1832-.7152 3.5098-2.327.04-.1974.06-.3983.0593-.5998v-8.9585c.003-1.6474-1.33-2.9852-2.9773-2.9882z","#E37400","#fff"]};
  // Logótipos das ferramentas (ícones de marca do Simple Icons; Utmify a partir do logótipo oficial)
  const mark = (k, big) => {
    const cls = `int-mk${big ? " big" : ""}`;
    if (k === "utmify") return `<span class="${cls} int-utm" role="img" aria-label="Utmify"><i></i></span>`;
    const b = BRAND[k];
    if (b) return `<span class="${cls}" style="background:${b[2]}" role="img" aria-label="${esc((INT[k] || {}).n || k)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${b[1]}" d="${b[0]}"/></svg></span>`;
    const m = INT[k] || { c: "#B8860B", l: "W" };
    return `<span class="${cls}" style="background:${m.c}">${m.l}</span>`;
  };
  async function pageIntegrations(arg) {
    if (arg === "meta") return pageTracking();
    if (arg === "webhooks") return pageHooks();
    const [list, prods, st, wh] = await Promise.all([api("integrations"), api("products"), api("settings"), api("webhooks")]);
    cache.ints = list; cache.products = prods;
    const pname = (ids) => !ids.length ? "Todos os produtos" : ids.map((id) => (prods.find((p) => p.id === id) || { name: "Produto apagado" }).name).join(", ");
    const count = (k) => list.filter((i) => i.kind === k).length;
    const metaOn = !!st.meta_pixel_id;
    // Se já existe, o botão principal edita; "+ Outra" cria mais uma (por ex. outro painel ou outro pixel por produto)
    const act = (k, addLabel, again) => {
      const first = list.find((i) => i.kind === k);
      return first ? `<button class="btn sm gold" data-int-edit="${first.id}">${ic("edit")} ${count(k) > 1 ? "Editar a 1.ª" : "Editar"}</button><button class="btn sm" data-int-new="${k}">${ic("plus")} ${again}</button>`
        : `<button class="btn sm gold" data-int-new="${k}">${ic("plus")} ${addLabel}</button>`;
    };
    const card = (k, status, on, btn) => `<article class="card int-c">
        <div class="int-top">${mark(k, true)}<span class="int-st ${on ? "on" : ""}">${status}</span></div>
        <b>${k === "metaMain" ? "Meta Ads" : k === "hooks" ? "Webhooks" : INT[k].n}</b>
        <p>${k === "metaMain" ? "Pixel principal, API de Conversões e a conta de anúncios (gasto, ROAS e pausar anúncios em Campanhas)." : k === "hooks" ? "Envia cada pedido para Zapier, n8n, Make ou o teu sistema, assim que acontece." : INT[k].d}</p>
        <div class="int-a">${btn}</div></article>`;
    view().innerHTML = top("Integrações", "Liga a MidasPay às tuas ferramentas de anúncios, rastreamento e automação") + `
      <div class="int-grid">
        ${card("metaMain", metaOn ? "Ligado" : "Por ligar", metaOn, `<a class="btn sm gold" href="#/integracoes/meta">Configurar</a><button class="btn sm" data-int-new="meta">${ic("plus")} Pixel extra</button>`).replace(mark("metaMain", true), mark("meta", true))}
        ${card("utmify", count("utmify") ? `${count("utmify")} ligada${count("utmify") > 1 ? "s" : ""}` : "Por ligar", !!count("utmify"), act("utmify", "Ligar a Utmify", "Outro painel"))}
        ${card("tiktok", count("tiktok") ? `${count("tiktok")} pixel${count("tiktok") > 1 ? "s" : ""}` : "Por ligar", !!count("tiktok"), act("tiktok", "Adicionar pixel", "Outro pixel"))}
        ${card("google", count("google") ? `${count("google")} etiqueta${count("google") > 1 ? "s" : ""}` : "Por ligar", !!count("google"), act("google", "Adicionar etiqueta", "Outra etiqueta"))}
        ${card("hooks", wh.hooks.length ? `${wh.hooks.length} ativo${wh.hooks.length > 1 ? "s" : ""}` : "Nenhum", !!wh.hooks.length, `<a class="btn sm gold" href="#/integracoes/webhooks">Gerir webhooks</a>`).replace(mark("hooks", true), `<span class="int-mk big" style="background:#6B4F1D">${ic("hook")}</span>`)}
      </div>
      <section class="card" style="margin-top:16px"><h2>As tuas integrações</h2>
        ${list.length ? `<div class="int-list">${list.map((i) => `<div class="int-row${i.active ? "" : " off"}" data-int-edit="${i.id}" role="button" tabindex="0" title="Editar">
          ${mark(i.kind)}<div class="int-info"><b>${esc(i.name)}</b><span>${esc(INT[i.kind] ? INT[i.kind].n : i.kind)}${i.config.pixel_id ? " · " + esc(i.config.pixel_id) : i.config.tag_id ? " · " + esc(i.config.tag_id) : ""} · ${esc(pname(i.products || []))}</span>
          ${i.last_status ? `<small class="${/^(ok|teste ok)/.test(i.last_status) ? "okc" : /erro/.test(i.last_status) ? "errc" : ""}">${esc(i.last_status)}${i.last_at ? " · " + when(i.last_at) : ""}</small>` : `<small class="muted">Ainda sem envios</small>`}</div>
          <div class="int-btns"><button class="btn sm" data-int-test="${i.id}">Testar</button><button class="btn sm" data-int-edit="${i.id}">${ic("edit")}<span class="hide-s">Editar</span></button></div></div>`).join("")}</div>`
        : `<p class="muted">Ainda não tens integrações. Escolhe uma acima.</p>`}
      </section>`;
  }
  function intModal(kind, it) {
    it = it || { kind, name: "", config: kind === "utmify" ? { fx: (cache.settings && cache.settings.fx_rate) || 920, method: "pix" } : {}, products: [], active: true };
    const prods = cache.products || [];
    const sel = new Set(it.products || []);
    const c = it.config || {};
    const fields = kind === "utmify" ? `
        <div class="note-box">Na Utmify: <b>Integrações → Webhooks → Credenciais de API → Adicionar credencial → Criar credencial</b>. Copia o token e cola-o aqui.</div>
        <label class="f"><span>Token da credencial de API</span><input class="in" name="secret" type="password" autocomplete="off" placeholder="${it.secret_set ? "•••••••• (já definido; cola um novo para trocar)" : "Cola aqui o token da Utmify"}"></label>
        <div class="grid g2 form2"><label class="f"><span>Câmbio (1 USD = ? Kz)</span><div class="pfx"><input class="in" name="fx" type="number" min="1" step="1" value="${esc(c.fx || "")}"><span>Kz</span></div><small>A Utmify não aceita Kz: os valores vão em dólares.</small></label>
        <label class="f"><span>Mostrar como</span><select class="in" name="method"><option value="pix" ${c.method !== "boleto" ? "selected" : ""}>Pix (pagamento imediato)</option><option value="boleto" ${c.method === "boleto" ? "selected" : ""}>Boleto (pagamento por referência)</option></select><small>A Utmify só conhece métodos do Brasil; a referência Multicaixa entra como um destes.</small></label></div>`
      : kind === "meta" ? `
        <label class="f"><span>ID do pixel (conjunto de dados)</span><input class="in" name="pixel_id" inputmode="numeric" value="${esc(c.pixel_id || "")}" placeholder="Ex.: 2424505908380964"></label>
        <label class="f"><span>Token da API de Conversões <em class="muted">(opcional, recomendado)</em></span><input class="in" name="secret" type="password" autocomplete="off" placeholder="${it.secret_set ? "•••••••• (já definido; cola um novo para trocar)" : "Gerenciador de Eventos → Configurações → Gerar token"}"><small>Sem token, o pixel funciona só no navegador.</small></label>
        <label class="f"><span>Código de teste <em class="muted">(opcional)</em></span><input class="in" name="test_code" value="${esc(c.test_code || "")}" placeholder="Ex.: TEST12345"><small>Apaga-o depois de testares.</small></label>`
      : kind === "tiktok" ? `<label class="f"><span>ID do pixel do TikTok</span><input class="in" name="pixel_id" value="${esc(c.pixel_id || "")}" placeholder="Ex.: C4ABCDEF12345"></label>`
      : `<label class="f"><span>ID da etiqueta</span><input class="in" name="tag_id" value="${esc(c.tag_id || "")}" placeholder="G-XXXXXXX ou AW-XXXXXXX"></label>`;
    const m = modal(`${mark(kind)} ${it.id ? "Editar" : "Ligar"} ${INT[kind].n}`, `
        <label class="f"><span>Nome <em class="muted">(para te orientares)</em></span><input class="in" name="name" maxlength="60" value="${esc(it.name || "")}" placeholder="${kind === "utmify" ? "Ex.: Utmify · Painel principal" : "Ex.: Pixel do Código Drop"}"></label>
        ${fields}
        <div class="sect">Produtos</div>
        <div class="radios"><label class="radio"><input type="radio" name="scope" value="all" ${sel.size ? "" : "checked"}><span><b>Todos os produtos</b><small>Incluindo os que criares depois.</small></span></label>
        <label class="radio"><input type="radio" name="scope" value="some" ${sel.size ? "checked" : ""}><span><b>Só alguns produtos</b><small>Ideal para ter um pixel ou painel diferente por produto.</small></span></label></div>
        <div class="int-prods" data-int-prods ${sel.size ? "" : "hidden"}>${prods.map((p) => `<label class="check"><input type="checkbox" name="prod" value="${p.id}" ${sel.has(p.id) ? "checked" : ""}> ${esc(p.name)}</label>`).join("") || `<p class="muted small">Ainda não tens produtos.</p>`}</div>
        <label class="check"><input type="checkbox" name="active" ${it.active !== false ? "checked" : ""}> Ativa</label>`,
      async (f) => {
        const some = f.scope.value === "some";
        const products = some ? [...f.querySelectorAll('[name="prod"]:checked')].map((x) => Number(x.value)) : [];
        if (some && !products.length) throw new Error("Escolhe pelo menos um produto.");
        const config = kind === "utmify" ? { fx: Number(f.fx.value), method: f.method.value } : kind === "meta" ? { pixel_id: f.pixel_id.value, test_code: f.test_code.value } : kind === "tiktok" ? { pixel_id: f.pixel_id.value } : { tag_id: f.tag_id.value };
        const r = await api("integration_save", { id: it.id, kind, name: f.name.value, config, products, active: f.active.checked, secret: f.secret ? f.secret.value : "" });
        toast(it.id ? "Integração guardada" : `${INT[kind].n} ligada`);
        if (!it.id && kind === "utmify") { const t = await api("integration_test", { id: r.id }); toast(t.status, /erro/.test(t.status)); }
        route();
      }, it.id ? `<button type="button" class="btn red" data-act="intDel" data-id="${it.id}">Apagar</button>` : "");
    m.addEventListener("change", (e) => { if (e.target.name === "scope") m.querySelector("[data-int-prods]").hidden = e.target.value !== "some"; });
  }
  document.addEventListener("click", async (e) => {
    const n = e.target.closest("[data-int-new]"); if (n) { if (!cache.settings) cache.settings = await api("settings"); return intModal(n.dataset.intNew); }
    const t = e.target.closest("[data-int-test]");
    if (t) { t.disabled = true; t.textContent = "A testar…"; try { const r = await api("integration_test", { id: Number(t.dataset.intTest) }); toast(r.status, /erro/.test(r.status)); } catch (x) { toast(x.message, true); } route(); return; }
    const ed = e.target.closest("[data-int-edit]"); if (ed) { const it = (cache.ints || []).find((x) => x.id === Number(ed.dataset.intEdit)); return it && intModal(it.kind, it); }
    const d = e.target.closest('[data-act="intDel"]');
    if (d) { if (!await ask("Apagar esta integração? Os envios param logo.")) return; await api("integration_delete", { id: Number(d.dataset.id) }); document.querySelector(".modal-bg") && document.querySelector(".modal-bg").remove(); toast("Integração apagada"); route(); }
  });
  async function pageTracking() {
    const [prods, st, log] = await Promise.all([api("products"), api("settings"), api("capi_log")]);
    cache.settings = st;
    const cur = st.meta_currency || "";
    view().innerHTML = intBack() + top("Meta Ads", "Pixel principal, API de Conversões e a conta de anúncios para veres o gasto e o ROAS em Campanhas") + `
      <form class="grid g2 stack" id="metaForm" style="margin-bottom:14px">
        <section class="card"><h2>${ic("track")} Pixel e API de Conversões</h2>
          <label class="f"><span>ID do pixel (conjunto de dados)</span><input class="in" name="meta_pixel_id" inputmode="numeric" value="${esc(st.meta_pixel_id || "")}" placeholder="Ex.: 1234567890123456"><small>Fica ativo em todo o funil: página de vendas, checkout, upsell, downsell e obrigado.</small></label>
          <label class="f"><span>Token da API de Conversões</span><input class="in" name="meta_capi_token" type="password" autocomplete="off" placeholder="${st.meta_capi_token_set ? "•••••••• (já definido; cola um novo para trocar)" : "Cola aqui o token gerado no Gerenciador de Eventos"}"><small>Gerenciador de Eventos → o teu pixel → Definições → API de Conversões → Gerar token de acesso.</small></label>
          <label class="f"><span>Código de teste (opcional)</span><input class="in" name="meta_test_code" value="${esc(st.meta_test_code || "")}" placeholder="Ex.: TEST12345"><small>Só enquanto testas em "Testar eventos". Apaga-o depois, senão as vendas não contam para os anúncios.</small></label>
        </section>
        <section class="card"><h2>${ic("chart")} Gastos dos anúncios (ROAS)</h2>
          <label class="f"><span>ID da conta de anúncios</span><input class="in" name="meta_ad_account" inputmode="numeric" value="${esc(st.meta_ad_account || "")}" placeholder="Ex.: 888529509389389"></label>
          <label class="f"><span>Token de leitura dos anúncios (ads_read)</span><input class="in" name="meta_ads_token" type="password" autocomplete="off" placeholder="${st.meta_ads_token_set ? "•••••••• (já definido; cola um novo para trocar)" : "Token de um utilizador do sistema com acesso à conta"}"><small>Portfólio empresarial → Utilizadores do sistema → Gerar token com a permissão ads_read.</small></label>
          <label class="f"><span>Câmbio ${cur && cur !== "AOA" ? `(1 ${esc(cur)} = ? Kz)` : "(1 unidade da moeda da conta = ? Kz)"}</span><div class="pfx"><input class="in" name="fx_rate" type="number" min="0" step="0.01" value="${esc(st.fx_rate || "")}" placeholder="Ex.: 920"><span>Kz</span></div><small>Converte o gasto e o valor das vendas enviado à Meta. ${cur ? `Moeda da tua conta: <b>${esc(cur)}</b>.` : "A moeda aparece depois de testares a ligação."}</small></label>
        </section>
        <div class="row" style="grid-column:1/-1"><button class="btn gold" type="submit">Guardar</button><button class="btn" type="button" data-act="metaTest">Testar ligação</button><span class="small muted" id="metaTestOut"></span></div>
      </form>
      <section class="card" style="margin-bottom:14px"><h2>Padrão de UTMs para os teus anúncios</h2>
        <p class="small muted" style="margin:0 0 8px">No Gerenciador de Anúncios, em cada anúncio: <b>Rastreamento → Parâmetros de URL</b> → cola isto. A MidasPay liga cada venda à campanha, ao conjunto e ao anúncio certos.</p>
        <div class="linkbox"><code>${esc(UTM_PATTERN)}</code><button class="btn sm" data-copy="${esc(UTM_PATTERN)}">Copiar</button></div>
      </section>
      <section class="card" style="margin-bottom:14px"><h2>Eventos enviados</h2>
        <div class="grid g3 small" style="margin-bottom:12px">
          <div><b>PageView · ViewContent</b><div class="muted">página de vendas, upsell e downsell</div></div>
          <div><b>InitiateCheckout</b><div class="muted">ao abrir o checkout</div></div>
          <div><b>GerouReferencia</b><div class="muted">ao gerar a referência</div></div>
          <div><b>AddPaymentInfo</b><div class="muted">ao enviar o comprovativo</div></div>
          <div><b>Purchase</b><div class="muted">quando confirmas o pagamento (pelo servidor)</div></div>
          <div><b>Deduplicação</b><div class="muted">navegador e servidor com o mesmo ID</div></div>
        </div>
        <div class="list">${log.length ? log.map((l) => `<div class="li" style="cursor:default"><span class="t"><b>${esc(l.event)}${l.order_id ? ` · ${esc(l.order_id)}` : ""}</b><span>${when(l.at)} · ${esc(l.detail)}</span></span><span class="pill ${l.ok ? "s-paid" : "s-cancelled"}">${l.ok ? "Enviado" : "Erro"}</span></div>`).join("") : `<div class="empty"><b>Ainda sem envios</b>Quando configurares o pixel e o token, cada evento aparece aqui.</div>`}</div>
      </section>
      <details class="card"><summary style="cursor:pointer;font-weight:800">Pixels diferentes por produto (avançado)</summary>
      <p class="small muted">Só se quiseres que um produto use outro pixel ou TikTok/Google. Vazio = usa o pixel principal acima.</p>
      <div class="grid g2 stack" style="margin-top:12px">${prods.map((p) => {
        const px = p.pixels || {};
        return `<form class="card" data-pixels="${p.id}" style="background:var(--soft)"><h2>${esc(p.name)}</h2>
          <label class="f"><span>Pixel da Meta deste produto</span><input class="in" name="facebook" value="${esc(px.facebook || "")}" placeholder="Vazio = pixel principal" inputmode="numeric"></label>
          <label class="f"><span>Pixel do TikTok</span><input class="in" name="tiktok" value="${esc(px.tiktok || "")}" placeholder="Ex.: C4ABCDEF12345"></label>
          <div class="grid g2 form2"><label class="f"><span>Google (GA4 / Ads)</span><input class="in" name="google" value="${esc(px.google || "")}" placeholder="G-XXXX ou AW-XXXX"></label>
          <label class="f"><span>Conversão Google Ads</span><input class="in" name="google_conversion" value="${esc(px.google_conversion || "")}" placeholder="AW-XXXX/rótulo"></label></div>
          <label class="f"><span>Código extra no &lt;head&gt;</span><textarea class="in mono" name="custom_head" placeholder="&lt;script&gt;…&lt;/script&gt;">${esc(px.custom_head || "")}</textarea></label>
          <button class="btn dark" type="submit">Guardar</button></form>`;
      }).join("")}</div></details>`;
    document.getElementById("metaForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await api("settings_save", { meta_pixel_id: f.meta_pixel_id.value, meta_capi_token: f.meta_capi_token.value, meta_test_code: f.meta_test_code.value,
          meta_ad_account: f.meta_ad_account.value, meta_ads_token: f.meta_ads_token.value, fx_rate: Number(f.fx_rate.value) || 0 });
        toast("Rastreamento guardado");
        pageTracking();
      } catch (x) { toast(x.message, true); }
    });
  }

  // ---------- Campanhas (rastreio de anúncios: do clique ao lucro) ----------
  const CCOLS = [
    // [chave, rótulo, valor(r), formato, ligado por defeito, dica]
    ["spend", "Gasto", (r) => r.spend, "kz", 1, "Valor gasto na Meta, já em Kz"],
    ["impressions", "Impressões", (r) => r.impressions, "n", 0, ""],
    ["clicks", "Cliques", (r) => r.clicks, "n", 1, "Cliques no link do anúncio"],
    ["ctr", "CTR", (r) => r.impressions ? r.clicks / r.impressions : null, "pct", 0, "Cliques ÷ impressões"],
    ["cpc", "CPC", (r) => r.clicks ? r.spend / r.clicks : null, "kz", 0, "Custo por clique"],
    ["connect", "Connect rate", (r) => r.clicks ? r.vsl / r.clicks : null, "pct", 1, "Quantos cliques chegaram mesmo à página (visitas ÷ cliques)"],
    ["vsl", "Visitas", (r) => r.vsl, "n", 1, "Pessoas na página de vendas"],
    ["checkout", "Checkout", (r) => r.checkout, "n", 1, "Pessoas que abriram o checkout"],
    ["icr", "Vis. → checkout", (r) => r.vsl ? r.checkout / r.vsl : null, "pct", 0, "Checkout ÷ visitas"],
    ["orders", "Pedidos", (r) => r.orders, "n", 0, "Referências geradas"],
    ["paid", "Vendas", (r) => r.paid, "n", 1, "Vendas pagas"],
    ["conv", "Conversão", (r) => r.vsl ? r.paid / r.vsl : null, "pct", 0, "Vendas ÷ visitas"],
    ["pending", "Pendente", (r) => r.pending, "kz", 0, "Pedidos por pagar ou à espera de confirmação"],
    ["revenue", "Faturação", (r) => r.revenue, "kz", 1, "Soma das vendas pagas"],
    ["costs", "Custos", (r) => r.costs, "kz", 0, "Taxa MidasPay, comissões, impostos e custo por venda"],
    ["profit", "Lucro", (r) => r.profit, "kz", 1, "Faturação − custos − gasto"],
    ["cpa", "CPA", (r) => r.paid && r.spend ? r.spend / r.paid : null, "kz", 1, "Gasto por venda"],
    ["roas", "ROAS", (r) => r.spend ? r.revenue / r.spend : null, "x", 1, "Faturação ÷ gasto"],
    ["roi", "ROI", (r) => r.spend ? r.profit / r.spend : null, "pct", 0, "Lucro ÷ gasto"],
    ["margin", "Margem", (r) => r.revenue ? r.profit / r.revenue : null, "pct", 1, "Lucro ÷ faturação"],
  ];
  const LS = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} } };
  let camp = { level: "campaign", days: 7, since: "", until: "", trail: [], sort: ["revenue", -1], q: "", cols: LS.get("mp_ccols", null), data: null };
  const SPENDCOLS = ["spend", "impressions", "clicks", "ctr", "cpc", "connect", "cpa", "roas", "roi"];
  const ccols = () => CCOLS.filter((c) => camp.cols ? camp.cols.includes(c[0]) : c[4] && (!camp.data || camp.data.spend.connected || !SPENDCOLS.includes(c[0])));
  const dstr = (d) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 10);
  const fmtV = (v, f) => v == null || (typeof v === "number" && !isFinite(v)) ? "—" : f === "kz" ? kz(v) : f === "pct" ? (v * 100).toFixed(Math.abs(v) < .1 ? 1 : 0).replace(".", ",") + "%" : f === "x" ? v.toFixed(2).replace(".", ",") + "x" : String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const tone = (k, v) => v == null ? "" : k === "profit" || k === "roi" || k === "margin" ? (v > 0 ? "good" : v < 0 ? "bad" : "") : k === "roas" ? (v >= 2 ? "good" : v >= 1 ? "mid" : "bad") : "";
  const LVL = [["campaign", "Campanhas", "Campanha"], ["adset", "Conjuntos", "Conjunto"], ["ad", "Anúncios", "Anúncio"]];
  const META_ON = ["ACTIVE"], META_LBL = { ACTIVE: "Ativo", PAUSED: "Pausado", CAMPAIGN_PAUSED: "Campanha pausada", ADSET_PAUSED: "Conjunto pausado", ARCHIVED: "Arquivado", DELETED: "Apagado", IN_PROCESS: "Em análise", WITH_ISSUES: "Com problemas", DISAPPROVED: "Reprovado", PENDING_REVIEW: "Em revisão" };

  function campRange() {
    if (camp.days === -1) return [camp.since, camp.until];
    const until = new Date(), since = new Date(Date.now() - Math.max(0, camp.days - 1) * 864e5);
    if (camp.days === 0) since.setDate(1);
    if (camp.days === -2) { const y = new Date(Date.now() - 864e5); return [dstr(y), dstr(y)]; }
    return [dstr(since), dstr(until)];
  }
  async function pageCampaigns(reload = true) {
    if (!pageCampaigns._b) { pageCampaigns._b = true; root.addEventListener("click", campClick); root.addEventListener("input", campInput); root.addEventListener("change", campInput); }
    const [since, until] = campRange();
    if (reload || !camp.data) {
      const el = document.getElementById("cbody"); if (el) el.classList.add("busy");
      camp.data = await api("campaigns", undefined, `&level=${camp.level}&since=${since}&until=${until}`);
    }
    const r = camp.data, t = r.totals, sp = r.spend;
    const P2 = [[1, "Hoje"], [-2, "Ontem"], [7, "7 dias"], [30, "30 dias"], [0, "Este mês"], [-1, "Datas"]];
    const roas = t.spend ? t.revenue / t.spend : null, margin = t.revenue ? t.profit / t.revenue : null, roi = t.spend ? t.profit / t.spend : null;
    const big = (k, label, v, f, sub, cls = "") => `<div class="ck ${cls} ${tone(k, v)}"><span class="ck-k">${label}</span><strong>${fmtV(v, f)}</strong><small>${sub}</small></div>`;
    view().innerHTML = top("Campanhas", "Do clique ao lucro: o que cada anúncio te trouxe", `<div class="periods">${P2.map(([d, l]) => `<button data-cdays="${d}" class="${camp.days === d ? "on" : ""}">${l}</button>`).join("")}</div>`) + `
      ${camp.days === -1 ? `<div class="crange card"><label>De <input class="in" type="date" id="cSince" value="${since}" max="${dstr(new Date())}"></label><label>Até <input class="in" type="date" id="cUntil" value="${until}" max="${dstr(new Date())}"></label><button class="btn dark sm" data-act="cApply">Ver</button></div>` : ""}
      ${!sp.connected ? `<a class="card cnotice" href="#/integracoes/meta"><span class="ti">${ic("mega")}</span><span><b>Liga a conta de anúncios</b><span>Já vês vendas por campanha. Com a conta ligada vês o gasto, o lucro, o ROAS e podes pausar anúncios daqui.</span></span>${ic("arrow")}</a>` : sp.error ? `<div class="card cnotice warn"><span class="ti">${ic("shield")}</span><span><b>Meta</b><span>${esc(sp.error)}</span></span></div>` : ""}
      <div id="cbody">
      <section class="cprofit">
        <div class="cp-main ${tone("profit", t.profit)}"><span class="ck-k">Lucro</span><strong>${kz(t.profit)}</strong>
          <small>${margin == null ? "Sem vendas pagas no período" : `Margem de ${fmtV(margin, "pct")}${roi != null ? ` · ROI ${fmtV(roi, "pct")}` : ""}`}</small>
          <div class="cp-eq"><span><i class="e-rev"></i>Faturação <b>${kz(t.revenue)}</b></span><span><i class="e-sp"></i>Gasto <b>${sp.connected ? kz(t.spend) : "—"}</b></span><span><i class="e-co"></i>Custos <b>${kz(t.costs)}</b></span></div>
        </div>
        <div class="cp-grid">
          ${big("roas", "ROAS", roas, "x", roas == null ? "liga os gastos" : roas >= 1 ? "o anúncio paga-se" : "abaixo do gasto")}
          ${big("cpa", "Custo por venda", t.paid && t.spend ? t.spend / t.paid : null, "kz", `${t.paid} ${t.paid === 1 ? "venda paga" : "vendas pagas"}`)}
          ${big("tk", "Ticket médio", t.paid ? t.revenue / t.paid : null, "kz", `${t.orders} pedidos`)}
          ${big("pend", "Pendente", t.pending, "kz", `${t.pending_n} por pagar${t.refunded_n ? ` · ${t.refunded_n} reembolso${t.refunded_n > 1 ? "s" : ""}` : ""}`)}
        </div>
      </section>
      <div class="cgrid2">
        <section class="card"><div class="cardh"><h2>Faturação, gasto e lucro por dia</h2><div class="legend" style="margin:0"><span><i style="background:#D9A93F"></i>Faturação</span><span><i style="background:#3E3A34"></i>Gasto</span><span><i class="lp"></i>Lucro</span></div></div>${campChart(r.daily)}<div class="ach-tip" id="cTip" hidden></div></section>
        <section class="card"><h2>Funil</h2>${campFunnel(t, sp.connected)}</section>
      </div>
      <section class="card ctable-card">
        <div class="ct-bar">
          <div class="filters seg">${LVL.map(([k, l]) => `<button data-clevel="${k}" class="${camp.level === k ? "on" : ""}">${l}</button>`).join("")}</div>
          ${camp.trail.length ? `<nav class="crumbs">${camp.trail.map((x, i) => `<button data-crumb="${i}">${esc(x.name)}</button>`).join(`<span>/</span>`)}<button data-crumb="-1" class="clr" aria-label="Ver todos">${ic("x")}</button></nav>` : ""}
          <span class="sp"></span>
          <label class="csearch">${ic("search")}<input id="cQ" type="search" placeholder="Filtrar por nome ou ID" value="${esc(camp.q)}" autocomplete="off"></label>
          <button class="btn sm" data-act="cCols">${ic("gear")}Colunas</button>
          <button class="btn sm" data-act="cCsv">${ic("down")}CSV</button>
        </div>
        <div class="ctable-wrap" id="ctbl">${campTable()}</div>
      </section>
      <div class="cgrid3">
        <section class="card"><h2>${ic("clock")}Vendas por hora</h2>${campHours(r.hours)}</section>
        <section class="card"><h2>${ic("pin")}Posicionamentos</h2>${campBreak(r.placements, "Usa utm_term={{placement}} nos anúncios para veres Feed, Stories, Reels…")}</section>
        <section class="card"><h2>${ic("globe")}Origem</h2>${campBreak(r.sources, "")}</section>
        <section class="card"><h2>${ic("prod")}Produtos</h2>${campBreak(r.products, "")}</section>
      </div>
      <div class="cgrid2 tools">
        <section class="card"><h2>${ic("hook")}Criar link com UTMs</h2>${utmBuilder()}</section>
        <form class="card" id="cCosts"><h2>${ic("coin")}Custos que entram no lucro</h2>
          <p class="small muted" style="margin:-4px 0 12px">A taxa da MidasPay e as comissões dos afiliados já são descontadas sozinhas.</p>
          <div class="grid g2 form2"><label class="f"><span>Imposto sobre a faturação</span><div class="pfx sfx"><input class="in" name="tax_pct" type="number" min="0" max="60" step="0.1" value="${r.costs.tax_pct || ""}" placeholder="0"><span>%</span></div></label>
          <label class="f"><span>Custo por venda</span><div class="pfx sfx"><input class="in" name="unit_cost" type="number" min="0" step="1" value="${r.costs.unit_cost || ""}" placeholder="0"><span>Kz</span></div><small>Ex.: envio, brinde, produto físico.</small></label></div>
          <button class="btn dark" type="submit">Guardar custos</button></form>
      </div>
      </div>`;
    bindCampChart(r.daily); utmPaint();
    document.getElementById("cCosts").addEventListener("submit", async (e) => {
      e.preventDefault();
      try { await api("settings_save", { tax_pct: Number(e.target.tax_pct.value) || 0, unit_cost: Number(e.target.unit_cost.value) || 0 }); toast("Custos guardados"); pageCampaigns(); } catch (x) { toast(x.message, true); }
    });
  }

  function campRows() {
    const r = camp.data; if (!r) return [];
    const par = camp.trail[camp.trail.length - 1];
    let rows = r.rows;
    if (par) rows = rows.filter((x) => x.parent_id === par.id || (!x.parent_id && x.parent === par.name));
    const q = camp.q.trim().toLowerCase();
    if (q) rows = rows.filter((x) => (x.name + " " + x.key + " " + x.parent).toLowerCase().includes(q));
    const [sk, dir] = camp.sort, col = CCOLS.find((c) => c[0] === sk);
    if (col) rows = rows.slice().sort((a, b) => ((col[2](a) ?? -Infinity) - (col[2](b) ?? -Infinity)) * dir);
    return rows;
  }
  function campTable() {
    const rows = campRows(), cols = ccols(), sp = camp.data.spend, lv = LVL.find((x) => x[0] === camp.level);
    if (!rows.length) return `<div class="empty"><span class="empty-ic">${ic("target")}</span><b>${camp.q ? "Nada com esse nome" : "Ainda sem dados neste período"}</b>${camp.q ? "Experimenta outra palavra." : "Quando os anúncios com o padrão de UTMs trouxerem visitas e vendas, aparecem aqui."}</div>`;
    const tot = rows.reduce((t, x) => { for (const k of ["spend", "impressions", "clicks", "vsl", "checkout", "orders", "paid", "pending", "revenue", "costs", "profit"]) t[k] += x[k] || 0; return t; }, { spend: 0, impressions: 0, clicks: 0, vsl: 0, checkout: 0, orders: 0, paid: 0, pending: 0, revenue: 0, costs: 0, profit: 0 });
    const cell = (c, x) => { const v = c[2](x); const nosp = !sp.connected && ["spend", "cpc", "cpa", "roas", "roi", "clicks", "impressions", "ctr", "connect"].includes(c[0]); const tn = tone(c[0], v);
      return `<td data-l="${c[1]}">${nosp ? `<span class="na">—</span>` : c[0] === "roas" || c[0] === "margin" || c[0] === "roi" ? `<span class="rpill ${tn}">${fmtV(v, c[3])}</span>` : c[0] === "profit" ? `<b class="pv ${tn}">${fmtV(v, c[3])}</b>` : c[0] === "revenue" ? `<b>${fmtV(v, c[3])}</b>` : fmtV(v, c[3])}</td>`; };
    const canDrill = camp.level !== "ad";
    return `<table class="ctable"><thead><tr>${sp.can_toggle ? `<th class="tg"><span class="sr">Estado</span></th>` : ""}<th>${lv[2]}</th>${cols.map((c) => `<th data-csort="${c[0]}" title="${esc(c[5])}" class="${camp.sort[0] === c[0] ? "on" : ""}">${c[1]}${camp.sort[0] === c[0] ? ic(camp.sort[1] < 0 ? "dn" : "up") : ""}</th>`).join("")}</tr></thead><tbody>
      ${rows.map((x) => { const on = META_ON.includes(x.status); return `<tr>
        ${sp.can_toggle ? `<td class="tg">${x.id && x.status ? `<button class="sw ${on ? "on" : ""}" role="switch" aria-checked="${on}" data-ctoggle="${esc(x.id)}" data-st="${esc(x.status)}" title="${esc(META_LBL[x.status] || x.status)}" aria-label="${on ? "Pausar" : "Ativar"} ${esc(x.name)}"><i></i></button>` : ""}</td>` : ""}
        <td class="nm">${canDrill && x.key !== "__none" ? `<button class="drill" data-cdrill="${esc(x.key)}">${esc(x.name)}${ic("arrow")}</button>` : `<b>${esc(x.name)}</b>`}${x.parent && !camp.trail.length ? `<span>${esc(x.parent)}</span>` : ""}${x.id ? `<span class="cid">ID ${esc(x.id)}${x.status && !META_ON.includes(x.status) ? ` · ${esc(META_LBL[x.status] || x.status)}` : ""}</span>` : ""}</td>
        ${cols.map((c) => cell(c, x)).join("")}</tr>`; }).join("")}
      </tbody><tfoot><tr>${sp.can_toggle ? "<td></td>" : ""}<td class="nm"><b>Total</b><span>${rows.length} ${rows.length === 1 ? "linha" : "linhas"}</span></td>${cols.map((c) => cell(c, tot)).join("")}</tr></tfoot></table>`;
  }
  function campChart(series) {
    const W = 760, H = 230, pt = 12, pb = 26, n = series.length || 1;
    const max = Math.max(1, ...series.map((d) => Math.max(d.revenue, d.spend))) * 1.1;
    const minP = Math.min(0, ...series.map((d) => d.revenue - d.costs - d.spend));
    const lo = minP * 1.1, span = max - lo;
    const y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / span);
    const bw = (W / n), b = Math.min(18, bw * .32);
    const cx = (i) => bw * i + bw / 2;
    const prof = series.map((d, i) => [cx(i), y(d.revenue - d.costs - d.spend)]);
    const step = Math.max(1, Math.ceil(n / 7));
    campChart._s = { series, cx, y, W, bw };
    if (!series.some((d) => d.revenue || d.spend)) return `<div class="cempty">${ic("chart")}<span>Sem faturação nem gasto neste período</span></div>`;
    return `<div class="cchart"><svg id="cch" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Faturação, gasto e lucro por dia">
      ${[.5, 1].map((f) => `<line class="gl" x1="0" x2="${W}" y1="${y(max * f / 1.1).toFixed(1)}" y2="${y(max * f / 1.1).toFixed(1)}"/><text class="ax" x="2" y="${(y(max * f / 1.1) - 5).toFixed(1)}">${kz(Math.round(max * f / 1.1))}</text>`).join("")}
      <line class="zl" x1="0" x2="${W}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>
      ${series.map((d, i) => `<g style="--i:${i}"><rect class="br" x="${(cx(i) - b - 1).toFixed(1)}" y="${y(d.revenue).toFixed(1)}" width="${b.toFixed(1)}" height="${Math.max(0, y(0) - y(d.revenue)).toFixed(1)}" rx="2"/><rect class="bs" x="${(cx(i) + 1).toFixed(1)}" y="${y(d.spend).toFixed(1)}" width="${b.toFixed(1)}" height="${Math.max(0, y(0) - y(d.spend)).toFixed(1)}" rx="2"/></g>`).join("")}
      <path class="pl" d="${smooth(prof)}" vector-effect="non-scaling-stroke"/>
      ${series.map((d, i) => (i % step === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < step / 2) ? `<text class="ax" x="${cx(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${new Date(d.day + "T12:00").toLocaleDateString("pt-PT", { day: "numeric", month: "short" }).replace(".", "")}</text>` : "").join("")}
      <rect id="cchHit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg></div>`;
  }
  function bindCampChart() {
    const svg = document.getElementById("cch"), tip = document.getElementById("cTip");
    if (!svg) return;
    const S = campChart._s;
    const show = (clientX) => {
      const rc = svg.getBoundingClientRect(), i = Math.max(0, Math.min(S.series.length - 1, Math.floor(((clientX - rc.left) / rc.width) * S.series.length)));
      const d = S.series[i], p = d.revenue - d.costs - d.spend;
      tip.hidden = false; tip.style.left = ((S.cx(i) / S.W) * rc.width / Z() + svg.parentNode.offsetLeft) + "px"; tip.style.top = "56px";
      tip.innerHTML = `<b>${new Date(d.day + "T12:00").toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" })}</b><span>Faturação ${kz(d.revenue)}<br>Gasto ${kz(d.spend)}<br>Lucro <em class="${p >= 0 ? "g" : "r"}">${kz(p)}</em><br>${d.paid} ${d.paid === 1 ? "venda" : "vendas"} · ${d.vsl} visitas</span>`;
    };
    svg.addEventListener("pointermove", (e) => show(e.clientX));
    svg.addEventListener("pointerleave", () => { tip.hidden = true; });
  }
  function campFunnel(t, connected) {
    const steps = [["Cliques no anúncio", connected ? t.clicks : null], ["Visitas à página", t.vsl], ["Abriram o checkout", t.checkout], ["Geraram referência", t.orders], ["Pagaram", t.paid]].filter((s) => s[1] != null);
    const max = Math.max(1, ...steps.map((s) => s[1]));
    return `<div class="cfun">${steps.map(([l, v], i) => { const prev = i ? steps[i - 1][1] : null; return `<div class="cf">
      <div class="cf-l"><span>${l}</span><b>${fmtV(v, "n")}</b></div>
      <div class="cf-b"><i style="width:${Math.max(2, (v / max) * 100).toFixed(1)}%"></i></div>
      ${i ? `<small>${prev ? fmtV(v / prev, "pct") : "—"} ${i === 1 && connected ? "connect rate" : "do passo anterior"}</small>` : `<small>${connected && t.impressions ? `CTR ${fmtV(t.clicks / t.impressions, "pct")} · CPC ${t.clicks ? kz(t.spend / t.clicks) : "—"}` : "&nbsp;"}</small>`}
    </div>`; }).join("")}</div>`;
  }
  function campHours(h) {
    const max = Math.max(1, ...h.map((x) => x.orders));
    const best = h.reduce((b, x, i) => (x.paid > h[b].paid ? i : b), 0);
    if (!h.some((x) => x.orders)) return `<p class="small muted" style="margin:0">Sem pedidos no período.</p>`;
    return `<div class="hours">${h.map((x, i) => `<span title="${i}h: ${x.orders} pedidos, ${x.paid} pagos" class="${x.paid ? "p" : ""}"><i style="height:${Math.max(4, (x.orders / max) * 100)}%"></i></span>`).join("")}</div><div class="hours-x"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
      ${h[best].paid ? `<p class="small muted" style="margin:10px 0 0">Mais vendas pagas entre as <b>${best}h</b> e as <b>${best + 1}h</b>.</p>` : ""}`;
  }
  function campBreak(m, hint) {
    const e = Object.entries(m || {}).sort((a, b) => b[1].revenue - a[1].revenue || b[1].orders - a[1].orders).slice(0, 6);
    if (!e.length) return `<p class="small muted" style="margin:0">Sem pedidos no período.</p>`;
    const max = Math.max(1, ...e.map(([, v]) => v.orders));
    return `<div class="brk">${e.map(([k, v]) => `<div><div class="bk-l"><span>${esc(k)}</span><b>${kz(v.revenue)}</b></div><div class="bk-b"><i style="width:${(v.orders / max) * 100}%"></i><i class="p" style="width:${(v.paid / max) * 100}%"></i></div><small>${v.orders} pedidos · ${v.paid} pagos</small></div>`).join("")}</div>
      ${hint && e.length === 1 && e[0][0] === "sem posicionamento" ? `<p class="small muted" style="margin:10px 0 0">${hint}</p>` : ""}`;
  }
  const UTM_PRESETS = {
    meta: ["Meta (Facebook e Instagram)", "utm_source=FB&utm_campaign={{campaign.name}}|{{campaign.id}}&utm_medium={{adset.name}}|{{adset.id}}&utm_content={{ad.name}}|{{ad.id}}&utm_term={{placement}}", "Cola em Rastreamento → Parâmetros de URL, em cada anúncio."],
    tiktok: ["TikTok Ads", "utm_source=tiktok&utm_campaign=__CAMPAIGN_NAME__|__CAMPAIGN_ID__&utm_medium=__AID_NAME__|__AID__&utm_content=__CID_NAME__|__CID__&utm_term=__PLACEMENT__", "Cola no URL de destino do anúncio, depois do ?"],
    google: ["Google Ads", "utm_source=google&utm_campaign={campaignid}&utm_medium={adgroupid}&utm_content={creative}&utm_term={keyword}", "Cola em Sufixo do URL final."],
    manual: ["Link manual (bio, WhatsApp, influenciador)", "", "Escreve os nomes: cada link aparece como uma campanha própria."],
  };
  function utmBuilder() {
    const pres = LS.get("mp_utmp", "meta"), base = LS.get("mp_utmb", origin + "/");
    return `<div class="utmb" id="utmb">
      <label class="f"><span>Plataforma</span><select class="in" id="uP">${Object.entries(UTM_PRESETS).map(([k, v]) => `<option value="${k}" ${pres === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>
      <label class="f"><span>Página de destino</span><input class="in" id="uB" value="${esc(base)}" inputmode="url" placeholder="https://"></label>
      <div class="grid g2 form2" id="uMan" ${pres === "manual" ? "" : "hidden"}><label class="f"><span>Origem</span><input class="in" id="uS" placeholder="instagram"></label><label class="f"><span>Campanha</span><input class="in" id="uC" placeholder="link_in_bio"></label></div>
      <div class="linkbox"><code id="uOut"></code><button class="btn sm gold" data-act="uCopy">${ic("copy")}Copiar</button></div>
      <small class="muted" id="uHint"></small></div>`;
  }
  function utmPaint() {
    const p = document.getElementById("uP"); if (!p) return;
    const k = p.value, base = document.getElementById("uB").value.trim();
    LS.set("mp_utmp", k); LS.set("mp_utmb", base);
    document.getElementById("uMan").hidden = k !== "manual";
    let qs = UTM_PRESETS[k][1];
    if (k === "manual") { const s = (document.getElementById("uS").value.trim() || "instagram").replace(/\s+/g, "_"), c = (document.getElementById("uC").value.trim() || "link_in_bio").replace(/\s+/g, "_"); qs = `utm_source=${encodeURIComponent(s)}&utm_campaign=${encodeURIComponent(c)}&utm_medium=organico`; }
    const out = k === "meta" || k === "google" ? qs : base + (base.includes("?") ? "&" : "?") + qs;
    document.getElementById("uOut").textContent = out;
    document.getElementById("uHint").textContent = UTM_PRESETS[k][2];
  }
  function campCols() {
    const cur = ccols().map((c) => c[0]);
    modal("Colunas da tabela", `<p class="small muted" style="margin:0 0 10px">Escolhe o que queres ver. Fica guardado neste aparelho.</p><div class="colpick">${CCOLS.map((c) => `<label class="check"><input type="checkbox" name="c" value="${c[0]}" ${cur.includes(c[0]) ? "checked" : ""}><span><b>${c[1]}</b>${c[5] ? `<small>${esc(c[5])}</small>` : ""}</span></label>`).join("")}</div>`,
      async (f) => { camp.cols = [...f.querySelectorAll('[name="c"]:checked')].map((i) => i.value); LS.set("mp_ccols", camp.cols); document.getElementById("ctbl").innerHTML = campTable(); },
      `<button type="button" class="btn" data-act="cColsReset">Repor</button>`);
  }
  function campCsv() {
    const cols = ccols(), rows = campRows(), lv = LVL.find((x) => x[0] === camp.level)[2];
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [[lv, "ID", ...cols.map((c) => c[1])].map(q).join(";")].concat(rows.map((x) => [x.name, x.id, ...cols.map((c) => { const v = c[2](x); return v == null ? "" : c[3] === "pct" ? (v * 100).toFixed(2).replace(".", ",") : c[3] === "x" ? v.toFixed(2).replace(".", ",") : Math.round(v); })].map(q).join(";")));
    const [s, u] = campRange();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `midaspay-${camp.level}-${s}_${u}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function campClick(e) {
    if (!location.hash.startsWith("#/campanhas")) return;
    const t = e.target.closest("[data-cdays],[data-clevel],[data-csort],[data-cdrill],[data-crumb],[data-ctoggle],[data-act]");
    if (!t) return;
    const d = t.dataset;
    try {
      if (d.cdays !== undefined) { e.stopImmediatePropagation(); camp.days = Number(d.cdays); if (camp.days === -1) { camp.since = camp.since || dstr(new Date(Date.now() - 13 * 864e5)); camp.until = camp.until || dstr(new Date()); } await pageCampaigns(); }
      else if (d.clevel) { e.stopImmediatePropagation(); camp.level = d.clevel; camp.trail = camp.trail.slice(0, Math.max(0, LVL.findIndex((x) => x[0] === d.clevel))); await pageCampaigns(); }
      else if (d.csort) { const k = d.csort; camp.sort = [k, camp.sort[0] === k ? -camp.sort[1] : -1]; document.getElementById("ctbl").innerHTML = campTable(); }
      else if (d.cdrill) {
        const row = camp.data.rows.find((x) => x.key === d.cdrill);
        camp.trail.push({ id: row.id || row.key, name: row.name, level: camp.level });
        camp.level = camp.level === "campaign" ? "adset" : "ad"; camp.q = ""; await pageCampaigns();
      }
      else if (d.crumb !== undefined) {
        const i = Number(d.crumb);
        if (i < 0) { camp.trail = []; camp.level = "campaign"; }
        else { camp.level = LVL[i + 1][0]; camp.trail = camp.trail.slice(0, i + 1); }
        await pageCampaigns();
      }
      else if (d.ctoggle) {
        const on = d.st === "ACTIVE", to = on ? "PAUSED" : "ACTIVE", row = camp.data.rows.find((x) => x.id === d.ctoggle);
        if (!await ask(`${on ? "Pausar" : "Ativar"} "${row ? row.name : d.ctoggle}" na Meta?${on ? "" : " Volta a gastar orçamento."}`)) return;
        t.disabled = true;
        await api("campaign_status", { id: d.ctoggle, status: to });
        if (row) row.status = to;
        document.getElementById("ctbl").innerHTML = campTable();
        toast(to === "ACTIVE" ? "Ativado na Meta" : "Pausado na Meta");
      }
      else if (d.act === "cApply") { camp.since = document.getElementById("cSince").value; camp.until = document.getElementById("cUntil").value; if (camp.since > camp.until) [camp.since, camp.until] = [camp.until, camp.since]; await pageCampaigns(); }
      else if (d.act === "cCols") campCols();
      else if (d.act === "cColsReset") { camp.cols = null; LS.set("mp_ccols", null); document.querySelector(".modal-bg").remove(); document.getElementById("ctbl").innerHTML = campTable(); }
      else if (d.act === "cCsv") campCsv();
      else if (d.act === "uCopy") { copy(document.getElementById("uOut").textContent); }
    } catch (x) { toast(x.message, true); t.disabled = false; }
  }
  function campInput(e) {
    if (!location.hash.startsWith("#/campanhas")) return;
    if (e.target.id === "cQ") { camp.q = e.target.value; document.getElementById("ctbl").innerHTML = campTable(); }
    if (["uP", "uB", "uS", "uC"].includes(e.target.id)) utmPaint();
  }

  // ---------- Mercado (produtos para te afiliares) ----------
  let mkt = { q: "", sort: "top", rows: null };
  async function pageMarket() {
    if (!pageMarket._b) {
      pageMarket._b = true;
      root.addEventListener("input", (e) => { if (e.target.id === "mkQ") { mkt.q = e.target.value; paintMarket(); } });
      root.addEventListener("click", (e) => {
        const s = e.target.closest("[data-mksort]"); if (s) { mkt.sort = s.dataset.mksort; paintMarket(); return; }
        const j = e.target.closest("[data-mkjoin]"); if (j) marketJoin(mkt.rows.find((p) => p.id === Number(j.dataset.mkjoin)));
      });
    }
    mkt.rows = await fetch("/api/p?a=market").then((r) => r.json()).then((j) => (Array.isArray(j) ? j : []));
    const mine = mkt.rows.filter((p) => ME && p.producer_id === ME.producer.id).length;
    view().innerHTML = top("Mercado", "Produtos de outros produtores que podes vender e ganhar comissão", `<a class="btn sm" href="/mercado" target="_blank" rel="noopener">${ic("open")}Abrir página pública</a>`) + `
      <section class="mk-hero card">
        <div><b>Como funciona</b><ol><li>Escolhe um produto e pede para te afiliares.</li><li>O produtor aprova e recebes o teu link no WhatsApp.</li><li>Cada venda pelo teu link dá-te a comissão, paga no teu IBAN.</li></ol></div>
        <div class="mk-own">${ic("store")}<span><b>${mine ? `${mine} ${mine === 1 ? "produto teu está" : "produtos teus estão"} no mercado` : "Os teus produtos não estão no mercado"}</b><span>Em Produtos, edita um produto e marca “Mostrar no Mercado MidasPay”. Precisa de preço e de um checkout ativo.</span></span><a class="btn sm" href="#/produtos">Produtos</a></div>
      </section>
      <div class="ct-bar" style="margin:4px 0 14px">
        <div class="filters seg">${[["top", "Mais vendidos"], ["com", "Maior comissão"], ["new", "Novos"]].map(([k, l]) => `<button data-mksort="${k}" class="${mkt.sort === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <span class="sp"></span><label class="csearch">${ic("search")}<input id="mkQ" type="search" placeholder="Procurar produto ou produtor" value="${esc(mkt.q)}" autocomplete="off"></label>
      </div>
      <div class="mk-grid" id="mkList"></div>`;
    paintMarket();
  }
  function paintMarket() {
    const el = document.getElementById("mkList"); if (!el) return;
    document.querySelectorAll("[data-mksort]").forEach((b) => b.classList.toggle("on", b.dataset.mksort === mkt.sort));
    const q = mkt.q.trim().toLowerCase();
    let rows = mkt.rows.filter((p) => !q || (p.name + " " + p.producer_name + " " + (p.description || "")).toLowerCase().includes(q));
    if (mkt.sort === "com") rows = rows.slice().sort((a, b) => b.commission - a.commission);
    if (mkt.sort === "new") rows = rows.slice().sort((a, b) => b.id - a.id);
    const T = PTYPES;
    el.innerHTML = rows.length ? rows.map((p) => { const own = ME && p.producer_id === ME.producer.id; const t = T[p.type] || T.outro; return `<article class="mk card">
      <div class="mk-img" style="${p.image_url ? `background-image:url('${esc(p.image_url)}')` : ""}">${p.image_url ? "" : `<span>${esc(p.name.slice(0, 1))}</span>`}${p.hot ? `<em>Em alta</em>` : ""}</div>
      <div class="mk-b"><span class="ptype">${ic(t[1])}${t[0]}</span><h3>${esc(p.name)}</h3><span class="muted small">por ${esc(p.producer_name)}</span>
        <div class="mk-money"><span><small>Preço</small><b>${kz(p.price)}</b></span><span class="c"><small>Ganhas ${p.commission_pct}%</small><b>${kz(p.commission)}</b></span></div>
        <div class="row"><a class="btn sm" href="/c/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener">${ic("eye")}Ver</a>${own ? `<span class="pill s-paid">É teu</span>` : `<button class="btn sm dark sp" data-mkjoin="${p.id}">Quero afiliar-me</button>`}</div></div>
    </article>`; }).join("") : `<div class="card empty big" style="grid-column:1/-1"><span class="empty-ic">${ic("store")}</span><b>${mkt.rows.length ? "Nada encontrado" : "O mercado ainda está vazio"}</b>${mkt.rows.length ? "Experimenta outra palavra." : "Assim que um produtor abrir um produto a afiliados, aparece aqui."}</div>`;
  }
  function marketJoin(p) {
    const me = (ME && ME.producer) || {};
    modal(`Afiliar-me a “${esc(p.name)}”`, `<p class="small" style="margin:0 0 12px">Ganhas <b>${kz(p.commission)}</b> (${p.commission_pct}%) por venda. ${esc(p.producer_name)} analisa o pedido e envia-te o link pelo WhatsApp.</p>
      <label class="f"><span>Nome completo</span><input class="in" name="name" value="${esc(me.name || "")}" required maxlength="120"></label>
      <label class="f"><span>WhatsApp</span><input class="in" name="phone" type="tel" inputmode="numeric" value="${esc(fmtPhone(me.phone || ""))}" placeholder="923 000 000" required maxlength="11"></label>
      <label class="f"><span>E-mail</span><input class="in" name="email" type="email" value="${esc(me.email || "")}" maxlength="160"></label>
      <label class="f"><span>Onde vais divulgar?</span><textarea class="in" name="channel" rows="2" maxlength="300" placeholder="Ex.: Instagram com 5 mil seguidores, grupos de WhatsApp…"></textarea></label>
      <label class="check"><input type="checkbox" name="agree"> Não vou fazer spam nem prometer resultados que o produto não garante.</label>`,
      async (f) => {
        if (!f.agree.checked) throw new Error("Confirma o compromisso para continuar.");
        const r = await fetch("/api/p?a=affiliate_apply", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: f.name.value, phone: f.phone.value, email: f.email.value, channel: f.channel.value, producer_id: p.producer_id, product_id: p.id }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Não foi possível enviar. Tenta outra vez.");
        toast("Pedido enviado. Recebes o link no WhatsApp quando for aprovado.");
      }).querySelector('button[type="submit"]').textContent = "Enviar pedido";
  }

  // ---------- Webhooks ----------
  const EVLABEL = { "order.created": "Pedido criado (referência gerada)", "order.proof_submitted": "Comprovativo enviado", "order.paid": "Pagamento confirmado", "order.cancelled": "Pedido cancelado" };
  async function pageHooks() {
    const r = await api("webhooks");
    cache.hooks = r;
    view().innerHTML = intBack() + top("Webhooks", "Envia cada pedido para outros sistemas (n8n, Zapier, Make, o teu CRM)", `<button class="btn gold" data-act="newHook">${ic("plus")} Novo webhook</button>`) + `
      <div class="grid" style="margin-bottom:14px">${r.hooks.length ? r.hooks.map((h) => `<section class="card">
        <div class="row"><b class="sp mono" style="word-break:break-all">${esc(h.url)}</b>${h.active ? `<span class="pill s-paid">Ativo</span>` : `<span class="pill s-expired">Pausado</span>`}</div>
        <div class="muted small" style="margin:8px 0">${(h.events || []).map((e) => EVLABEL[e] || e).join(" · ")}</div>
        <div class="small">Segredo: <code class="mono">${esc(h.secret)}</code></div>
        <div class="small muted" style="margin-top:4px">Último envio: ${h.last_status ? `${esc(h.last_status)} · ${when(h.last_at)}` : "nenhum"}</div>
        <div class="row" style="margin-top:12px"><button class="btn sm" data-test-hook="${h.id}">Enviar teste</button><button class="btn sm" data-edit-hook="${h.id}">Editar</button><button class="btn sm red" data-del-hook="${h.id}">Apagar</button></div>
      </section>`).join("") : `<div class="card empty"><b>Sem webhooks</b>Adiciona um URL para receber os pedidos noutra ferramenta.</div>`}</div>
      <section class="card"><h2>Como é o envio</h2><p class="muted small" style="margin:0 0 10px">POST em JSON. O cabeçalho <code>X-Midas-Signature</code> traz o HMAC-SHA256 do corpo com o segredo do webhook.</p>
<pre class="code">{
  "event": "order.paid",
  "sent_at": "2026-12-17T10:00:00.000Z",
  "data": {
    "id": "MD-7KQ2XP", "status": "paid", "total": 19900, "currency": "AOA",
    "customer": { "name": "Maria João", "phone": "923456789", "email": "maria@exemplo.com" },
    "items": [{ "product_id": 2, "name": "Consulta presencial", "price": 15000, "bump": false }],
    "utm": { "utm_source": "fb", "utm_campaign": "dezembro" }
  }
}</pre></section>`;
  }
  function hookModal(h = {}) {
    const ev = h.events || ["order.paid"];
    modal(h.id ? "Editar webhook" : "Novo webhook", `
      <label class="f"><span>URL de destino</span><input class="in" name="url" value="${esc(h.url || "")}" placeholder="https://…" required></label>
      <div class="sect">Quando enviar</div>
      ${Object.entries(EVLABEL).map(([k, l]) => `<label class="check"><input type="checkbox" name="ev" value="${k}" ${ev.includes(k) ? "checked" : ""}> ${l}</label>`).join("")}
      <label class="check" style="margin-top:14px"><input type="checkbox" name="active" ${h.active !== false ? "checked" : ""}> Ativo</label>
    `, async (f) => {
      await api("webhook_save", { id: h.id, url: f.url.value, events: [...f.querySelectorAll('[name="ev"]:checked')].map((i) => i.value), active: f.active.checked });
      toast("Webhook guardado"); route();
    });
  }

  // ---------- Definições ----------
  async function pageSettings() {
    const [s, h] = await Promise.all([api("settings"), api("health")]);
    const me = s.producer;
    view().innerHTML = top("Definições", "A tua conta, a tua marca, as notificações e a segurança") + `
      <form id="settingsForm" class="grid g2 stack">
        <section class="card"><h2>${ic("user")} Perfil</h2>
          <div class="avup">${avatar(me)}<div><div class="row"><button type="button" class="btn sm dark" data-act="avatarPick">${ic("cam")} ${me.avatar_url ? "Mudar foto" : "Carregar foto"}</button>${me.avatar_url ? `<button type="button" class="btn sm" data-act="avatarDel">Remover</button>` : ""}</div><small>JPG ou PNG. Cortamos ao centro em formato quadrado.</small></div></div>
          <label class="f"><span>O teu nome</span><input class="in" name="p_name" value="${esc(me.name)}" autocomplete="name"></label>
          <div class="grid g2 form2">
            <label class="f"><span>E-mail de acesso</span><input class="in" name="p_email" type="email" value="${esc(me.email)}" ${me.owner ? "" : ""}></label>
            <label class="f"><span>WhatsApp</span><input class="in" name="p_phone" value="${esc(me.phone || "")}" inputmode="numeric" placeholder="923 000 000"></label>
          </div>
          <label class="f"><span>Nome da marca (aparece no checkout)</span><input class="in" name="business_name" value="${esc(s.business_name || "")}"></label>
        </section>
        <section class="card"><h2>Suporte ao cliente</h2>
          <label class="f"><span>WhatsApp de suporte</span><input class="in" name="support_whatsapp" value="${esc(s.support_whatsapp || "")}" inputmode="numeric" placeholder="923 000 000"><small>Aparece no checkout e na área de membros para os clientes te contactarem.</small></label>
          <label class="f"><span>E-mail de suporte</span><input class="in" name="support_email" type="email" value="${esc(s.support_email || "")}" placeholder="suporte@exemplo.com"></label>
        </section>
        <section class="card"><h2>${ic("mail")} Notificações de venda</h2>
          <label class="f"><span>E-mail para avisos</span><input class="in" name="notify_email" type="email" value="${esc(s.notify_email)}" placeholder="tu@exemplo.com"><small>${me.owner ? "Recebes um e-mail sempre que um cliente envia o comprovativo (de qualquer produtor)." : "Recebes um e-mail quando chega um comprovativo e quando a venda é aprovada."}</small></label>
          ${me.owner ? `<dl class="kv small" style="margin:6px 0 14px">
            <dt>Envio de e-mails</dt><dd class="${h.resend ? "ok" : "no"}">${h.resend ? "Ligado" : "Falta o RESEND_API_KEY"}</dd>
            <dt>Remetente</dt><dd>${esc(h.email_from)}</dd>
            <dt>Base de dados</dt><dd class="${h.db ? "ok" : "no"}">${h.db ? "Ligada" : "Sem ligação"}</dd>
          </dl>` : ""}
          <button type="button" class="btn" data-act="testEmail" ${h.resend ? "" : "disabled"}>${ic("mail")} Enviar e-mail de teste</button>
        </section>
        <section class="card"><h2>${ic("shield")} Segurança</h2>
          <dl class="kv small" style="margin:0 0 14px">
            ${me.owner ? `<dt>Força da palavra-passe</dt><dd class="${h.pw_strength >= 4 ? "ok" : h.pw_strength >= 3 ? "" : "no"}">${["Muito fraca", "Fraca", "Fraca", "Razoável", "Forte", "Muito forte"][h.pw_strength] || "—"}</dd>` : ""}
            <dt>Tentativas de entrada</dt><dd>bloqueio de 15 min após 8 erros</dd>
            <dt>Sessão</dt><dd>expira ao fim de 14 dias</dd>
          </dl>
          <details class="pwbox"><summary class="btn">Mudar a palavra-passe</summary>
            <label class="f"><span>Palavra-passe atual</span><input class="in" id="pwCur" type="password" autocomplete="current-password"></label>
            <label class="f"><span>Nova palavra-passe</span><input class="in" id="pwNew" type="password" autocomplete="new-password" minlength="10"><small>10 ou mais caracteres, com maiúsculas, números ou símbolos. Termina a sessão nos outros aparelhos.</small></label>
            <button type="button" class="btn dark" data-act="pwChange">Guardar palavra-passe</button>
          </details>
          <button type="button" class="btn red" data-act="logoutAll" style="margin-top:10px">Terminar sessão em todos os dispositivos</button>
        </section>
        <section class="card"><h2>${ic("people")} Afiliados e app</h2>
          <label class="f"><span>Comissão padrão para novos afiliados</span><div class="pfx"><input class="in" name="affiliate_pct" type="number" min="0" max="90" value="${esc(s.affiliate_pct ?? 30)}"><span>%</span></div></label>
          <button type="button" class="btn dark" data-act="install">${ic("down")} Instalar a app MidasPay neste dispositivo</button>
          <p class="small muted" style="margin:10px 0 0">No iPhone: botão Partilhar do Safari → "Adicionar ao ecrã principal".</p>
        </section>
        <section class="card" style="grid-column:1/-1"><h2>Mensagem de recuperação (WhatsApp)</h2>
          <label class="f"><textarea class="in" name="recovery_message" rows="4">${esc(s.recovery_message)}</textarea>
          <small>Variáveis: {nome} {produto} {valor} {entidade} {referencia} {link}. O {link} abre o pedido do cliente já com a referência.</small></label>
        </section>
        <div class="savebar"><button class="btn gold" type="submit">Guardar definições</button></div>
      </form>`;
    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      try {
        await api("profile_save", { name: f.p_name.value, email: f.p_email.value, phone: f.p_phone.value });
        await api("settings_save", { business_name: f.business_name.value, notify_email: f.notify_email.value.trim(), support_whatsapp: f.support_whatsapp.value, support_email: f.support_email.value.trim(), recovery_message: f.recovery_message.value, affiliate_pct: Number(f.affiliate_pct.value) });
        cache.settings = null;
        await refreshMe();
        toast("Definições guardadas");
      } catch (x) { toast(x.message, true); }
    });
  }

  // ---------- Afiliados ----------
  const AFSTATUS = { pending: ["Por aprovar", "s-review"], active: ["Ativo", "s-paid"], blocked: ["Bloqueado", "s-cancelled"] };
  async function pageAffiliates() {
    const r = await api("affiliates");
    cache.affiliates = r;
    const pend = r.affiliates.filter((a) => a.status === "pending").length;
    const due = r.affiliates.reduce((t, a) => t + a.due, 0);
    view().innerHTML = top("Afiliados", "Os aliados que espalham o teu toque e ganham com ele") + `
      <div class="grid g3" style="margin-bottom:14px">
        <div class="stat" style="--c:var(--gold)"><span class="k">Por aprovar</span><span class="v">${pend}</span><span class="m">pedidos novos</span></div>
        <div class="stat" style="--c:var(--paid)"><span class="k">Afiliados ativos</span><span class="v">${r.affiliates.filter((a) => a.status === "active").length}</span><span class="m">comissão padrão ${r.default_pct}%</span></div>
        <div class="stat" style="--c:#B7791F"><span class="k">Comissões ${r.can_payout ? "a pagar" : "em aberto"}</span><span class="v" style="font-size:22px">${kz(due)}</span><span class="m">de vendas já confirmadas</span></div>
      </div>
      <section class="card" style="margin-bottom:14px"><h2>Página de inscrição</h2>
        <p class="small muted" style="margin:0 0 6px">Partilha este link com quem quer vender o teu produto. Os pedidos aparecem aqui para aprovares. Os produtos marcados “No mercado” aparecem também no <a href="/mercado" target="_blank" rel="noopener">Mercado MidasPay</a>.</p>
        <div class="linkbox"><code>${esc(r.signup_url)}</code><a class="btn sm" href="${esc(r.signup_url)}" target="_blank" rel="noopener" aria-label="Abrir">${ic("open")}</a><button class="btn sm" data-copy="${esc(r.signup_url)}">Copiar</button></div>
        ${r.can_payout ? "" : `<p class="small muted" style="margin:10px 0 0">As comissões são descontadas de cada venda e pagas pela MidasPay diretamente ao afiliado, que pede o levantamento no painel dele.</p>`}</section>
      <section class="card" style="padding:6px 14px"><div class="list">${r.affiliates.length ? r.affiliates.map((a) => `
        <div class="li" style="cursor:default;flex-wrap:wrap"><span class="av">${esc(initials(a.name))}</span>
          <span class="t"><b>${esc(a.name)} <span class="muted small">· ${esc(a.code)}</span></b><span>+244 ${esc(fmtPhone(a.phone))} · ${a.commission_pct}% · ${a.sales} vendas · ${kz(a.revenue)}</span>${a.channel ? `<span>${esc(a.channel)}</span>` : ""}</span>
          <span class="row">${(() => { const st = AFSTATUS[a.status] || [a.status, ""]; return `<span class="pill ${st[1]}">${st[0]}</span>`; })()}
            ${a.status === "pending" ? `<button class="btn sm green" data-aff-approve="${a.id}">Aprovar</button>` : ""}
            ${a.status === "active" ? `<a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/244${esc(a.phone)}?text=${encodeURIComponent(`Olá ${a.name.split(" ")[0]}! O teu acesso de afiliado foi aprovado. O teu painel com os teus links e comissões: ${r.site}/afiliado?k=${a.token}`)}">${ic("wa")} Enviar painel</a>` : ""}
            ${a.due > 0 && r.can_payout ? `<button class="btn sm" data-aff-pay="${a.id}">Marcar ${kz(a.due)} como pago</button>` : a.due > 0 ? `<span class="small muted">${kz(a.due)} por pagar</span>` : ""}
            <button class="btn sm" data-aff-edit="${a.id}">Editar</button>
          </span></div>`).join("") : `<div class="empty"><b>Ainda sem aliados</b>Partilha a página de inscrição para começares a receber pedidos.</div>`}</div></section>`;
  }
  function affiliateModal(a) {
    modal("Editar afiliado", `
      <label class="f"><span>Nome</span><input class="in" name="name" value="${esc(a.name)}"></label>
      <div class="grid g2 form2"><label class="f"><span>Telefone</span><input class="in" name="phone" value="${esc(a.phone)}" inputmode="numeric"></label>
      <label class="f"><span>Comissão</span><div class="pfx"><input class="in" name="commission_pct" type="number" min="0" max="90" value="${a.commission_pct}"><span>%</span></div></label></div>
      <label class="f"><span>E-mail</span><input class="in" name="email" value="${esc(a.email)}"></label>
      <label class="f"><span>Estado</span><select class="in" name="status">${Object.entries(AFSTATUS).map(([k, v]) => `<option value="${k}" ${a.status === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>
      <div class="linkbox"><code>${esc(cache.affiliates.site)}/afiliado?k=${esc(a.token)}</code><button type="button" class="btn sm" data-copy="${esc(cache.affiliates.site)}/afiliado?k=${esc(a.token)}">Copiar painel</button></div>
      <p class="small muted">O link do painel é privado: dá acesso às comissões deste afiliado.</p>
    `, async (f) => {
      await api("affiliate_save", { id: a.id, name: f.name.value, phone: f.phone.value, email: f.email.value, commission_pct: Number(f.commission_pct.value), status: f.status.value });
      toast("Afiliado guardado"); route();
    }, `<button type="button" class="btn red" data-aff-del="${a.id}">Apagar</button>`);
  }


  // ---------- Área de membros (conteúdo) ----------
  async function pageContent(pid) {
    if (!pid) {
      const [prods, courses] = await Promise.all([api("products"), api("my_courses")]);
      cache.products = prods;
      const own = courses.filter((c) => c.own_area);
      const ownIds = new Set(own.map((c) => c.product_id));
      const area = prods.filter((p) => p.delivery === "area" && !ownIds.has(p.id));
      const ownHtml = own.map((c) => `<section class="card owncourse">
        <div class="oc-img" style="${(c.config && c.config.hero_url) || c.image_url ? `background-image:url('${esc((c.config && c.config.hero_url) || c.image_url)}')` : ""}"><span>Área própria · só na tua conta</span></div>
        <div class="oc-b"><h3>${esc(c.title)}</h3><p class="small muted" style="margin:0">Área de membros com domínio próprio: <b>${esc(c.own_url.replace(/^https?:\/\//, ""))}</b>. Abre já como administrador, sem nova palavra-passe.</p>
          <div class="kpis"><span><b>${c.modules}</b> módulos</span><span><b>${c.lessons}</b> aulas</span><span><b>${c.students}</b> alunos</span></div>
          <div class="row"><button class="btn gold" data-sso="1">${ic("play")} Abrir e editar a área de membros</button><a class="btn" href="${esc(c.own_url)}" target="_blank" rel="noopener">${ic("open")} Ver como aluno</a>${c.product_id ? `<button class="btn" data-act="students" data-pid="${c.product_id}">${ic("people")} Alunos</button>` : ""}</div></div>
      </section>`).join("");
      view().innerHTML = top("Área de membros", "Onde os teus alunos assistem às aulas, ao estilo Netflix", `<a class="btn" href="/aluno" target="_blank" rel="noopener">${ic("open")} Ver a área do aluno</a>`) + `
        ${ownHtml}${own.length && area.length ? `<h2 style="font-size:15px;margin:0 0 12px">Cursos na área de membros MidasPay</h2>` : ""}
        ${area.length ? `<div class="grid g3 stack">${area.map((p) => `<a class="card ccard" href="#/conteudo/${p.id}">
            <span class="ccover" style="${p.image_url ? `background-image:url('${esc(p.image_url)}')` : ""}">${p.image_url ? "" : ic("play")}</span>
            <b>${esc(p.name)}</b><span class="muted small">${p.lessons} ${p.lessons === 1 ? "aula" : "aulas"} · ${p.sales} ${p.sales === 1 ? "aluno" : "alunos"}</span>
            <span class="btn sm dark" style="margin-top:10px">Gerir aulas</span></a>`).join("")}</div>`
        : own.length ? "" : `<div class="card empty big"><span class="empty-ic">${ic("play")}</span><b>Ainda sem cursos na área de membros</b>Cria um produto e escolhe “Área de membros MidasPay” em <i>Como o cliente recebe</i>. Os teus alunos entram em <b>${esc(origin)}/aluno</b> com o e-mail da compra.
          <button class="btn gold" data-act="newProduct" style="margin-top:14px">${ic("plus")} Criar um curso</button></div>`}
        ${prods.some((p) => p.delivery !== "area") ? `<p class="small muted" style="margin-top:14px">Produtos com outro tipo de entrega (link ou manual) não aparecem aqui. Podes mudá-los em Produtos → Editar → Como o cliente recebe.</p>` : ""}`;
      return;
    }
    const d = await api("course", undefined, `&product=${encodeURIComponent(pid)}`);
    cache.course = d;
    const c = d.course;
    const nLessons = c.modules.reduce((t, m) => t + m.lessons.length, 0);
    view().innerHTML = top(esc(c.title), `${c.modules.length} ${c.modules.length === 1 ? "módulo" : "módulos"} · ${nLessons} ${nLessons === 1 ? "aula" : "aulas"} · ${d.students} ${d.students === 1 ? "aluno" : "alunos"}`,
      `<div class="row"><a class="btn sm" href="#/conteudo">← Cursos</a><a class="btn sm" href="/aluno" target="_blank" rel="noopener">${ic("open")} Ver como aluno</a><button class="btn sm" data-act="students" data-pid="${d.product.id}">${ic("people")} Alunos</button></div>`) + `
      <section class="card course-head" style="margin-bottom:14px">
        <div class="ch-cover" style="${c.hero_url || d.product.image_url ? `background-image:url('${esc(c.hero_url || d.product.image_url)}')` : ""}"></div>
        <div class="sp"><b>${esc(c.title)}</b><p class="small muted" style="margin:4px 0 0">${esc(c.tagline || "Sem descrição: escreve uma frase que motive o aluno a começar.")}</p></div>
        <button class="btn sm" data-act="courseEdit">Editar capa e título</button>
      </section>
      <div id="mods">${c.modules.length ? c.modules.map((m, mi) => `<section class="card mod">
        <div class="mod-h"><span class="mod-n">${mi + 1}</span><div class="sp"><b>${esc(m.title)}</b>${m.subtitle ? `<span class="muted small">${esc(m.subtitle)}</span>` : ""}</div>
          <span class="mv"><button class="ib" data-cmove="module:${m.id}:up" aria-label="Subir módulo" ${mi === 0 ? "disabled" : ""}>${ic("up")}</button><button class="ib" data-cmove="module:${m.id}:down" aria-label="Descer módulo" ${mi === c.modules.length - 1 ? "disabled" : ""}>${ic("dn")}</button></span>
          <button class="btn sm" data-cmod="${m.id}">Editar</button></div>
        <div class="lessons">${m.lessons.map((l, li) => `<div class="les">
          <span class="les-ic ${l.has_video ? "v" : ""}">${ic(l.has_video ? "play" : "prod")}</span>
          <span class="sp"><b>${esc(l.title)}</b><span class="muted small">${l.has_video ? "Vídeo" : "Texto"}${l.duration ? ` · ${esc(l.duration)}` : ""}${l.material_url ? " · material" : ""}</span></span>
          <span class="mv"><button class="ib" data-cmove="lesson:${l.id}:up" aria-label="Subir aula" ${li === 0 ? "disabled" : ""}>${ic("up")}</button><button class="ib" data-cmove="lesson:${l.id}:down" aria-label="Descer aula" ${li === m.lessons.length - 1 ? "disabled" : ""}>${ic("dn")}</button></span>
          <button class="btn sm" data-cles="${l.id}" data-mod="${m.id}">Editar</button></div>`).join("") || `<p class="muted small" style="margin:6px 4px">Ainda sem aulas neste módulo.</p>`}</div>
        <button class="btn sm add-les" data-cles-add="${m.id}">${ic("plus")} Adicionar aula</button>
      </section>`).join("") : `<div class="card empty big"><span class="empty-ic">${ic("play")}</span><b>Começa pelo primeiro módulo</b>Organiza o curso em módulos (ex.: “Módulo 1: Fundamentos”) e dentro de cada um adiciona as aulas, com vídeo do YouTube, Vimeo, Panda ou Bunny.</div>`}</div>
      <button class="btn gold" data-act="modAdd" style="margin-top:4px">${ic("plus")} Novo módulo</button>`;
  }
  const findMod = (id) => cache.course.course.modules.find((m) => m.id === Number(id));
  const findLes = (id) => { for (const m of cache.course.course.modules) { const l = m.lessons.find((x) => x.id === Number(id)); if (l) return l; } return null; };
  async function courseCall(action, body) {
    const d = await api(action, { product_id: cache.course.product.id, ...body });
    cache.course = d; refreshMe();
    await pageContent(d.product.id);
  }
  function moduleModal(m = {}) {
    modal(m.id ? "Editar módulo" : "Novo módulo", `
      <label class="f"><span>Título</span><input class="in" name="title" value="${esc(m.title || "")}" required placeholder="Ex.: Módulo 1 — Fundamentos"></label>
      <label class="f"><span>Subtítulo (opcional)</span><input class="in" name="subtitle" value="${esc(m.subtitle || "")}" placeholder="O que o aluno aprende neste módulo"></label>
      <label class="f"><span>Capa do módulo (vertical, opcional)</span>${imgPick("cover_url", m.cover_url, true)}</label>
    `, async (f) => { await courseCall("module_save", { id: m.id, title: f.title.value, subtitle: f.subtitle.value, cover_url: f.cover_url.value }); toast(m.id ? "Módulo guardado" : "Módulo criado"); },
    m.id ? `<button type="button" class="btn red" data-act="modDel" data-id="${m.id}">Apagar</button>` : "");
  }
  function lessonModal(l = {}, moduleId) {
    const vurl = l.youtube_id ? `https://youtu.be/${l.youtube_id}` : (l.video_url || "");
    modal(l.id ? "Editar aula" : "Nova aula", `
      <label class="f"><span>Título da aula</span><input class="in" name="title" value="${esc(l.title || "")}" required placeholder="Ex.: Aula 1 — Boas-vindas"></label>
      <label class="f"><span>Vídeo</span><input class="in" name="video" value="${esc(vurl)}" placeholder="Link do YouTube (não listado), Vimeo, Panda, Bunny ou .mp4"><small>Dica: no YouTube, carrega o vídeo como <b>Não listado</b> e cola aqui o link.</small></label>
      <div class="vprev" id="vprev"></div>
      <div class="grid g2 form2">
        <label class="f"><span>Duração (opcional)</span><input class="in" name="duration" value="${esc(l.duration || "")}" placeholder="Ex.: 12 min"></label>
        <label class="f"><span>Material de apoio (opcional)</span><input class="in" name="material_url" value="${esc(l.material_url || "")}" placeholder="Link para PDF, Drive…"></label>
      </div>
      <label class="f"><span>Texto da aula</span><textarea class="in" name="body" rows="8" placeholder="Resumo, passo a passo, links…">${esc(l.body || "")}</textarea><small>Formatação simples: <code>## Título</code>, <code>- lista</code>, <code>**negrito**</code>.</small></label>
    `, async (f) => { await courseCall("lesson_save", { id: l.id, module_id: moduleId, title: f.title.value, video: f.video.value, duration: f.duration.value, material_url: f.material_url.value, body: f.body.value }); toast(l.id ? "Aula guardada" : "Aula adicionada"); },
    l.id ? `<button type="button" class="btn red" data-act="lesDel" data-id="${l.id}">Apagar</button>` : "");
    const f = document.querySelector(".modal");
    const prev = () => {
      const v = f.video.value.trim(), box = f.querySelector("#vprev");
      const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
      box.innerHTML = m ? `<img src="https://i.ytimg.com/vi/${m[1]}/mqdefault.jpg" alt="Pré-visualização do vídeo"><span>${ic("check")} Vídeo do YouTube reconhecido</span>` : v ? `<span>${/^https:\/\//.test(v) ? ic("check") + " Link de vídeo aceite" : "O link tem de começar por https://"}</span>` : "";
    };
    f.video.addEventListener("input", prev); prev();
  }
  function courseModal() {
    const c = cache.course.course;
    modal("Capa e título do curso", `
      <label class="f"><span>Título</span><input class="in" name="title" value="${esc(c.title)}" required></label>
      <label class="f"><span>Frase de boas-vindas</span><input class="in" name="tagline" value="${esc(c.tagline || "")}" maxlength="300" placeholder="Ex.: Do zero ao teu primeiro cliente em 30 dias."></label>
      <label class="f"><span>Imagem de capa (horizontal, 1600 × 600)</span>${imgPick("hero_url", c.hero_url)}</label>
      <label class="f"><span>WhatsApp de suporte aos alunos</span><input class="in" name="support_whatsapp" value="${esc(c.support_whatsapp || "")}" inputmode="numeric" placeholder="Vazio = o das Definições"></label>
    `, async (f) => { await courseCall("course_save", { title: f.title.value, tagline: f.tagline.value, hero_url: f.hero_url.value, support_whatsapp: f.support_whatsapp.value }); toast("Curso atualizado"); });
  }
  async function studentsSheet(pid) {
    const d = await api("students", undefined, `&product=${pid}`);
    const row = (x, grant) => `<div class="li" style="cursor:default"><span class="av">${esc(initials(x.name || x.email))}</span>
      <span class="t"><b>${esc(x.name || x.email)}</b><span>${esc(x.email)}${grant ? ` · acesso dado (${esc(x.code)})` : ` · ${esc(x.order_id)}`}</span></span>
      <span class="r small">${x.member ? `<span class="pill s-paid">${x.member.done} aulas vistas</span>` : `<span class="pill s-expired">Ainda não entrou</span>`}${grant ? ` <button class="btn sm red" data-grant-del="${x.id}">Remover</button>` : ""}</span></div>`;
    const bg = document.createElement("div");
    bg.className = "drawer-bg";
    bg.innerHTML = `<div class="drawer" role="dialog" aria-label="Alunos"><div class="drawer-h"><h3>Alunos</h3><button data-act="close" aria-label="Fechar">×</button></div><div class="drawer-b">
      <form class="card" id="grantForm"><h2>Dar acesso manualmente</h2><p class="small muted" style="margin:0 0 10px">Para quem pagou por fora, bónus ou parcerias. A pessoa recebe um código para criar a conta em /aluno.</p>
        <div class="row"><input class="in sp" name="email" type="email" placeholder="email@exemplo.com" required><button class="btn dark" type="submit">Dar acesso</button></div><div id="grantOut"></div></form>
      <div class="card" style="padding:6px 14px"><div class="list">${d.buyers.length + d.grants.length ? d.buyers.map((x) => row(x)).join("") + d.grants.map((x) => row(x, true)).join("") : `<div class="empty"><b>Ainda sem alunos</b>Quando a primeira venda for confirmada, o aluno aparece aqui.</div>`}</div></div>
    </div></div>`;
    document.body.appendChild(bg);
    bg.addEventListener("click", async (e) => {
      if (e.target === bg || e.target.closest('[data-act="close"]')) return bg.remove();
      const g = e.target.closest("[data-grant-del]");
      if (g && await ask("Remover este acesso?")) { await api("grant_del", { id: Number(g.dataset.grantDel) }); bg.remove(); studentsSheet(pid); }
    });
    bg.querySelector("#grantForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const r = await api("grant", { product_id: Number(pid), email: e.target.email.value });
        const msg = `Olá! O teu acesso está pronto. Entra em ${r.link} e cria a tua palavra-passe com o código ${r.code}.`;
        bg.querySelector("#grantOut").innerHTML = `<div class="linkbox"><code>${esc(r.code)} · ${esc(r.email)}</code><button type="button" class="btn sm" data-copy="${esc(msg)}">Copiar mensagem</button></div>`;
        toast("Acesso criado");
      } catch (x) { toast(x.message, true); }
    });
  }

  // ---------- Cupões ----------
  async function pageCoupons() {
    const [rows, prods] = await Promise.all([api("coupons"), cache.products ? Promise.resolve(cache.products) : api("products")]);
    cache.coupons = rows; cache.products = prods;
    const label = (c) => c.kind === "fixed" ? `− ${kz(c.value)}` : `− ${c.value}%`;
    view().innerHTML = top("Cupões", "Descontos para campanhas, lançamentos e clientes especiais", `<button class="btn gold" data-act="newCoupon">${ic("plus")} Novo cupão</button>`) + prodTabs("cupoes") + `
      ${rows.length ? `<div class="grid g3 stack">${rows.map((c) => {
        const expired = c.expires_at && new Date(c.expires_at) < new Date();
        const full = c.max_uses > 0 && c.uses >= c.max_uses;
        const on = c.active && !expired && !full;
        return `<section class="card coupon ${on ? "" : "off"}">
          <div class="row"><code class="cpn">${esc(c.code)}</code><span class="sp"></span>${on ? `<span class="pill s-paid">Ativo</span>` : `<span class="pill s-expired">${expired ? "Expirado" : full ? "Esgotado" : "Pausado"}</span>`}</div>
          <div class="cpv">${label(c)}</div>
          <div class="muted small">${c.product_name ? esc(c.product_name) : "Todos os produtos"}${c.expires_at ? ` · até ${new Date(c.expires_at).toLocaleDateString("pt-PT")}` : ""}</div>
          <div class="kpis"><span><b>${c.uses}</b>${c.max_uses ? ` / ${c.max_uses}` : ""} usos</span><span><b>${c.paid_uses}</b> pagos</span><span><b>${kz(c.discounted)}</b> em descontos</span></div>
          <div class="row" style="margin-top:12px"><button class="btn sm" data-coupon="${c.id}">Editar</button><button class="btn sm" data-copy="${esc(c.code)}">Copiar código</button></div>
        </section>`;
      }).join("")}</div>`
      : `<div class="card empty big"><span class="empty-ic">${ic("tag")}</span><b>Sem cupões</b>Cria um código como <b>NATAL20</b>: o cliente escreve-o no checkout e o desconto é aplicado na hora.<button class="btn gold" data-act="newCoupon" style="margin-top:14px">${ic("plus")} Criar cupão</button></div>`}`;
  }
  function couponModal(c = {}) {
    const prods = cache.products || [];
    modal(c.id ? "Editar cupão" : "Novo cupão", `
      <label class="f"><span>Código</span><input class="in mono up" name="code" value="${esc(c.code || "")}" required maxlength="30" placeholder="Ex.: NATAL20"><small>Letras e números, sem espaços. O cliente escreve-o no checkout.</small></label>
      <div class="grid g2 form2">
        <label class="f"><span>Tipo de desconto</span><select class="in" name="kind"><option value="pct" ${c.kind !== "fixed" ? "selected" : ""}>Percentagem (%)</option><option value="fixed" ${c.kind === "fixed" ? "selected" : ""}>Valor fixo (Kz)</option></select></label>
        <label class="f"><span>Desconto</span><input class="in" name="value" type="number" min="1" value="${c.value || ""}" required placeholder="Ex.: 20"></label>
      </div>
      <label class="f"><span>Válido para</span><select class="in" name="product_id"><option value="">Todos os meus produtos</option>${prods.map((p) => `<option value="${p.id}" ${c.product_id === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
      <div class="grid g2 form2">
        <label class="f"><span>Limite de usos</span><input class="in" name="max_uses" type="number" min="0" value="${c.max_uses || ""}" placeholder="Sem limite"></label>
        <label class="f"><span>Válido até</span><input class="in" name="expires_at" type="date" value="${c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 10) : ""}"></label>
      </div>
      <label class="check"><input type="checkbox" name="active" ${c.active !== false ? "checked" : ""}> Cupão ativo</label>
    `, async (f) => {
      await api("coupon_save", { id: c.id, code: f.code.value, kind: f.kind.value, value: Number(f.value.value), product_id: Number(f.product_id.value) || null, max_uses: Number(f.max_uses.value) || 0, expires_at: f.expires_at.value, active: f.active.checked });
      toast("Cupão guardado"); route();
    }, c.id ? `<button type="button" class="btn red" data-act="delCoupon" data-id="${c.id}">Apagar</button>` : "");
  }

  // ---------- Financeiro ----------
  async function pageFinance() {
    const f = await api("finance");
    cache.finance = f;
    const b = f.bank || {};
    const WST = { requested: ["Em processamento", "s-review"], paid: ["Pago", "s-paid"], rejected: ["Recusado", "s-cancelled"] };
    view().innerHTML = top("Financeiro", `O teu ouro: o que já podes levantar e o que está a caminho`) + `
      <div class="grid g2 stack" style="margin-bottom:14px">
        <section class="card hero">
          <span class="lab">Saldo disponível para levantar</span>
          <span class="foil">${kz(f.available)}</span>
          <span class="sub">A libertar: <b>${kz(f.pending)}</b> · as vendas ficam disponíveis ${f.release_days ? `${f.release_days} dias depois de pagas (período de garantia)` : "logo que são pagas"}</span>
          <div class="row" style="margin-top:14px;position:relative"><button class="btn gold" data-act="withdraw" ${f.available >= f.withdraw_min && f.available > 0 ? "" : "disabled"}>${ic("bank")} Levantar dinheiro</button>
          ${f.available < f.withdraw_min ? `<span class="small" style="color:#B9AE97">Mínimo para levantar: ${kz(f.withdraw_min)}</span>` : ""}</div>
        </section>
        <form class="card" id="bankForm"><h2>${ic("bank")} Onde recebes</h2>
          <label class="f"><span>IBAN</span><input class="in mono up" name="iban" value="${esc(b.iban || "")}" placeholder="AO06 0000 0000 0000 0000 0000 0" autocomplete="off"></label>
          <div class="grid g2 form2">
            <label class="f"><span>Titular da conta</span><input class="in" name="holder" value="${esc(b.holder || "")}" placeholder="Nome como está no banco"></label>
            <label class="f"><span>Banco</span><input class="in" name="bank" value="${esc(b.bank || "")}" placeholder="Ex.: BAI, BFA, BIC…"></label>
          </div>
          <button class="btn dark" type="submit">${b.iban ? "Atualizar dados" : "Guardar IBAN"}</button>
        </form>
      </div>
      <div class="grid g4" style="margin-bottom:14px">
        <div class="stat" style="--c:var(--paid)"><span class="k">Faturação bruta</span><span class="v">${kz(f.gross)}</span><span class="m">${f.sales} ${f.sales === 1 ? "venda paga" : "vendas pagas"}</span></div>
        <div class="stat" style="--c:var(--gold)"><span class="k">Taxas MidasPay</span><span class="v">${kz(f.fees)}</span><span class="m">${ME ? `${String(ME.platform.fee_pct).replace(".", ",")}%${ME.platform.fee_fixed ? ` + ${kz(ME.platform.fee_fixed)}` : ""} por venda` : ""}</span></div>
        <div class="stat" style="--c:#B7791F"><span class="k">Comissões de afiliados</span><span class="v">${kz(f.commissions)}</span><span class="m">pagas pela MidasPay</span></div>
        <div class="stat" style="--c:#6B7FA8"><span class="k">Já levantado</span><span class="v">${kz(f.withdrawn)}</span><span class="m">${f.requested ? `${kz(f.requested)} em processamento` : "&nbsp;"}</span></div>
      </div>
      ${f.withdrawals.length ? `<section class="card" style="margin-bottom:14px"><h2>Levantamentos</h2><div class="list">${f.withdrawals.map((w) => `<div class="li" style="cursor:default">
        <span class="av">${ic("bank")}</span><span class="t"><b>${kz(w.amount)}</b><span>${fullDate(w.created_at)} · ${esc((w.bank || {}).iban || "")}${w.note ? ` · ${esc(w.note)}` : ""}</span></span>
        <span class="r"><span class="pill ${(WST[w.status] || [])[1] || ""}">${(WST[w.status] || [w.status])[0]}</span></span></div>`).join("")}</div></section>` : ""}
      <section class="card" style="padding:6px 14px 10px"><h2 style="margin:12px 0 4px">Extrato de vendas</h2><div class="list">${f.statement.length ? f.statement.map((o) => {
        const net = o.total - o.fee - o.commission;
        return `<a class="li" href="#/vendas/${esc(o.id)}"><span class="t"><b>${esc((o.items || []).map((i) => i.name).join(" + "))}</b><span>${esc(o.customer_name)} · ${when(o.paid_at)}${o.fee ? ` · taxa ${kz(o.fee)}` : ""}${o.commission ? ` · comissão ${kz(o.commission)}` : ""}</span></span>
          <span class="r"><b class="${o.status === "refunded" ? "no" : ""}">${o.status === "refunded" ? "− " : "+ "}${kz(net)}</b><span class="small muted">${o.status === "refunded" ? "Reembolsada" : o.released ? "Disponível" : `Liberta ${new Date(o.release_at).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" })}`}</span></span></a>`;
      }).join("") : `<div class="empty"><b>Ainda sem vendas pagas</b>Quando um pagamento for confirmado, aparece aqui com a taxa e o valor líquido.</div>`}</div></section>`;
    document.getElementById("bankForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fm = e.target;
      try { await api("bank_save", { iban: fm.iban.value, holder: fm.holder.value, bank: fm.bank.value }); toast("Dados bancários guardados"); refreshMe(); pageFinance(); } catch (x) { toast(x.message, true); }
    });
  }
  function withdrawModal() {
    const f = cache.finance;
    if (!(f.bank || {}).iban) return toast("Indica primeiro o teu IBAN.", true);
    modal("Levantar dinheiro", `
      <p class="small muted" style="margin:0 0 14px">Transferimos para <b>${esc(f.bank.iban)}</b> (${esc(f.bank.holder)}). Os levantamentos são processados em até 2 dias úteis.</p>
      <label class="f"><span>Valor</span><div class="pfx"><input class="in" name="amount" type="number" min="${f.withdraw_min}" max="${f.available}" value="${f.available}" required><span>Kz</span></div><small>Disponível: ${kz(f.available)}${f.withdraw_fee ? ` · taxa de levantamento ${kz(f.withdraw_fee)}` : ""}</small></label>
    `, async (fm) => { await api("withdraw", { amount: Number(fm.amount.value) }); toast("Pedido de levantamento enviado ✓"); pageFinance(); });
  }

  // ---------- Plataforma (administração MidasPay) ----------
  const PTABS = [["resumo", "Resumo"], ["confirmar", "Confirmar pagamentos"], ["produtores", "Produtores"], ["saques", "Levantamentos"], ["config", "Taxas e pagamentos"]];
  async function paintFiles() {
    const box = document.getElementById("filesCard"); if (!box) return;
    const r = await api("plat_files");
    box.innerHTML = `<h2>Armazenamento de imagens</h2>` + (!r.blob
      ? `<p class="muted">As imagens ainda ficam na base de dados, o que a torna mais lenta. Liga o <b>Vercel Blob</b> ao projeto (Vercel → Storage → Blob) e volta a publicar.</p>`
      : r.left ? `<p class="muted">As imagens novas já vão para o Vercel Blob. Ainda há <b>${r.left}</b> imagens antigas (${String(r.mb).replace(".", ",")} MB) na base de dados.</p><button class="btn gold" data-act="moveFiles">Passar as imagens antigas para o Blob</button>`
      : `<p class="muted">${ic("check")} Todas as imagens estão no Vercel Blob, servidas por uma rede de entrega rápida.</p>`);
  }
  async function pagePlatform(tab) {
    tab = PTABS.some((t) => t[0] === tab) ? tab : "resumo";
    const head = top("Plataforma MidasPay", "A administração do reino: pagamentos, produtores, levantamentos e taxas") +
      `<div class="filters">${PTABS.map(([k, l]) => `<a href="#/plataforma/${k}" class="tabl ${tab === k ? "on" : ""}">${l}${k === "confirmar" && platReview ? ` <i>${platReview}</i>` : ""}</a>`).join("")}</div>`;
    if (tab === "resumo") {
      const r = await api("plat_overview");
      platReview = Math.max(0, r.review - reviewCount); paintNav();
      view().innerHTML = head + `
        <section class="card hero" style="margin-bottom:14px"><span class="lab">Volume de vendas (GMV) nos últimos 30 dias</span><span class="foil">${kz(r.gmv30)}</span>
          <span class="sub">Receita da MidasPay em taxas: <b>${kz(r.fees30)}</b> · desde o início: GMV <b>${kz(r.gmv)}</b> · taxas <b>${kz(r.fees)}</b></span></section>
        <div class="grid g4" style="margin-bottom:14px">
          <a class="stat ${r.review ? "act" : ""}" href="#/plataforma/confirmar" style="--c:var(--gold)"><span class="k">Por confirmar</span><span class="v">${r.review}</span><span class="m">${kz(r.review_v)} com comprovativo</span></a>
          <a class="stat" href="#/plataforma/produtores" style="--c:var(--paid)"><span class="k">Produtores</span><span class="v">${r.producers}</span><span class="m">${r.producers_new30} novos em 30 dias${r.producers_pending ? ` · ${r.producers_pending} por aprovar` : ""}</span></a>
          <a class="stat ${r.withdrawals ? "act" : ""}" href="#/plataforma/saques" style="--c:#B7791F"><span class="k">Levantamentos pedidos</span><span class="v">${r.withdrawals}</span><span class="m">${kz(r.withdrawals_v)} por transferir</span></a>
          <a class="stat" href="#/plataforma/config" style="--c:#6B7FA8"><span class="k">Pagamentos</span><span class="v" style="font-size:18px;margin-top:8px">${r.proxypay ? "Automáticos" : "Manuais"}</span><span class="m">${r.proxypay ? "ProxyPay ligada" : "comprovativo + confirmação"}</span></a>
        </div>
        <section class="card"><h2>Produtores que mais vendem (30 dias)</h2><div class="list">${r.top.map((t) => `<div class="li" style="cursor:default"><span class="av">${esc(initials(t.name))}</span><span class="t"><b>${esc(t.name)}</b><span>${t.n} vendas</span></span><span class="r"><b>${kz(t.v)}</b></span></div>`).join("")}</div></section>
        <section class="card" style="margin-top:14px"><h2>Links públicos</h2>
          <div class="linkbox"><code>${esc(origin)}/</code><span class="small muted">Página da MidasPay + criar conta</span><button class="btn sm" data-copy="${esc(origin)}/">Copiar</button></div>
          <div class="linkbox"><code>${esc(origin)}/mercado</code><span class="small muted">Mercado de afiliados</span><button class="btn sm" data-copy="${esc(origin)}/mercado">Copiar</button></div>
          <div class="linkbox"><code>${esc(origin)}/aluno</code><span class="small muted">Área do aluno</span><button class="btn sm" data-copy="${esc(origin)}/aluno">Copiar</button></div>
        </section>
        <section class="card" style="margin-top:14px" id="filesCard"><h2>Armazenamento de imagens</h2><p class="muted small">A verificar…</p></section>`;
      paintFiles();
    } else if (tab === "confirmar") {
      const r = await api("orders", undefined, "&scope=all&status=review");
      const p = await api("orders", undefined, "&scope=all&status=pending");
      platReview = Math.max(0, (r.counts.review || 0) - reviewCount); paintNav();
      const row = (o) => `<button class="li" data-open-order="${esc(o.id)}"><span class="av">${esc(initials(o.customer_name))}</span>
        <span class="t"><b>${esc(o.customer_name)} · ${kz(o.total)}</b><span>${esc(o.product_name || "")} · ${esc(o.producer_name || "")} · ${when(o.proof_at || o.created_at)}</span></span>
        <span class="r">${pill(o.status)}</span></button>`;
      view().innerHTML = head + `
        <section class="card" style="padding:6px 14px;margin-bottom:14px"><h2 style="margin:12px 0 4px">Com comprovativo (${r.orders.length})</h2><div class="list">${r.orders.length ? r.orders.map(row).join("") : `<div class="empty"><b>Tudo confirmado ✓</b>Não há comprovativos à espera.</div>`}</div></section>
        <details class="card"><summary style="cursor:pointer;font-weight:800">A aguardar pagamento (${p.orders.length})</summary><div class="list" style="margin-top:8px">${p.orders.map(row).join("") || `<p class="muted small">Nenhum.</p>`}</div></details>`;
    } else if (tab === "produtores") {
      const r = await api("plat_producers");
      cache.platProducers = r;
      const PST = { active: ["Ativo", "s-paid"], pending: ["Por aprovar", "s-review"], blocked: ["Suspenso", "s-cancelled"] };
      view().innerHTML = head + `<section class="card" style="padding:6px 14px"><div class="list">${r.producers.map((x) => `<div class="li" style="cursor:default;flex-wrap:wrap">
        <span class="av">${esc(initials(x.name))}</span>
        <span class="t"><b>${esc(x.business_name || x.name)}${x.role === "owner" ? ` <span class="muted small">· conta-dona</span>` : ""}</b><span>${esc(x.name)} · ${esc(x.email)}${x.phone ? ` · ${esc(fmtPhone(x.phone))}` : ""}</span>
          <span>${x.products} produtos · ${x.sales} vendas · GMV ${kz(x.gmv)} · taxas ${kz(x.fees)} · saldo ${kz(x.balance)} · taxa ${x.fee_pct === null ? `${String(r.default_fee).replace(".", ",")}% (padrão)` : `${String(x.fee_pct).replace(".", ",")}%`}</span></span>
        <span class="row"><span class="pill ${(PST[x.status] || [])[1]}">${(PST[x.status] || [x.status])[0]}</span>
          ${x.status === "pending" ? `<button class="btn sm green" data-prod-approve="${x.id}">Aprovar</button>` : ""}
          ${x.phone ? `<a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/244${esc(x.phone)}">${ic("wa")}</a>` : ""}
          ${x.role !== "owner" ? `<button class="btn sm" data-prod-edit="${x.id}">Gerir</button>` : ""}</span></div>`).join("")}</div></section>`;
    } else if (tab === "saques") {
      const rows = await api("plat_withdrawals");
      const WST = { requested: ["Por transferir", "s-review"], paid: ["Pago", "s-paid"], rejected: ["Recusado", "s-cancelled"] };
      view().innerHTML = head + `<section class="card" style="padding:6px 14px"><div class="list">${rows.length ? rows.map((w) => `<div class="li" style="cursor:default;flex-wrap:wrap">
        <span class="av">${ic(w.kind === "affiliate" ? "people" : "bank")}</span>
        <span class="t"><b>${kz(w.amount - w.fee)} · ${esc(w.kind === "affiliate" ? `Afiliado ${w.affiliate_name || ""} (de ${w.producer_name})` : w.producer_name)}</b>
          <span>${fullDate(w.created_at)} · IBAN <span class="mono">${esc((w.bank || {}).iban || "")}</span> · ${esc((w.bank || {}).holder || "")}${(w.bank || {}).bank ? ` · ${esc(w.bank.bank)}` : ""}</span>${w.note ? `<span>${esc(w.note)}</span>` : ""}</span>
        <span class="row"><span class="pill ${(WST[w.status] || [])[1]}">${(WST[w.status] || [w.status])[0]}</span>
          ${w.status === "requested" ? `<button class="btn sm" data-copy="${esc((w.bank || {}).iban || "")}">Copiar IBAN</button><button class="btn sm green" data-wd="${w.id}:paid">Marcar como pago</button><button class="btn sm red" data-wd="${w.id}:rejected">Recusar</button>` : ""}</span></div>`).join("") : `<div class="empty"><b>Sem pedidos de levantamento</b>Quando um produtor ou afiliado pedir para levantar, aparece aqui.</div>`}</div></section>`;
    } else {
      const g = await api("plat_settings");
      view().innerHTML = head + `<form id="platForm" class="grid g2 stack">
        <section class="card"><h2>${ic("wallet")} Taxas da MidasPay</h2>
          <div class="grid g2 form2">
            <label class="f"><span>Taxa por venda</span><div class="pfx"><input class="in" name="platform_fee_pct" type="number" step="0.01" min="0" max="50" value="${g.platform_fee_pct}"><span>%</span></div></label>
            <label class="f"><span>+ valor fixo por venda</span><div class="pfx"><input class="in" name="platform_fee_fixed" type="number" min="0" step="50" value="${g.platform_fee_fixed}"><span>Kz</span></div></label>
          </div>
          <small class="muted">Podes dar uma taxa diferente a cada produtor em Produtores → Gerir.</small>
          <div class="grid g2 form2" style="margin-top:14px">
            <label class="f"><span>Libertação do saldo</span><div class="pfx"><input class="in" name="release_days" type="number" min="0" max="60" value="${g.release_days}"><span>dias</span></div><small>Tempo para cobrir reembolsos.</small></label>
            <label class="f"><span>Levantamento mínimo</span><div class="pfx"><input class="in" name="withdraw_min" type="number" min="0" step="500" value="${g.withdraw_min}"><span>Kz</span></div></label>
          </div>
          <label class="f"><span>Taxa por levantamento</span><div class="pfx"><input class="in" name="withdraw_fee" type="number" min="0" step="50" value="${g.withdraw_fee}"><span>Kz</span></div></label>
        </section>
        <section class="card"><h2>${ic("people")} Novos produtores</h2>
          <label class="check"><input type="checkbox" name="signup_open" ${g.signup_open !== false ? "checked" : ""}> Aceitar novas contas em ${esc(g.site)}/pay</label>
          <label class="check"><input type="checkbox" name="signup_review" ${g.signup_review ? "checked" : ""}> Aprovar cada conta antes de poder vender</label>
          <label class="f" style="margin-top:12px"><span>WhatsApp de suporte da MidasPay</span><input class="in" name="platform_whatsapp" value="${esc(g.platform_whatsapp || "")}" inputmode="numeric" placeholder="923 000 000"><small>Aparece no painel dos produtores e na página /pay.</small></label>
        </section>
        <section class="card"><h2>Pagamento por referência (manual)</h2>
          <p class="small muted" style="margin:0 0 10px">Usado quando a ProxyPay não está ligada: o cliente paga a esta referência e envia o comprovativo; tu confirmas em “Confirmar pagamentos”.</p>
          <div class="grid g2 form2">
            <label class="f"><span>Entidade</span><input class="in" name="entity" value="${esc(g.entity)}" inputmode="numeric"></label>
            <label class="f"><span>Referência</span><input class="in" name="reference" value="${esc(g.reference)}" inputmode="numeric"></label>
          </div>
          <label class="f"><span>Validade da referência</span><div class="pfx"><input class="in" name="reference_hours" type="number" min="1" max="168" value="${esc(g.reference_hours)}"><span>horas</span></div></label>
        </section>
        <section class="card ${g.proxypay ? "" : "setup"}"><h2>${ic("shield")} Pagamentos automáticos (ProxyPay)</h2>
          ${g.proxypay ? `<p class="ok" style="margin:0 0 8px">✓ Ligada${g.proxypay_sandbox ? " (modo de testes)" : ""} · entidade ${esc(g.proxypay_entity)}</p>
            <p class="small muted" style="margin:0 0 10px">Cada pedido recebe uma referência única com o valor exato. Quando o cliente paga, a venda é confirmada sozinha e o acesso é enviado.</p>
            <div class="linkbox"><code>${esc(g.site)}/api/p?a=proxypay</code><button type="button" class="btn sm" data-copy="${esc(g.site)}/api/p?a=proxypay">Copiar</button></div>
            <p class="small muted" style="margin:8px 0 10px">Este é o URL de callback a configurar na ProxyPay.</p>
            <button type="button" class="btn sm" data-act="ppSync">Verificar pagamentos agora</button>`
          : `<p class="small" style="margin:0 0 8px">Com a ProxyPay (EMIS), cada cliente recebe uma <b>referência Multicaixa única</b> e a venda é <b>confirmada automaticamente</b>, sem comprovativos.</p>
            <ol class="small" style="margin:0 0 10px;padding-left:18px"><li>Cria conta em proxypay.co.ao e pede a chave da API.</li><li>Na Vercel → Settings → Environment Variables, adiciona <code>PROXYPAY_API_KEY</code> e <code>PROXYPAY_ENTITY</code> (para testar: <code>PROXYPAY_SANDBOX=1</code>).</li><li>Na ProxyPay, define o callback: <code>${esc(g.site)}/api/p?a=proxypay</code></li><li>Faz Redeploy. Pronto.</li></ol>`}
        </section>
        <section class="card" style="grid-column:1/-1"><h2>${ic("mail")} Remetente dos e-mails</h2>
          <p class="small" style="margin:0 0 10px">Endereço de onde saem os e-mails aos clientes (acessos, recuperação de vendas) e aos produtores. O domínio tem de estar verificado na Resend. Nos e-mails de acesso, o nome mostrado é o da marca comprada (ex.: «Código Drop»).</p>
          <label class="f"><span>Remetente</span><input class="in mono" name="email_from" value="${esc(g.email_from || "")}" placeholder="MidasPay <vendas@usemidaspay.online>"><small>Vazio = o remetente configurado na Vercel.</small></label>
          <button type="button" class="btn sm" data-act="mailTest">Enviar e-mail de teste</button>
        </section>
        <section class="card ${g.wa_on ? "" : "setup"}" style="grid-column:1/-1"><h2>${ic("wa")} Acessos pelo WhatsApp oficial</h2>
          <p class="small" style="margin:0 0 10px">Quando uma venda é paga, o cliente recebe os acessos no WhatsApp, a partir do número oficial da MidasPay, além do e-mail. Funciona pela API oficial da Meta (WhatsApp Business Platform), com um modelo de mensagem aprovado.</p>
          <label class="check"><input type="checkbox" name="wa_on" ${g.wa_on ? "checked" : ""}> Enviar os acessos pelo WhatsApp em cada venda paga</label>
          <div class="grid g2 form2" style="margin-top:12px">
            <label class="f"><span>ID do número de telefone</span><input class="in mono" name="wa_phone_id" value="${esc(g.wa_phone_id || "")}" inputmode="numeric" placeholder="ex.: 1098765432101234"><small>Meta → WhatsApp Manager → Números de telefone.</small></label>
            <label class="f"><span>Token de acesso (utilizador do sistema)</span><input class="in" name="wa_token" type="password" autocomplete="off" placeholder="${g.wa_token_set ? "Guardado · escreve para trocar" : "Cola aqui o token"}"><small>Precisa da permissão whatsapp_business_messaging.</small></label>
            <label class="f"><span>Nome do modelo</span><input class="in mono" name="wa_template" value="${esc(g.wa_template || "acesso_liberado")}"></label>
            <label class="f"><span>Idioma do modelo</span><select class="in" name="wa_lang">${["pt_PT", "pt_BR"].map((l) => `<option ${g.wa_lang === l ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          </div>
          <details class="small" style="margin:4px 0 12px"><summary><b>Texto do modelo a criar na Meta</b> (categoria Utilidade)</summary>
            <pre class="mono" style="white-space:pre-wrap;background:var(--bg2,#F6F2E8);padding:12px;border-radius:10px;margin:8px 0 0">Olá {{1}}, o teu pagamento do pedido {{2}} foi confirmado ✅

Produto: {{3}}

Abre o teu acesso aqui:
{{4}}

Guarda esta mensagem para voltares sempre que precisares.</pre></details>
          ${g.wa_last ? `<p class="small muted" style="margin:0 0 10px">Último envio: ${esc(g.wa_last)}</p>` : ""}
          <div class="row" style="gap:8px;flex-wrap:wrap"><input class="in" id="waTo" inputmode="numeric" placeholder="O teu WhatsApp (923 000 000)" style="max-width:240px"><button type="button" class="btn sm" data-act="waTest">Enviar mensagem de teste</button></div>
        </section>
        <div class="savebar"><button class="btn gold" type="submit">Guardar</button></div>
      </form>`;
      document.querySelector('[data-act="mailTest"]').addEventListener("click", async (e) => {
        const b = e.currentTarget; b.disabled = true;
        try { await api("test_email", {}); toast("E-mail de teste enviado para o teu e-mail de notificações."); }
        catch (x) { toast(x.message, true); } finally { b.disabled = false; }
      });
      document.querySelector('[data-act="waTest"]').addEventListener("click", async (e) => {
        const b = e.currentTarget; b.disabled = true;
        try { const r = await api("plat_wa_test", { to: document.getElementById("waTo").value }); toast(r.ok ? "Mensagem enviada. Vê o teu WhatsApp." : r.status, !r.ok); }
        catch (x) { toast(x.message, true); } finally { b.disabled = false; }
      });
      document.getElementById("platForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const f = e.target;
        try {
          await api("plat_settings_save", { platform_fee_pct: Number(f.platform_fee_pct.value), platform_fee_fixed: Number(f.platform_fee_fixed.value), release_days: Number(f.release_days.value),
            withdraw_min: Number(f.withdraw_min.value), withdraw_fee: Number(f.withdraw_fee.value), signup_open: f.signup_open.checked, signup_review: f.signup_review.checked,
            platform_whatsapp: f.platform_whatsapp.value, entity: f.entity.value, reference: f.reference.value, reference_hours: Number(f.reference_hours.value),
            email_from: f.email_from.value, wa_on: f.wa_on.checked, wa_phone_id: f.wa_phone_id.value, wa_template: f.wa_template.value, wa_lang: f.wa_lang.value, wa_token: f.wa_token.value });
          f.wa_token.value = "";
          toast("Plataforma atualizada");
        } catch (x) { toast(x.message, true); }
      });
    }
  }
  function producerModal(x) {
    modal(`Gerir ${esc(x.business_name || x.name)}`, `
      <dl class="kv small" style="margin:0 0 14px"><dt>Conta criada</dt><dd>${fullDate(x.created_at)}</dd><dt>Última entrada</dt><dd>${fullDate(x.last_login)}</dd><dt>IBAN</dt><dd class="mono">${esc((x.bank || {}).iban || "—")}</dd></dl>
      <label class="f"><span>Estado</span><select class="in" name="status"><option value="active" ${x.status === "active" ? "selected" : ""}>Ativo: pode vender</option><option value="pending" ${x.status === "pending" ? "selected" : ""}>Por aprovar: checkouts desligados</option><option value="blocked" ${x.status === "blocked" ? "selected" : ""}>Suspenso: sem acesso e checkouts desligados</option></select></label>
      <label class="f"><span>Taxa por venda</span><div class="pfx"><input class="in" name="fee_pct" type="number" step="0.01" min="0" max="50" value="${x.fee_pct === null ? "" : x.fee_pct}" placeholder="Padrão (${cache.platProducers.default_fee}%)"><span>%</span></div><small>Vazio = taxa padrão da plataforma.</small></label>
      ${x.id !== 1 ? `<details class="small" style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px"><summary style="color:var(--red,#B4342A);font-weight:700;cursor:pointer">Eliminar conta</summary>
        <p class="muted" style="margin:8px 0">Apaga a conta, os produtos, checkouts, cursos e pedidos dela. Não dá para desfazer. Contas com vendas pagas não podem ser eliminadas: suspende-as.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap"><input class="in" id="pdConfirm" placeholder="Escreve ${esc(x.email)}" autocomplete="off" style="flex:1;min-width:200px"><button type="button" class="btn sm red" data-act="prodDel" data-id="${x.id}">Eliminar para sempre</button></div></details>` : ""}
    `, async (f) => { await api("plat_producer_save", { id: x.id, status: f.status.value, fee_pct: f.fee_pct.value === "" ? null : Number(f.fee_pct.value) }); toast("Produtor atualizado"); route(); });
  }

  // Ações das páginas novas
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-cmod],[data-cles],[data-cles-add],[data-cmove],[data-coupon],[data-open-order],[data-prod-approve],[data-prod-edit],[data-wd],[data-metric],[data-sso],[data-act]");
    if (!t) return;
    const d = t.dataset;
    try {
      if (d.act === "pdfUp") {
        const inp = Object.assign(document.createElement("input"), { type: "file", accept: "application/pdf" });
        inp.onchange = async () => {
          const f = inp.files[0]; if (!f) return;
          if (f.size > 4 * 1048576) return toast("O PDF tem mais de 4 MB. Comprime-o ou usa um link.", true);
          t.disabled = true; t.textContent = "A carregar…";
          try {
            const r = await fetch("/api/admin?a=upload", { method: "POST", headers: { "Content-Type": "application/pdf" }, body: f, credentials: "same-origin" });
            const j = await r.json(); if (!r.ok) throw new Error(j.error || "Falhou o envio");
            const field = (t.closest("form") || document).querySelector('[name="delivery_url"]'); field.value = j.url; toast("PDF carregado. Guarda o produto.");
          } catch (x) { toast(x.message, true); } finally { t.disabled = false; t.textContent = "Carregar PDF"; }
        };
        inp.click(); return;
      }
      if (d.act === "prodDel") {
        await api("plat_producer_delete", { id: Number(d.id), confirm: (document.getElementById("pdConfirm") || {}).value || "" });
        document.querySelector(".modal-bg, .modal")?.remove(); toast("Conta eliminada"); route();
      }
      else if (d.act === "meMenu") meMenu(t);
      else if (d.act === "avatarPick") pickAvatar();
      else if (d.act === "avatarDel") { ME.producer = await api("avatar_save", { avatar_url: "" }); paintNav(); toast("Foto removida"); route(); }
      else if (d.metric) { dashMetric = d.metric; const s0 = cache.dash; if (s0) pageDash(); }
      else if (d.sso !== undefined) { t.disabled = true; const r = await api("codedrop_sso", {}); window.open(r.url, "_blank", "noopener"); t.disabled = false; }
      else if (d.act === "modAdd") moduleModal();
      else if (d.cmod) moduleModal(findMod(d.cmod));
      else if (d.clesAdd) lessonModal({}, Number(d.clesAdd));
      else if (d.cles) lessonModal(findLes(d.cles), Number(d.mod));
      else if (d.act === "modDel") { if (await ask("Apagar este módulo e todas as aulas dele?")) { document.querySelector(".modal-bg").remove(); await courseCall("module_del", { id: Number(d.id) }); toast("Módulo apagado"); } }
      else if (d.act === "lesDel") { if (await ask("Apagar esta aula?")) { document.querySelector(".modal-bg").remove(); await courseCall("lesson_del", { id: Number(d.id) }); toast("Aula apagada"); } }
      else if (d.cmove) { const [kind, id, dir] = d.cmove.split(":"); t.disabled = true; await courseCall("move", { kind, id: Number(id), dir }); }
      else if (d.act === "courseEdit") courseModal();
      else if (d.act === "students") studentsSheet(Number(d.pid));
      else if (d.act === "newCoupon") couponModal();
      else if (d.coupon) couponModal(cache.coupons.find((c) => c.id === Number(d.coupon)));
      else if (d.act === "delCoupon") { if (await ask("Apagar este cupão?")) { document.querySelector(".modal-bg").remove(); await api("coupon_delete", { id: Number(d.id) }); toast("Cupão apagado"); route(); } }
      else if (d.act === "withdraw") withdrawModal();
      else if (d.openOrder) openOrder(d.openOrder);
      else if (d.prodApprove) { await api("plat_producer_save", { id: Number(d.prodApprove), status: "active", fee_pct: (cache.platProducers.producers.find((x) => x.id === Number(d.prodApprove)) || {}).fee_pct }); toast("Produtor aprovado"); route(); }
      else if (d.prodEdit) producerModal(cache.platProducers.producers.find((x) => x.id === Number(d.prodEdit)));
      else if (d.wd) {
        const [id, st] = d.wd.split(":");
        const note = st === "paid" ? await askText("Confirmas que já transferiste este levantamento? Podes escrever uma nota (ex.: n.º da transferência).", "Nota (opcional)") : await askText("Recusar este levantamento? Escreve o motivo: o valor volta ao saldo do produtor.", "Motivo da recusa");
        if (note === null) return;
        await api("plat_withdrawal_status", { id: Number(id), status: st, note });
        toast(st === "paid" ? "Levantamento marcado como pago" : "Levantamento recusado"); route();
      }
      else if (d.act === "ppSync") { t.disabled = true; const r = await api("plat_sync", {}); toast(r.confirmed ? `${r.confirmed} pagamentos confirmados` : "Sem pagamentos novos"); t.disabled = false; }
    } catch (x) { toast(x.message, true); if (t.disabled !== undefined) t.disabled = false; }
  });

  const quizPages = window.MidasQuizBuilder({ api, esc, kz, ic, toast, ask, view, top, modal, uploadImage, imgPick });

  async function refreshMe() { try { ME = await api("me"); paintNav(); } catch (_) {} }
  async function boot() {
    ME = await api("me");
    NAV = NAV_ALL.filter((n) => n[0] !== "plataforma" || ME.producer.owner);
    shell(); route(); refreshBadge();
  }

  // ---------- Modal genérico ----------
  function modal(title, body, onSave, extraBtn = "") {
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<form class="modal" novalidate><div class="modal-h"><h3>${title}</h3><button type="button" data-act="x" aria-label="Fechar">×</button></div>
      <div class="modal-b">${body}</div><div class="modal-f">${extraBtn}<span class="sp"></span><button type="button" class="btn" data-act="x">Cancelar</button><button class="btn gold" type="submit">Guardar</button></div></form>`;
    document.body.appendChild(bg);
    const f = bg.querySelector("form");
    const close = () => bg.remove();
    bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest('[data-act="x"]')) close(); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = f.querySelector('button[type="submit"]'); b.disabled = true;
      try { await onSave(f); close(); } catch (x) { toast(x.message, true); b.disabled = false; }
    });
    const first = f.querySelector(".modal-b input:not([type=checkbox]):not([type=file])"); if (first && innerWidth > 700) first.focus();
    return bg;
  }

  // ---------- Envio de imagens (zona tocar/arrastar e galeria) ----------
  async function dropUpload(drop, file) {
    const inp = drop.nextElementSibling.querySelector("input");
    drop.classList.add("busy");
    try {
      const url = await uploadImage(file);
      inp.value = url; dropShow(drop, url);
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      drop.dispatchEvent(new CustomEvent("imgchange", { bubbles: true }));
      toast("Imagem enviada");
    } catch (x) { toast(x.message, true); }
    drop.classList.remove("busy");
  }
  function dropShow(drop, url) {
    drop.classList.toggle("has", !!url);
    drop.querySelector(".drop-pv").style.backgroundImage = url ? `url('${String(url).replace(/'/g, "%27")}')` : "";
  }
  async function galAdd(gal, files) {
    const add = gal.querySelector(".gal-add");
    for (const file of [...files]) {
      if (gal.querySelectorAll('[name="gallery"]').length >= 6) { toast("A galeria tem no máximo 6 imagens.", true); break; }
      const t = document.createElement("div"); t.className = "gal-t busy"; gal.insertBefore(t, add);
      try {
        const url = await uploadImage(file);
        t.className = "gal-t"; t.style.backgroundImage = `url('${url}')`;
        t.innerHTML = `<input type="hidden" name="gallery" value="${esc(url)}"><button type="button" class="gal-x" data-gal-rm aria-label="Remover imagem">${ic("x")}</button>`;
      } catch (x) { t.remove(); toast(x.message, true); }
    }
    add.hidden = gal.querySelectorAll('[name="gallery"]').length >= 6;
    gal.dispatchEvent(new CustomEvent("imgchange", { bubbles: true }));
  }
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.classList && t.classList.contains("drop-file") && t.files[0]) { dropUpload(t.closest("[data-drop]"), t.files[0]); t.value = ""; }
    else if (t.hasAttribute && t.hasAttribute("data-gal-add") && t.files.length) { galAdd(t.closest("[data-gal]"), t.files); t.value = ""; }
  });
  document.addEventListener("input", (e) => {
    const det = e.target.closest && e.target.closest(".drop-link");
    if (det && det.previousElementSibling && det.previousElementSibling.hasAttribute("data-drop")) dropShow(det.previousElementSibling, e.target.value.trim());
    if (e.target.matches && e.target.matches("[data-psearch]")) { pSearch = e.target.value; paintProducts(); }
  });
  document.addEventListener("click", (e) => {
    const pick = e.target.closest("[data-drop-pick]");
    if (pick) { pick.closest("[data-drop]").querySelector(".drop-file").click(); return; }
    const rm = e.target.closest("[data-drop-rm]");
    if (rm) {
      const drop = rm.closest("[data-drop]"), inp = drop.nextElementSibling.querySelector("input");
      inp.value = ""; dropShow(drop, ""); inp.dispatchEvent(new Event("input", { bubbles: true })); return;
    }
    const gx = e.target.closest("[data-gal-rm]");
    if (gx) { const gal = gx.closest("[data-gal]"); gx.closest(".gal-t").remove(); gal.querySelector(".gal-add").hidden = false; gal.dispatchEvent(new CustomEvent("imgchange", { bubbles: true })); return; }
    const ra = e.target.closest("[data-rep-add]");
    if (ra) {
      const k = ra.dataset.repAdd, box = document.querySelector(`[data-rep="${k}"]`), max = k === "tst" ? 6 : 8;
      if (box.children.length >= max) return toast(`Máximo de ${max}.`, true);
      box.insertAdjacentHTML("beforeend", k === "tst" ? tstRow() : faqRow());
      const first = box.lastElementChild.querySelector("input:not([type=file]),textarea"); if (first) first.focus();
      box.dispatchEvent(new Event("input", { bubbles: true })); return;
    }
    const rr = e.target.closest("[data-rep-rm]");
    if (rr) { const f = rr.closest("form"); rr.closest(".rep-row").remove(); if (f) f.dispatchEvent(new Event("input")); return; }
    const pf = e.target.closest("[data-pfilter]");
    if (pf) { pFilter = pf.dataset.pfilter; document.querySelectorAll("[data-pfilter]").forEach((b) => b.classList.toggle("on", b === pf)); paintProducts(); return; }
    document.querySelectorAll("details.pc-more[open]").forEach((d) => { if (!d.contains(e.target)) d.open = false; });
  });
  // Ordenar produtos: setas (telemóvel) e arrastar (computador)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mv]"); if (!b) return;
    const list = cache.products || [], id = Number(b.closest("[data-pid]").dataset.pid), i = list.findIndex((p) => p.id === id), j = i + Number(b.dataset.mv);
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]]; paintProducts();
    const again = document.querySelector(`[data-pid="${id}"] [data-mv="${b.dataset.mv}"]`); if (again && !again.disabled) again.focus();
  });
  let dragId = null;
  document.addEventListener("dragstart", (e) => { const c = e.target.closest && e.target.closest(".ps"); if (c) { dragId = Number(c.dataset.pid); c.classList.add("dragging"); } });
  document.addEventListener("dragend", (e) => {
    const c = e.target.closest && e.target.closest(".ps"); if (!c) return;
    c.classList.remove("dragging"); dragId = null;
    const order = [...document.querySelectorAll("#pgrid .ps")].map((x) => Number(x.dataset.pid));
    cache.products = order.map((id) => cache.products.find((p) => p.id === id));
    paintProducts();
  });
  document.addEventListener("dragover", (e) => {
    const c = e.target.closest && e.target.closest(".ps"); if (!c || dragId === null) return;
    e.preventDefault();
    const src = document.querySelector(`#pgrid [data-pid="${dragId}"]`); if (!src || src === c) return;
    const r = c.getBoundingClientRect(), after = (e.clientY - r.top) / r.height > 0.5;
    c.parentNode.insertBefore(src, after ? c.nextSibling : c);
  });
  ["dragenter", "dragover"].forEach((ev) => document.addEventListener(ev, (e) => {
    const z = e.target.closest && e.target.closest("[data-drop],[data-gal]"); if (!z) return;
    e.preventDefault(); z.classList.add("over");
  }));
  ["dragleave", "drop"].forEach((ev) => document.addEventListener(ev, (e) => {
    const z = e.target.closest && e.target.closest("[data-drop],[data-gal]"); if (!z) return;
    e.preventDefault(); z.classList.remove("over");
    if (ev === "drop" && e.dataTransfer && e.dataTransfer.files.length) {
      if (z.hasAttribute("data-gal")) galAdd(z, e.dataTransfer.files); else dropUpload(z, e.dataTransfer.files[0]);
    }
  }));

  // ---------- Ações globais ----------
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-cdays],[data-clevel],[data-dl],[data-aff-approve],[data-aff-pay],[data-aff-edit],[data-aff-del],[data-bump-toggle],[data-act],[data-period],[data-filter],[data-ofilter],[data-copy],[data-edit-product],[data-edit-checkout],[data-edit-hook],[data-del-hook],[data-test-hook],[data-rec-wa],[data-rec-mail]");
    if (!t) return;
    const d = t.dataset;
    try {
      if (d.act === "logout") { await api("logout", {}); showLogin(); }
      else if (d.act === "more") {
        const bg = document.createElement("div"); bg.className = "sheet-bg";
        bg.innerHTML = `<div class="sheet"><div class="grab"></div>${NAV.filter((n) => !TABS.includes(n[0])).map(([k, l, i]) => `<a href="#/${k}">${ic(i)}${l}</a>`).join("")}<button class="item" data-act="logout">${ic("out")}Sair</button></div>`;
        bg.addEventListener("click", (ev) => { if (ev.target === bg || ev.target.closest("a")) bg.remove(); });
        document.body.appendChild(bg);
      }
      else if (d.period) { period = Number(d.period); pageDash(); }
      else if (d.filter !== undefined && (t.classList.contains("stat") || t.classList.contains("todo"))) { e.preventDefault(); orderFilter = d.filter; location.hash = "#/vendas"; }
      else if (d.ofilter !== undefined) { orderFilter = d.ofilter; pageOrders(); }
      else if (d.copy) copy(d.copy);
      else if (d.act === "newProduct") location.hash = "#/produtos/novo";
      else if (d.act === "addBumpRow") {
        const box = document.querySelector('[data-rep="bump"]');
        if (box.children.length >= 3) return toast("Máximo de 3 order bumps por checkout.", true);
        const tpl = document.createElement("div"); tpl.innerHTML = window.__bumpRow();
        box.appendChild(tpl.firstElementChild); box.dispatchEvent(new Event("input", { bubbles: true }));
      }
      else if (d.act === "sortOn") { pSorting = true; pFilter = "all"; pSearch = ""; document.querySelectorAll("[data-pfilter]").forEach((b) => b.classList.toggle("on", b.dataset.pfilter === "all")); const ps = document.querySelector("[data-psearch]"); if (ps) ps.value = ""; paintProducts(); }
      else if (d.act === "sortCancel") { pSorting = false; cache.products = null; route(); }
      else if (d.act === "sortSave") { await api("product_order", { ids: (cache.products || []).map((p) => p.id) }); pSorting = false; toast("Ordem guardada"); paintProducts(); }
      else if (d.act === "moveFiles") {
        t.disabled = true;
        let left = 1, total = 0;
        while (left) { t.textContent = `A passar… ${total} feitas`; const r = await api("plat_files", {}); total += r.moved; left = r.moved ? r.left : 0; }
        toast(`${total} imagens passadas para o Blob`); paintFiles();
      }
      else if (d.act === "dupProduct") { const r = await api("product_duplicate", { id: Number(d.id) }); cache.products = null; toast("Produto duplicado. Está inativo até o reveres."); location.hash = "#/produtos/" + r.id; }
      else if (d.act === "reload") { cache = {}; route(); }
      else if (d.editProduct) location.hash = "#/produtos/" + d.editProduct;
      else if (d.act === "delProduct") { if (await ask("Apagar este produto? Se já tiver vendas, fica apenas inativo.")) { const mb = document.querySelector(".modal-bg"); if (mb) mb.remove(); const r = await api("product_delete", { id: Number(d.id) }); cache.products = null; toast(r.archived ? "Produto desativado (tem vendas)" : "Produto apagado"); location.hash = "#/produtos"; route(); } }
      else if (d.act === "newCheckout") { if (!(cache.products || []).length) return toast("Cria um produto primeiro.", true); checkoutModal(); }
      else if (d.editCheckout) checkoutModal((cache.checkouts || []).find((c) => c.id === Number(d.editCheckout)));
      else if (d.act === "delCheckout") { if (await ask("Apagar este checkout? O link deixa de funcionar.")) { document.querySelector(".modal-bg").remove(); await api("checkout_delete", { id: Number(d.id) }); toast("Checkout apagado"); route(); } }
      else if (d.act === "newHook") hookModal();
      else if (d.editHook) hookModal(cache.hooks.hooks.find((h) => h.id === Number(d.editHook)));
      else if (d.delHook) { if (await ask("Apagar este webhook?")) { await api("webhook_delete", { id: Number(d.delHook) }); toast("Webhook apagado"); route(); } }
      else if (d.testHook) { t.disabled = true; const r = await api("webhook_test", { id: Number(d.testHook) }); toast("Resposta: " + r.status); route(); }
      else if (d.act === "metaTest") { t.disabled = true; const out = document.getElementById("metaTestOut"); out.textContent = "A testar…"; const r = await api("meta_test", {}); out.innerHTML = `${esc(r.capi)}<br>${esc(r.ads)}`; t.disabled = false; }
      else if (d.dl) { await downloadPlaque(d.dl); }
      else if (d.act === "install") { await installApp(); }
      else if (d.act === "pwChange") {
        try { await api("password_change", { current: document.getElementById("pwCur").value, password: document.getElementById("pwNew").value }); toast("Palavra-passe alterada"); pageSettings(); }
        catch (x) { toast(x.message, true); }
      }
      else if (d.act === "logoutAll") { if (await ask("Terminar a sessão em todos os dispositivos? Continuas com a sessão aberta neste.")) { await api("logout_all", {}); toast("Sessões terminadas nos outros dispositivos"); } }
      else if (d.affApprove) { const a = cache.affiliates.affiliates.find((x) => x.id === Number(d.affApprove)); await api("affiliate_save", { ...a, status: "active" }); toast("Afiliado aprovado. Envia-lhe o painel pelo WhatsApp."); pageAffiliates(); }
      else if (d.affPay) { if (await ask("Confirmas que já pagaste estas comissões ao afiliado?")) { const r = await api("affiliate_payout", { id: Number(d.affPay) }); toast(`${kz(r.total)} marcados como pagos`); pageAffiliates(); } }
      else if (d.affEdit) affiliateModal(cache.affiliates.affiliates.find((x) => x.id === Number(d.affEdit)));
      else if (d.affDel) { if (await ask("Apagar este afiliado? As vendas dele ficam sem afiliado.")) { document.querySelector(".modal-bg").remove(); await api("affiliate_delete", { id: Number(d.affDel) }); toast("Afiliado apagado"); pageAffiliates(); } }
      else if (d.bumpToggle) {
        const [cid, idx, to] = d.bumpToggle.split(":").map(Number);
        t.disabled = true;
        await api("bump_toggle", { checkout_id: cid, index: idx, active: !!to });
        toast(to ? "Order bump ligado" : "Order bump desligado");
        pageCheckouts();
      }
      else if (d.recWa) { api("recovery_touch", { id: d.recWa }).catch(() => {}); }
      else if (d.recMail) { t.disabled = true; await api("recovery_email", { id: d.recMail }); toast("E-mail de recuperação enviado"); pageRecovery(); }
      else if (d.act === "testEmail") { t.disabled = true; await api("test_email", {}); toast("E-mail de teste enviado. Vê a tua caixa de entrada."); t.disabled = false; }
    } catch (x) { toast(x.message, true); if (t.disabled !== undefined) t.disabled = false; }
  });
  document.addEventListener("submit", async (e) => {
    const f = e.target.closest("[data-pixels]");
    if (!f) return;
    e.preventDefault();
    try {
      await api("pixels_save", { id: Number(f.dataset.pixels), pixels: { facebook: f.facebook.value, tiktok: f.tiktok.value, google: f.google.value, google_conversion: f.google_conversion.value, custom_head: f.custom_head.value } });
      toast("Pixels guardados");
    } catch (x) { toast(x.message, true); }
  });
  window.addEventListener("hashchange", () => { if (document.getElementById("view")) route(); });

  // ---------- App instalável (PWA) ----------
  let deferredInstall = null;
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
  function updateInstallButtons() {
    document.querySelectorAll('[data-act="install"]').forEach((b) => { b.hidden = isStandalone() || !(deferredInstall || isIOS()); });
  }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; updateInstallButtons(); });
  window.addEventListener("appinstalled", () => { deferredInstall = null; updateInstallButtons(); toast("MidasPay instalada ✓"); });
  async function installApp() {
    if (isStandalone()) return toast("A MidasPay já está instalada neste dispositivo.");
    if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; updateInstallButtons(); return; }
    if (isIOS()) return toast("No Safari: botão Partilhar → Adicionar ao ecrã principal");
    toast("Abre o menu do navegador e escolhe “Instalar app” ou “Adicionar ao ecrã principal”.");
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/midas-sw.js", { scope: "/midas" }).catch(() => {});

  // ---------- Arranque ----------
  (async () => {
    try { await boot(); setInterval(refreshBadge, 60000); }
    catch (_) { showLogin(); }
  })();
})();
