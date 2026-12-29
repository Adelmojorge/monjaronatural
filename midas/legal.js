// Termos e privacidade: mostra a taxa, o prazo e o contacto que estão definidos na plataforma
fetch("/api/admin?a=platform_public").then((r) => r.json()).then((j) => {
  const kz = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz", $ = (i) => document.getElementById(i);
  if ($("fee") && j.fee_pct !== undefined) $("fee").textContent = `(${String(j.fee_pct).replace(".", ",")}%${j.fee_fixed ? " + " + kz(j.fee_fixed) : ""}) `;
  if ($("rel") && j.release_days) $("rel").textContent = `ao fim de ${j.release_days} ${j.release_days === 1 ? "dia" : "dias"} `;
  if (j.whatsapp) { const w = $("wa"); w.hidden = false; w.href = "https://wa.me/244" + String(j.whatsapp).replace(/^244/, ""); $("noWa").hidden = true; }
}).catch(() => {});
