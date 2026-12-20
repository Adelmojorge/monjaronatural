(() => {
  "use strict";
  const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TYPES = { curso: "Curso online", ebook: "E-book", mentoria: "Mentoria", comunidade: "Comunidade", evento: "Evento", servico: "Serviço", assinatura: "Assinatura", outro: "Produto digital" };
  const list = document.getElementById("list");
  let all = [], sort = "top";
  const toast = (m) => { const t = document.getElementById("toast"); t.textContent = m; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2200); };

  function paint() {
    const q = document.getElementById("q").value.trim().toLowerCase();
    let rows = all.filter((p) => !q || (p.name + " " + p.producer_name + " " + (p.description || "")).toLowerCase().includes(q));
    if (sort === "com") rows = rows.slice().sort((a, b) => b.commission - a.commission);
    if (sort === "new") rows = rows.slice().sort((a, b) => b.id - a.id);
    list.innerHTML = rows.length ? rows.map((p) => `<article class="pc">
      <div class="img" style="${p.image_url ? `background-image:url('${esc(p.image_url)}')` : ""}">${p.image_url ? "" : esc(p.name.slice(0, 1))}${p.hot ? `<span class="hot">🔥 Em alta</span>` : ""}</div>
      <div class="b"><span class="t">${esc(TYPES[p.type] || TYPES.outro)}</span><h3>${esc(p.name)}</h3><span class="by">por ${esc(p.producer_name)}</span>
        <div class="money"><span><small>Preço</small><b>${kz(p.price)}</b></span><span class="com" style="text-align:right"><small>Ganhas ${p.commission_pct}%</small><b>${kz(p.commission)}</b></span></div>
        <div class="btns"><a class="btn sm" href="${esc(p.sales_url || "/p/" + encodeURIComponent(p.slug))}" target="_blank" rel="noopener">Ver página</a><button class="btn sm dark" data-join="${p.id}">Quero afiliar-me</button></div></div>
    </article>`).join("") : all.length ? `<div class="empty" style="grid-column:1/-1"><b>Nada encontrado</b>Experimenta outra palavra.</div>`
      : `<div class="empty" style="grid-column:1/-1"><b>O mercado está a abrir</b>Ainda não há produtos abertos a afiliados. És produtor? <a href="/midas?criar=1">Põe o teu aqui</a>.</div>`;
  }

  function join(p) {
    const bg = document.createElement("div");
    bg.className = "sheet-bg";
    bg.innerHTML = `<form class="sheet" novalidate>
      <h2>Afiliar-me a “${esc(p.name)}”</h2>
      <p class="muted" style="margin:0 0 6px;font-size:14.5px">Ganhas <b>${kz(p.commission)}</b> (${p.commission_pct}%) por cada venda. ${esc(p.producer_name)} analisa o pedido e recebes o teu link no WhatsApp.</p>
      <label class="field"><span>Nome completo</span><input name="name" autocomplete="name" required maxlength="120"></label>
      <label class="field"><span>WhatsApp</span><input name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="923 000 000" required maxlength="11"></label>
      <label class="field"><span>E-mail (opcional)</span><input name="email" type="email" inputmode="email" autocomplete="email" maxlength="160"></label>
      <label class="field"><span>Onde vais divulgar?</span><textarea name="channel" rows="2" maxlength="300" placeholder="Ex.: Instagram com 5 mil seguidores, grupos de WhatsApp…"></textarea></label>
      <label class="agree"><input type="checkbox" name="agree"> Não vou fazer spam nem prometer resultados que o produto não garante.</label>
      <button class="btn gold lg" type="submit" style="width:100%">Enviar pedido</button>
      <button class="btn" type="button" data-x style="width:100%;margin-top:8px">Cancelar</button>
      <p class="err" role="alert"></p></form>`;
    document.body.appendChild(bg);
    const f = bg.querySelector("form");
    f.name.focus();
    const close = () => bg.remove();
    bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest("[data-x]")) close(); });
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
    f.phone.addEventListener("input", (e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 9); e.target.value = d.replace(/^(\d{3})(\d{0,3})(\d{0,3}).*/, (m, a, b, c) => [a, b, c].filter(Boolean).join(" ")); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = f.querySelector(".err"); err.textContent = "";
      if (!f.agree.checked) { err.textContent = "Confirma o compromisso para continuar."; return; }
      const btn = f.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = "A enviar…";
      try {
        const r = await fetch("/api/p?a=affiliate_apply", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: f.name.value, phone: f.phone.value, email: f.email.value, channel: f.channel.value, producer_id: p.producer_id, product_id: p.id }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Não foi possível enviar. Tenta outra vez.");
        f.innerHTML = `<h2>Pedido enviado ✓</h2><p class="muted">${esc(p.producer_name)} vai analisar o teu pedido. Quando for aprovado, recebes no WhatsApp o link do teu painel de afiliado.</p><button class="btn dark lg" type="button" data-x style="width:100%;margin-top:12px">Fechar</button>`;
      } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = "Enviar pedido"; }
    });
  }

  document.getElementById("q").addEventListener("input", paint);
  document.getElementById("sort").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    sort = b.dataset.s;
    document.querySelectorAll("#sort button").forEach((x) => x.classList.toggle("on", x === b));
    paint();
  });
  list.addEventListener("click", (e) => { const b = e.target.closest("[data-join]"); if (b) join(all.find((p) => p.id === Number(b.dataset.join))); });
  fetch("/api/p?a=market").then((r) => r.json()).then((j) => { all = Array.isArray(j) ? j : []; paint(); })
    .catch(() => { list.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>Sem ligação</b>Verifica a internet e recarrega a página.</div>`; });
  void toast;
})();
