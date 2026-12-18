(() => {
  "use strict";
  const kz = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const $ = (id) => document.getElementById(id);
  let fee = { fee_pct: 8, fee_fixed: 0, release_days: 7 };
  const pct = () => String(fee.fee_pct).replace(".", ",") + "%";
  function calc() {
    const p = Number($("pr").value), q = Number($("qt").value);
    $("prv").textContent = kz(p); $("qtv").textContent = q;
    const per = p - Math.round((p * fee.fee_pct) / 100) - fee.fee_fixed;
    $("gross").textContent = kz(p * q); $("net").textContent = kz(per * q);
  }
  $("pr").addEventListener("input", calc); $("qt").addEventListener("input", calc);
  $("yr").textContent = new Date().getFullYear();
  calc();
  fetch("/api/admin?a=platform_public").then((r) => r.json()).then((j) => {
    fee = j;
    $("fee").textContent = pct();
    $("feeTxt").textContent = (j.fee_fixed ? `+ ${kz(j.fee_fixed)} ` : "") + "por venda aprovada. Só pagas quando vendes.";
    const rel = j.release_days ? `Saldo disponível ${j.release_days} ${j.release_days === 1 ? "dia" : "dias"} após cada venda` : "Saldo disponível logo após cada venda";
    $("relTxt").textContent = rel;
    $("faqRel").textContent = (j.release_days ? `Cada venda fica disponível no teu saldo ${j.release_days} dias depois de paga (para cobrir a garantia).` : "Cada venda fica disponível no teu saldo logo que é paga.") + " Depois pedes o levantamento no Financeiro e transferimos para o teu IBAN em até 2 dias úteis.";
    if (j.whatsapp) { const w = $("wa"); w.hidden = false; w.href = "https://wa.me/244" + j.whatsapp.replace(/^244/, ""); }
    if (!j.signup_open) document.querySelectorAll('a[href="/midas?criar=1"]').forEach((a) => { a.textContent = "Inscrições em breve"; a.href = "#"; a.setAttribute("aria-disabled", "true"); });
    calc();
  }).catch(() => {});
})();
