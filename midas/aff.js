(() => {
  "use strict";
  const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const api = async (q, opt) => {
    const r = await fetch("/api/p?" + q, opt);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Sem ligação. Tenta novamente.");
    return j;
  };

  // ---------- Inscrição (/afiliados) ----------
  const form = document.getElementById("f");
  if (form) {
    api("a=brand").then((b) => {
      document.getElementById("pct").textContent = b.affiliate_pct + "%";
      document.getElementById("biz").textContent = b.business_name + " · Programa de afiliados";
    }).catch(() => {});
    form.phone.addEventListener("input", (e) => {
      const d = e.target.value.replace(/\D/g, "").slice(0, 9);
      e.target.value = d.replace(/^(\d{3})(\d{0,3})(\d{0,3}).*/, (m, a, b, c) => [a, b, c].filter(Boolean).join(" "));
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = document.getElementById("err");
      err.textContent = "";
      if (!form.agree.checked) { err.textContent = "Confirma o compromisso para continuar."; return; }
      const btn = form.querySelector("button"); btn.disabled = true; btn.textContent = "A enviar…";
      try {
        await api("a=affiliate_apply", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: form.name.value, phone: form.phone.value, email: form.email.value, channel: form.channel.value }) });
        form.hidden = true;
        document.getElementById("done").hidden = false;
      } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = "Enviar o meu pedido"; }
    });
    return;
  }

  // ---------- Painel do afiliado (/afiliado?k=...) ----------
  const box = document.getElementById("portal");
  if (!box) return;
  const k = new URLSearchParams(location.search).get("k") || "";
  const toast = (m) => { const t = document.getElementById("toast"); t.textContent = m; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 1800); };
  api("a=affiliate&k=" + encodeURIComponent(k)).then((d) => {
    if (d.status !== "active") {
      box.innerHTML = `<div class="card center"><h2>Olá, ${esc(d.name)}</h2><p class="muted">${d.status === "pending" ? "O teu pedido ainda está em análise. Assim que for aprovado, este painel fica ativo." : "Este painel de afiliado está desativado."}</p></div>`;
      return;
    }
    const main = `${d.site}/?ref=${encodeURIComponent(d.code)}`;
    box.innerHTML = `
      <header class="hero"><p class="kicker">${esc(d.business_name)} · Afiliado</p><h1>Olá, ${esc(d.name.split(" ")[0])}</h1>
        <p class="lead">Ganhas <b>${d.commission_pct}%</b> de cada venda feita com o teu link.</p></header>
      <div class="stats">
        <div class="stat gold"><span>A receber</span><b>${kz(d.due)}</b></div>
        <div class="stat"><span>Já recebido</span><b>${kz(d.paid_out)}</b></div>
        <div class="stat"><span>Vendas pagas</span><b>${d.sales}</b></div>
        <div class="stat"><span>A aguardar pagamento</span><b>${kz(d.waiting)}</b></div>
      </div>
      <section class="card"><h2>Os teus links</h2>
        <div class="link"><div style="flex:1;min-width:0"><small>Página de vendas (recomendado)</small><code>${esc(main)}</code></div><button class="btn sm dark" data-copy="${esc(main)}">Copiar</button></div>
        ${d.links.map((l) => { const u = `${d.site}/c/${l.slug}?ref=${encodeURIComponent(d.code)}`; return `<div class="link"><div style="flex:1;min-width:0"><small>${esc(l.name)} · ${kz(l.price)}</small><code>${esc(u)}</code></div><button class="btn sm" data-copy="${esc(u)}">Copiar</button></div>`; }).join("")}
        <p class="muted" style="font-size:13.5px;margin:10px 0 0">A venda fica tua durante 30 dias depois de a pessoa abrir o teu link.</p>
      </section>
      <section class="card"><h2>Últimas vendas</h2>
        ${d.recent.length ? d.recent.map((r) => `<div class="row"><span>${new Date(r.created_at).toLocaleDateString("pt-PT")} · ${esc(r.product || "")}<br><b>${kz(r.commission)}</b> <span class="muted">de ${kz(r.total)}</span></span>
          <span class="pill ${r.status === "pago" ? "p-pago" : r.status === "a receber" ? "p-receber" : r.status === "sem venda" ? "p-sem" : "p-aguardar"}">${esc(r.status)}</span></div>`).join("") : `<p class="muted">Ainda sem vendas. Partilha o teu link para começar.</p>`}
      </section>`;
    box.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-copy]"); if (!b) return;
      try { await navigator.clipboard.writeText(b.dataset.copy); } catch (_) {}
      toast("Link copiado");
    });
  }).catch((x) => { box.innerHTML = `<div class="card center"><h2>Link inválido</h2><p class="muted">${esc(x.message)}</p></div>`; });
})();
