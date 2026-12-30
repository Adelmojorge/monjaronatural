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
    $("tkP").textContent = kz(p); $("tkF").textContent = "− " + kz(p - per); $("tkN").textContent = kz(per); $("tkPct").textContent = pct() + (fee.fee_fixed ? " + " + kz(fee.fee_fixed) : "");
    $("gross").textContent = kz(p * q); $("net").textContent = kz(per * q);
  }
  $("pr").addEventListener("input", calc); $("qt").addEventListener("input", calc);
  $("yr").textContent = new Date().getFullYear();
  calc();
  fetch("/api/admin?a=platform_public").then((r) => r.json()).then((j) => {
    fee = j;
    $("fee").textContent = pct(); $("feeHero").textContent = pct();
    $("feeTxt").textContent = (j.fee_fixed ? `+ ${kz(j.fee_fixed)} ` : "") + "por venda aprovada. Só pagas quando vendes.";
    const rel = j.release_days ? `Saldo disponível ${j.release_days} ${j.release_days === 1 ? "dia" : "dias"} após cada venda` : "Saldo disponível logo após cada venda";
    $("relTxt").textContent = rel;
    $("faqRel").textContent = (j.release_days ? `Cada venda fica disponível no teu saldo ${j.release_days} dias depois de paga (para cobrir a garantia).` : "Cada venda fica disponível no teu saldo logo que é paga.") + " Depois pedes o levantamento no Financeiro e transferimos para o teu IBAN em até 2 dias úteis.";
    if (j.whatsapp) { const w = $("wa"); w.hidden = false; w.href = "https://wa.me/244" + j.whatsapp.replace(/^244/, ""); }
    if (!j.signup_open) $("finTxt").textContent = j.whatsapp ? "As inscrições abrem em breve. Pede para seres avisado no WhatsApp." : "As inscrições abrem em breve.";
    // Inscrições fechadas: em vez de um botão morto, o visitante pede para ser avisado no WhatsApp
    if (!j.signup_open) document.querySelectorAll('a[href="/midas?criar=1"]').forEach((a) => {
      if (j.whatsapp) {
        a.textContent = a.classList.contains("sm") ? "Avisa-me" : "Avisa-me quando abrir";
        a.href = "https://wa.me/244" + j.whatsapp.replace(/^244/, "") + "?text=" + encodeURIComponent("Olá! Quero vender na MidasPay. Avisem-me quando abrirem as inscrições.");
        a.target = "_blank"; a.rel = "noopener";
      } else { a.textContent = "Inscrições em breve"; a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); }
    });
    calc();
  }).catch(() => {});

  // Visita guiada ao painel
  const TOUR = {
    vendas: ["Vês quem comprou, o quê e em que estado está cada pagamento. Procuras por nome, telefone ou n.º do pedido.", "Lista de vendas na MidasPay"],
    recuperacao: ["Quem gerou a referência e não pagou fica nesta lista. Abres a conversa no WhatsApp com a mensagem já escrita, ou envias um e-mail.", "Pedidos por recuperar, com botões de WhatsApp e e-mail"],
    campanhas: ["Vês que campanha trouxe cada venda e em que passo as pessoas desistem. Com a conta de anúncios ligada, vês também o gasto e o lucro.", "Campanhas com faturação por dia, funil e vendas por campanha"],
    financeiro: ["Vês o que já podes levantar, o que está a caminho e a taxa de cada venda. Pedes o levantamento para o teu IBAN.", "Financeiro com o saldo disponível e os levantamentos"],
  };
  const tabs = [...document.querySelectorAll("[data-tour]")];
  function show(b, focus) {
    const k = b.dataset.tour;
    tabs.forEach((t) => { const on = t === b; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
    $("tourPanel").setAttribute("aria-labelledby", b.id);
    $("tourTxt").textContent = TOUR[k][0]; $("tourD").alt = TOUR[k][1];
    $("tourM").srcset = `/midas/home/m-${k}.webp`; $("tourD").src = `/midas/home/d-${k}.webp`;
    if (focus) b.focus();
  }
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => show(b));
    b.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) { e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
})();
