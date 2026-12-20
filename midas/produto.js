// MidasPay · página de vendas automática de um produto (/p/:slug)
(function () {
  "use strict";
  const app = document.getElementById("app");
  const bar = document.getElementById("bar");
  const slug = decodeURIComponent((location.pathname.match(/\/p\/([^/?#]+)/) || [])[1] || "").toLowerCase();
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const kz = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " Kz";
  const TYPE = { curso: "Curso online", ebook: "E-book", mentoria: "Mentoria", comunidade: "Comunidade", evento: "Evento", servico: "Serviço", assinatura: "Assinatura", outro: "Produto digital" };
  const go = (href) => (window.MidasTrack && MidasTrack.mirror ? MidasTrack.mirror(href) : href) + "";

  function fail(msg) {
    document.title = "Produto indisponível · MidasPay";
    app.innerHTML = `<div class="pp-empty"><b>${esc(msg)}</b><span>Confirma o link com quem to enviou.</span><a class="btn" href="/mercado">Ver outros produtos</a></div>`;
  }

  function render(p) {
    document.title = p.name + (p.seller ? " · " + p.seller : "");
    const imgs = [p.image_url, ...(p.gallery || [])].filter(Boolean);
    const buy = go(p.checkout);
    const guarantee = p.guarantee_days > 0 ? `<div class="pp-g"><span class="pp-shield" aria-hidden="true">✓</span><span><b>Garantia de ${p.guarantee_days} dias</b>Se não ficares satisfeito dentro deste prazo, pedes o reembolso.</span></div>` : "";
    const sp = new URLSearchParams(location.search), offer = sp.get("oferta");
    let no = sp.get("nao") || "";
    if (!/^\/(?!\/)/.test(no)) no = "";
    const offerBar = offer ? `<div class="pp-offer"><b>${offer === "2" ? "Espera, temos uma opção mais leve para ti" : "O teu pedido está feito. Antes de ires, uma oferta só para ti"}</b>
      <span>Esta oferta aparece só agora, depois da tua compra.</span>${no ? `<a href="${esc(no)}">Não, obrigado</a>` : `<button type="button" class="pp-no" data-no>Não, obrigado</button>`}</div>` : "";
    app.innerHTML = offerBar + `
      <section class="pp-hero">
        <div class="pp-media">
          ${imgs.length ? `<div class="pp-cover"><img id="cover" src="${esc(imgs[0])}" alt="${esc(p.name)}" width="800" height="800"></div>` : `<div class="pp-cover pp-ph" aria-hidden="true">${esc(p.name.slice(0, 1))}</div>`}
          ${imgs.length > 1 ? `<div class="pp-thumbs" role="list">${imgs.map((u, i) => `<button type="button" role="listitem" class="${i ? "" : "on"}" data-img="${esc(u)}" aria-label="Ver imagem ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
        </div>
        <div class="pp-info">
          <span class="pp-type">${esc(TYPE[p.type] || TYPE.outro)}</span>
          <h1>${esc(p.name)}</h1>
          ${p.headline ? `<p class="pp-head">${esc(p.headline)}</p>` : ""}
          ${p.seller ? `<p class="pp-seller">por <b>${esc(p.seller)}</b></p>` : ""}
          <div class="pp-price"><span>Investimento</span><strong>${kz(p.price)}</strong><small>Pagamento único por referência Multicaixa</small></div>
          <a class="btn gold lg pp-buy" href="${esc(buy)}">Quero comprar agora</a>
          <ul class="pp-trust"><li>Acesso enviado por e-mail após o pagamento</li><li>Pagas no Multicaixa Express ou no ATM</li>${p.guarantee_days > 0 ? `<li>Garantia de ${p.guarantee_days} dias</li>` : ""}</ul>
        </div>
      </section>
      ${p.description ? `<section class="pp-sec"><h2>Sobre o produto</h2><p class="pp-desc">${esc(p.description).replace(/\n/g, "<br>")}</p></section>` : ""}
      ${(p.benefits || []).length ? `<section class="pp-sec"><h2>O que vais receber</h2><ul class="pp-ben">${p.benefits.map((b) => `<li>${esc(b)}</li>`).join("")}</ul></section>` : ""}
      ${(p.testimonials || []).length ? `<section class="pp-sec pp-wide"><h2>O que dizem os clientes</h2><div class="pp-tst">${p.testimonials.map((t) => `<figure>
        <blockquote>“${esc(t.text)}”</blockquote><figcaption>${t.photo ? `<img src="${esc(t.photo)}" alt="" loading="lazy" width="44" height="44">` : `<span class="pp-av">${esc(t.name.slice(0, 1))}</span>`}<span><b>${esc(t.name)}</b>${t.result ? `<small>${esc(t.result)}</small>` : ""}</span></figcaption></figure>`).join("")}</div></section>` : ""}
      ${guarantee ? `<section class="pp-sec">${guarantee}</section>` : ""}
      ${(p.faq || []).length ? `<section class="pp-sec"><h2>Perguntas frequentes</h2><div class="pp-faq">${p.faq.map((x, i) => `<details${i ? "" : " open"}><summary>${esc(x.q)}</summary><p>${esc(x.a).replace(/\n/g, "<br>")}</p></details>`).join("")}</div></section>` : ""}
      <section class="pp-sec pp-final">
        <h2>${esc(p.name)}</h2>
        <div class="pp-price center"><strong>${kz(p.price)}</strong></div>
        <a class="btn gold lg pp-buy" href="${esc(buy)}">Quero comprar agora</a>
        ${p.whatsapp ? `<a class="pp-wa" href="https://wa.me/${esc(String(p.whatsapp).replace(/\D/g, "").replace(/^(?!244)/, "244"))}" target="_blank" rel="noopener">Tens dúvidas? Fala connosco no WhatsApp</a>` : ""}
      </section>`;
    bar.hidden = false;
    bar.innerHTML = `<div class="wrap"><span><b>${esc(p.name)}</b><em>${kz(p.price)}</em></span><a class="btn gold" href="${esc(buy)}">Comprar</a></div>`;
    const firstBuy = app.querySelector(".pp-buy");
    if ("IntersectionObserver" in window && firstBuy) new IntersectionObserver(([e]) => bar.classList.toggle("show", !e.isIntersecting && e.boundingClientRect.top < 0)).observe(firstBuy);
    app.addEventListener("click", (e) => {
      if (e.target.closest("[data-no]")) {
        app.innerHTML = `<div class="pp-empty"><b>Está tudo certo com o teu pedido ✓</b><span>Assim que o pagamento for confirmado, recebes o acesso no teu e-mail. Podes fechar esta página.</span></div>`;
        bar.hidden = true; window.scrollTo(0, 0); return;
      }
      const t = e.target.closest("[data-img]");
      if (!t) return;
      document.getElementById("cover").src = t.dataset.img;
      app.querySelectorAll(".pp-thumbs button").forEach((b) => b.classList.toggle("on", b === t));
    });
  }

  if (!slug) return fail("Produto não encontrado.");
  fetch("/api/p?a=product_page&slug=" + encodeURIComponent(slug))
    .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
    .then(({ ok, j }) => (ok ? render(j) : fail(j.error || "Produto não encontrado.")))
    .catch(() => fail("Não foi possível carregar o produto. Verifica a ligação."));
})();
