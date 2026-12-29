// MidasPay · construtor de quizzes (carrega antes de admin.js, que lhe entrega as ferramentas do painel)
window.MidasQuizBuilder = (H) => {
  "use strict";
  const { api, esc, kz, ic, toast, view, top, modal, uploadImage, imgPick } = H;
  const origin = location.origin;
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);
  const TYPES = {
    question: ["Pergunta", "Respostas para escolher", "quiz"], content: ["Conteúdo", "Texto, imagem ou vídeo", "play"], lead: ["Contacto", "Nome, WhatsApp ou e-mail", "user"],
    loading: ["Espera", "Pausa curta antes do resultado", "clock"], result: ["Resultado", "Página final com o botão de compra", "target"],
  };
  const opt = (label, next = "", emoji = "") => ({ id: uid("o"), label, emoji, image: "", next });
  const step = (type, x = {}) => ({ id: uid("s"), type, title: "", text: "", image: "", next: "",
    ...(type === "question" ? { multi: false, layout: "list", button: "", options: [opt("Resposta 1"), opt("Resposta 2")] } : {}),
    ...(type === "content" ? { button: "Continuar", video: "" } : {}),
    ...(type === "lead" ? { button: "Ver o meu resultado", fields: { name: true, phone: true, email: false }, consent: "", optional: false } : {}),
    ...(type === "loading" ? { seconds: 3, items: [] } : {}),
    ...(type === "result" ? { button: "Quero começar", bullets: [], action: "product", product_id: 0, url: "", show_price: true } : {}), ...x });
  const THEME = { accent: "#F5B81C", mode: "dark", logo: "", progress: true, back: true };
  const TPL = {
    blank: ["Começar do zero", "Uma pergunta e um resultado, para montares à tua maneira", () => [step("question", { title: "Escreve aqui a primeira pergunta" }), step("result", { title: "O teu resultado" })]],
    product: ["Recomendar um produto", "Perguntas curtas, contacto e a oferta certa no fim", () => [
      step("question", { title: "Qual é o teu objetivo principal?", options: [opt("Aprender do zero"), opt("Melhorar o que já faço"), opt("Resolver um problema concreto")] }),
      step("question", { title: "Quanto tempo tens por semana?", options: [opt("Menos de 1 hora"), opt("Entre 1 e 3 horas"), opt("Mais de 3 horas")] }),
      step("question", { title: "O que já tentaste?", text: "Podes escolher mais do que uma.", multi: true, button: "Continuar", options: [opt("Vídeos gratuitos"), opt("Outro curso"), opt("Ajuda de alguém"), opt("Ainda nada")] }),
      step("lead", { title: "Para onde enviamos o teu resultado?" }),
      step("result", { title: "Temos um caminho para ti", text: "Pelas tuas respostas, este é o produto que recomendamos." })]],
    paths: ["Resultados diferentes", "Cada resposta leva a um resultado próprio", () => {
      const a = step("result", { title: "Começa pelas bases", text: "Explica aqui porque é que este produto serve para quem está a começar." }), b = step("result", { title: "Estás pronto para o próximo nível", text: "Explica aqui porque é que este produto serve para quem já tem experiência." });
      return [step("question", { title: "Qual é a tua experiência?", options: [opt("Estou a começar", a.id), opt("Já tenho experiência", b.id)] }), a, b]; }],
    leads: ["Captar contactos", "Duas perguntas e um formulário para o teu WhatsApp", () => [
      step("content", { title: "Responde a 2 perguntas rápidas", text: "Diz aqui o que a pessoa recebe no fim.", button: "Começar" }),
      step("question", { title: "Em que fase estás?", options: [opt("Só a ver"), opt("A comparar opções"), opt("Pronto para avançar")] }),
      step("lead", { title: "Deixa o teu contacto", text: "Falamos contigo pelo WhatsApp.", button: "Enviar" }),
      step("result", { title: "Recebemos o teu contacto", text: "Vamos falar contigo em breve.", action: "none" })]],
  };
  const drafts = {}; // alterações por guardar, por quiz
  let Z = null, sel = "", tab = "editar", player = null, prods = [], leads = null, pvT = 0, pane = "editar";

  addEventListener("beforeunload", (e) => { if (Object.keys(drafts).length) { e.preventDefault(); e.returnValue = ""; } });
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "—");
  const link = (z) => `${origin}/q/${z.slug}`;

  // ---------- Lista ----------
  async function list() {
    const rows = await api("quizzes");
    const cards = Object.entries(TPL).map(([k, [n, d]]) => `<button type="button" class="card qt" data-qnew="${k}"><b>${n}</b><span>${d}</span></button>`).join("");
    view().innerHTML = top("Quiz", "Perguntas que levam cada visitante à oferta certa", rows.length ? `<button class="btn gold" data-qtpl>${ic("plus")} Novo quiz</button>` : "") + `<div id="qList">` + (rows.length ? `
      <div class="qlist">${rows.map((z) => `<section class="card qc">
        <div class="row"><a class="qc-n sp" href="#/quiz/${z.id}">${esc(z.name)}</a><span class="pill ${z.published ? "s-paid" : "s-expired"}">${z.published ? "Publicado" : "Rascunho"}</span></div>
        <div class="qc-k"><span><b>${z.visits}</b>visitas</span><span><b>${pct(z.finishes, z.visits)}</b>terminam</span><span><b>${z.leads}</b>contactos</span><span><b>${z.clicks}</b>cliques na oferta</span></div>
        ${z.published ? `<div class="linkbox"><code>${esc(link(z))}</code><button class="btn sm" data-copy="${esc(link(z))}">Copiar</button></div>` : `<p class="muted small">${z.steps} ${z.steps === 1 ? "etapa" : "etapas"}. Publica o quiz para teres o link.</p>`}
        <div class="row qc-a"><a class="btn sm gold" href="#/quiz/${z.id}">${ic("edit")} Editar</a>${z.published ? `<a class="btn sm" href="/q/${esc(z.slug)}" target="_blank" rel="noopener">${ic("open")} Abrir</a>` : ""}<button class="btn sm" data-qdup="${z.id}">Duplicar</button><span class="sp"></span><button class="btn sm red" data-qdel="${z.id}" data-name="${esc(z.name)}">Apagar</button></div>
      </section>`).join("")}</div>` : `
      <section class="card qstart"><h2>Cria o teu primeiro quiz</h2><p class="muted">O visitante responde, deixa o contacto e chega ao teu checkout já a saber porque é que o produto serve para ele. Escolhe por onde começar:</p><div class="qtpl">${cards}</div></section>`) + `</div>`;
    const go = async (k, bg) => {
      const n = TPL[k][0];
      const r = await api("quiz_save", { name: k === "blank" ? "Novo quiz" : n, config: { theme: THEME, steps: TPL[k][2]() } });
      if (bg) bg.remove(); tab = "editar"; location.hash = "#/quiz/" + r.id;
    };
    const click = async (e, bg) => {
      const t = e.target.closest("[data-qnew],[data-qdup],[data-qdel]"); if (!t) return;
      t.disabled = true;
      try {
        if (t.dataset.qnew) return await go(t.dataset.qnew, bg);
        if (t.dataset.qdup) { await api("quiz_duplicate", { id: Number(t.dataset.qdup) }); toast("Quiz duplicado"); return await list(); }
        if (confirm(`Apagar o quiz “${t.dataset.name}” e os contactos que ele recolheu? Não dá para desfazer.`)) { await api("quiz_delete", { id: Number(t.dataset.qdel) }); delete drafts[t.dataset.qdel]; toast("Quiz apagado"); return await list(); }
      } catch (x) { toast(x.message, true); }
      t.disabled = false;
    };
    document.getElementById("qList").addEventListener("click", click);
    const nb = view().querySelector("[data-qtpl]");
    if (nb) nb.onclick = () => { const bg = modal("Novo quiz", `<div class="qtpl">${cards}</div>`, async () => {}); bg.querySelector(".modal-f").remove(); bg.addEventListener("click", (e) => click(e, bg)); };
  }

  // ---------- Editor ----------
  const cur = () => Z.config.steps.find((s) => s.id === sel) || Z.config.steps[0];
  const nm = (s, i) => (s.title || TYPES[s.type][0]) + (i === undefined ? "" : "");
  function touch(render) {
    drafts[Z.id] = Z; Z.dirty = true; paintState();
    clearTimeout(pvT); pvT = setTimeout(preview, render ? 0 : 250);
    if (render) paint(); else { const s = cur(), el = document.querySelector(`#qb [data-qsel="${CSS.escape(s.id)}"] b`); if (el) el.textContent = nm(s); }
  }
  function paintState() {
    const st = document.getElementById("qState"), sv = document.getElementById("qSave"); if (!st) return;
    st.className = "pill " + (Z.published ? "s-paid" : "s-expired"); st.textContent = Z.published ? "Publicado" : "Rascunho";
    sv.disabled = !Z.dirty; sv.textContent = Z.dirty ? "Guardar" : "Guardado";
  }
  async function save(published) {
    const was = Z, body = { id: Z.id, name: Z.name, slug: Z.slug, config: Z.config, published };
    // Na primeira publicação, o endereço provisório do modelo passa a ser o nome do quiz
    if (published && !Z.published && !Z.visits && /^(novo-quiz|recomendar-um-produto|resultados-diferentes|captar-contactos)(-[a-z0-9]{4})?$/.test(Z.slug)) body.auto_slug = true;
    const r = await api("quiz_save", body);
    // Se o utilizador continuou a escrever enquanto guardava, essas alterações mantêm-se
    was.slug = r.slug; was.published = r.published;
    if (JSON.stringify(body.config) === JSON.stringify(was.config)) { delete drafts[was.id]; was.dirty = false; }
    if (Z === was) paintState();
    return r;
  }
  async function edit(id) {
    clearTimeout(pvT); if (player) player.stop();
    const [z, ps] = await Promise.all([api("quiz", undefined, "&id=" + encodeURIComponent(id)), api("products")]);
    prods = ps; leads = null;
    if (!Z || Z.id !== z.id) { tab = "editar"; pane = "editar"; }
    const d = drafts[z.id];
    Z = d ? Object.assign(d, { seen: z.seen, votes: z.votes, visits: z.visits, starts: z.starts, finishes: z.finishes, leads: z.leads, clicks: z.clicks }) : z;
    Z.config.steps = Z.config.steps || []; Z.config.theme = { ...THEME, ...(Z.config.theme || {}) };
    if (!cur() || !Z.config.steps.some((s) => s.id === sel)) sel = (Z.config.steps[0] || {}).id || "";
    view().innerHTML = `<div id="qb">
      <div class="qh"><a class="btn sm" href="#/quiz" aria-label="Voltar à lista de quizzes">←</a>
        <input class="qh-n" id="qName" value="${esc(Z.name)}" maxlength="100" aria-label="Nome do quiz"><span id="qState"></span><span class="sp"></span>
        <button type="button" class="btn sm" data-qa="test">${ic("eye")} Testar</button><button type="button" class="btn sm" data-qa="save" id="qSave"></button><button type="button" class="btn sm gold" data-qa="pub" id="qPub"></button></div>
      <div class="qtabs" role="tablist">${[["editar", "Editar"], ["resultados", "Resultados"], ["contactos", "Contactos"], ["definicoes", "Aspeto e link"]].map(([k, l]) => `<button type="button" role="tab" data-qtab="${k}">${l}</button>`).join("")}</div>
      <div id="qBody"></div></div>`;
    const box = document.getElementById("qb");
    box.addEventListener("click", onClick); box.addEventListener("input", onInput); box.addEventListener("change", onChange);
    bindDrag(box); paint();
  }
  function paint() {
    paintState();
    document.getElementById("qPub").textContent = Z.published ? "Despublicar" : "Publicar";
    document.getElementById("qPub").classList.toggle("gold", !Z.published);
    document.querySelectorAll("#qb [data-qtab]").forEach((b) => { b.classList.toggle("on", b.dataset.qtab === tab); b.setAttribute("aria-selected", b.dataset.qtab === tab); });
    const B = document.getElementById("qBody");
    if (player) { player.stop(); player = null; }
    if (tab === "editar") {
      B.innerHTML = `<div class="qpanes">${[["editar", "Etapas"], ["ver", "Pré-visualizar"]].map(([k, l]) => `<button type="button" data-qpane="${k}" class="${pane === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="qg" data-pane="${pane}"><div class="qs"><ol id="qSteps">${Z.config.steps.map((s, i) => `<li draggable="true" data-sid="${s.id}"><button type="button" class="qs-i ${s.id === sel ? "on" : ""}" data-qsel="${s.id}" ${s.id === sel ? 'aria-current="true"' : ""}><i>${i + 1}</i><span><b>${esc(nm(s))}</b><small>${TYPES[s.type][0]}</small></span></button></li>`).join("")}</ol>
          <details class="qadd"><summary class="btn sm">${ic("plus")} Adicionar etapa</summary><div>${Object.entries(TYPES).map(([k, t]) => `<button type="button" data-qadd="${k}">${ic(t[2])}<span><b>${t[0]}</b><small>${t[1]}</small></span></button>`).join("")}</div></details></div>
        <form class="card qe" id="qForm" onsubmit="return false">${cur() ? stepForm(cur()) : `<div class="empty"><b>Sem etapas</b>Adiciona a primeira etapa.</div>`}</form>
        <div class="qp"><div class="qp-f" id="qPv"></div></div></div>`;
      preview();
    } else if (tab === "definicoes") { B.innerHTML = settings(); preview(); }
    else if (tab === "resultados") B.innerHTML = results();
    else { B.innerHTML = `<div class="card empty">A carregar…</div>`; paintLeads(); }
  }
  const productFor = (s) => { const p = prods.find((x) => x.id === Number(s.product_id)); return s.action === "product" && p ? { product: { name: p.name, price: p.price, image: p.image_url }, url: p.ck_slug ? "/c/" + p.ck_slug : "" } : s.action === "product" ? { product: null, url: "" } : {}; };
  const playable = () => ({ name: Z.name, seller: "a tua marca", theme: Z.config.theme, steps: Z.config.steps.map((s) => ({ ...s, ...productFor(s) })) });
  function preview() {
    const el = document.getElementById("qPv"); if (!el) return;
    if (player) player.stop();
    player = window.MidasQuizPlayer.mount(el, playable(), { preview: true, mini: true, still: true, start: sel });
  }

  const field = (l, html, hint = "") => `<label class="f"><span>${l}</span>${html}${hint ? `<small>${hint}</small>` : ""}</label>`;
  const inp = (k, v, ph = "", x = "") => `<input class="in" data-k="${k}" value="${esc(v ?? "")}" placeholder="${esc(ph)}" ${x}>`;
  const chk = (k, v, l) => `<label class="check"><input type="checkbox" data-k="${k}" ${v ? "checked" : ""}> ${l}</label>`;
  const goSel = (s, v, attr, first) => `<select class="in" ${attr}><option value="">${first}</option>${Z.config.steps.map((x, i) => x.id === s.id ? "" : `<option value="${x.id}" ${x.id === v ? "selected" : ""}>${i + 1}. ${esc(nm(x).slice(0, 50))}</option>`).join("")}</select>`;
  function stepForm(s) {
    const i = Z.config.steps.indexOf(s), n = Z.config.steps.length, T = TYPES[s.type];
    const img = `<details class="qimg" ${s.image ? "open" : ""}><summary>Imagem</summary>${imgPick("q_image", s.image)}</details>`;
    let b = "";
    if (s.type === "question") b = `<div class="f"><span class="qlab">Respostas</span><div class="qopts">${s.options.map((x, k) => `<div class="qo" data-oi="${k}">
          <div class="qo-r">${s.layout === "grid" ? `<label class="qo-img" title="Imagem da resposta" ${x.image ? `style="background-image:url('${esc(x.image)}')"` : ""}>${x.image ? "" : ic("cam")}<input type="file" accept="image/*" data-oimg aria-label="Imagem da resposta ${k + 1}"></label>` : `<input class="in qo-e" data-o="emoji" value="${esc(x.emoji)}" maxlength="8" placeholder="🙂" aria-label="Emoji da resposta ${k + 1} (opcional)">`}
            <input class="in" data-o="label" value="${esc(x.label)}" maxlength="120" placeholder="Resposta ${k + 1}" aria-label="Resposta ${k + 1}"><button type="button" class="btn sm" data-qa="odel" aria-label="Remover resposta ${k + 1}" ${s.options.length < 3 ? "disabled" : ""}>×</button></div>
          <label class="qo-n"><span>Vai para</span>${goSel(s, x.next, 'data-o="next"', "a etapa seguinte")}</label></div>`).join("")}</div>
        ${s.options.length < 12 ? `<button type="button" class="btn sm" data-qa="oadd">${ic("plus")} Resposta</button>` : ""}</div>
      ${chk("multi", s.multi, "Permitir várias respostas")}${s.multi ? field("Texto do botão", inp("button", s.button, "Continuar", 'maxlength="40"')) : ""}
      ${field("Disposição", `<select class="in" data-k="layout"><option value="list" ${s.layout !== "grid" ? "selected" : ""}>Lista, com emoji opcional</option><option value="grid" ${s.layout === "grid" ? "selected" : ""}>Duas colunas, com imagens</option></select>`)}`;
    if (s.type === "content") b = field("Vídeo do YouTube", inp("video", s.video, "https://youtu.be/…"), "Opcional. Cola o link do vídeo.") + field("Texto do botão", inp("button", s.button, "Continuar", 'maxlength="40"'));
    if (s.type === "lead") b = `<div class="f"><span class="qlab">O que pedir</span>${chk("fields.name", s.fields.name, "Nome")}${chk("fields.phone", s.fields.phone, "WhatsApp")}${chk("fields.email", s.fields.email, "E-mail")}</div>
      ${field("Texto do botão", inp("button", s.button, "Ver o meu resultado", 'maxlength="40"'))}${field("Aviso de contacto", inp("consent", s.consent, "Ao continuar, aceitas que a tua marca te contacte sobre este assunto.", 'maxlength="240"'), "Diz à pessoa para que vais usar o contacto. Se ficar vazio, usamos o texto acima.")}${chk("optional", s.optional, "Deixar continuar sem dar o contacto")}`;
    if (s.type === "loading") b = field("Duração (segundos)", inp("seconds", s.seconds, "", 'type="number" min="1" max="12"')) + field("Frases (uma por linha)", `<textarea class="in" rows="4" data-k="items" data-lines>${esc((s.items || []).join("\n"))}</textarea>`, "Aparecem uma a uma. Escreve só o que é verdade, por exemplo “A juntar as tuas respostas”.");
    if (s.type === "result") {
      const p = prods.find((x) => x.id === s.product_id);
      b = field("Pontos em destaque (um por linha)", `<textarea class="in" rows="3" data-k="bullets" data-lines>${esc((s.bullets || []).join("\n"))}</textarea>`)
        + field("O botão leva para", `<select class="in" data-k="action">${[["product", "O checkout de um produto meu"], ["url", "Outro link (WhatsApp, página de vendas…)"], ["none", "Sem botão"]].map(([k, l]) => `<option value="${k}" ${s.action === k ? "selected" : ""}>${l}</option>`).join("")}</select>`)
        + (s.action === "product" ? field("Produto", `<select class="in" data-k="product_id"><option value="0">Escolhe um produto</option>${prods.map((x) => `<option value="${x.id}" ${x.id === s.product_id ? "selected" : ""}>${esc(x.name)} (${kz(x.price)})</option>`).join("")}</select>`) + (p && !(p.active && p.price > 0 && p.ck_slug) ? `<p class="qwarn">Este produto não está à venda: falta preço, está inativo ou não tem checkout. O botão fica escondido até resolveres.</p>` : "") + chk("show_price", s.show_price !== false, "Mostrar o preço") : "")
        + (s.action === "url" ? field("Link", inp("url", s.url, "https://wa.me/244…", 'inputmode="url"')) : "") + (s.action !== "none" ? field("Texto do botão", inp("button", s.button, "Quero começar", 'maxlength="40"')) : "");
    }
    return `<div class="row qe-h"><b class="sp">${i + 1}. ${T[0]}</b><button type="button" class="btn sm" data-qa="up" aria-label="Subir etapa" ${i ? "" : "disabled"}>↑</button><button type="button" class="btn sm" data-qa="down" aria-label="Descer etapa" ${i < n - 1 ? "" : "disabled"}>↓</button><button type="button" class="btn sm" data-qa="sdup">Duplicar</button><button type="button" class="btn sm red" data-qa="sdel">Apagar</button></div>
      ${field(s.type === "question" ? "Pergunta" : "Título", inp("title", s.title, s.type === "question" ? "Ex.: Qual é o teu objetivo?" : "", 'maxlength="200"'))}
      ${field(s.type === "question" ? "Ajuda" : "Texto", `<textarea class="in" rows="${s.type === "question" ? 2 : 4}" data-k="text" maxlength="2000" placeholder="Opcional">${esc(s.text)}</textarea>`)}
      ${b}${s.type !== "loading" ? img : ""}
      ${s.type !== "result" ? field("Depois desta etapa", goSel(s, s.next, 'data-k="next"', "Etapa seguinte"), s.type === "question" ? "As respostas com destino próprio têm prioridade." : "") : ""}`;
  }
  function settings() {
    const t = Z.config.theme;
    return `<div class="qg2"><form class="card" onsubmit="return false">
      ${field("Endereço do quiz", `<div class="pfx"><span>/q/</span><input class="in" id="qSlug" value="${esc(Z.slug)}" maxlength="60"></div>`, Z.published ? "Se mudares o endereço, o link antigo deixa de funcionar." : "")}
      ${Z.published ? `<div class="linkbox"><code>${esc(link(Z))}</code><button type="button" class="btn sm" data-copy="${esc(link(Z))}">Copiar</button></div>` : ""}
      ${field("Cor dos botões", `<input type="color" class="in qcol" data-t="accent" value="${esc(t.accent)}">`)}
      ${field("Fundo", `<select class="in" data-t="mode"><option value="dark" ${t.mode !== "light" ? "selected" : ""}>Escuro</option><option value="light" ${t.mode === "light" ? "selected" : ""}>Claro</option></select>`)}
      <div class="f"><span class="qlab">Logótipo</span>${imgPick("q_logo", t.logo)}</div>
      <label class="check"><input type="checkbox" data-t="progress" ${t.progress ? "checked" : ""}> Mostrar barra de progresso</label><label class="check"><input type="checkbox" data-t="back" ${t.back ? "checked" : ""}> Mostrar botão de voltar</label></form>
      <div class="qp show"><div class="qp-f" id="qPv"></div></div></div>`;
  }
  function results() {
    const S = Z.config.steps, seen = Z.seen || {}, V = Z.votes || {};
    if (!Z.visits) return `<div class="card empty big"><span class="empty-ic">${ic("chart")}</span><b>Ainda sem visitas</b>${Z.published ? "Partilha o link do quiz: vês aqui onde as pessoas param e o que respondem." : "Publica o quiz e partilha o link para começares a ver resultados."}</div>`;
    return `<div class="pkpis">${[["Visitas", Z.visits], ["Chegaram ao fim", pct(Z.finishes, Z.visits)], ["Contactos", Z.leads], ["Cliques na oferta", Z.clicks]].map(([l, v]) => `<div class="card"><span>${l}</span><b>${v}</b></div>`).join("")}</div>
      <section class="card"><h3>Onde as pessoas chegam</h3><div class="qres">${S.map((s, i) => { const n = seen[s.id] || 0, tot = Object.values(V[s.id] || {}).reduce((a, b) => a + b, 0);
        return `<div class="qr"><div class="row"><b class="sp">${i + 1}. ${esc(nm(s))}</b><span>${n} · ${pct(n, Z.visits)}</span></div><div class="qr-b"><i style="width:${Math.min(100, (n / Z.visits) * 100)}%"></i></div>
          ${tot ? `<ul>${s.options.map((o) => `<li><span>${esc(o.label || "Imagem")}</span><em>${(V[s.id] || {})[o.id] || 0} · ${pct((V[s.id] || {})[o.id] || 0, tot)}</em></li>`).join("")}</ul>` : ""}</div>`; }).join("")}</div></section>`;
  }
  async function paintLeads() {
    const z = Z;
    try { leads = leads || await api("quiz_leads", undefined, "&id=" + z.id); } catch (x) { leads = null; toast(x.message, true); return; }
    const B = document.getElementById("qBody"); if (!B || tab !== "contactos" || Z !== z) return;
    B.innerHTML = leads.length ? `<div class="row" style="margin-bottom:14px"><span class="muted sp">${z.leads} ${z.leads === 1 ? "contacto" : "contactos"}${z.leads > 200 ? ", a mostrar os 200 mais recentes" : ""}</span><a class="btn sm" href="/api/admin?a=quiz_leads_csv&id=${z.id}" download>${ic("down")} Exportar CSV</a></div>
      <div class="qleads">${leads.map((l) => `<section class="card"><div class="row"><b class="sp">${esc(l.lead_name || l.lead_email || l.lead_phone)}</b><span class="muted small">${new Date(l.lead_at).toLocaleString("pt-PT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div>
        <div class="row qlc">${l.lead_phone ? `<a class="btn sm wa" href="https://wa.me/244${esc(l.lead_phone)}" target="_blank" rel="noopener">${ic("wa")} ${esc(l.lead_phone)}</a>` : ""}${l.lead_email ? `<a class="btn sm" href="mailto:${esc(l.lead_email)}">${esc(l.lead_email)}</a>` : ""}${l.clicked ? `<span class="pill s-paid">Clicou na oferta</span>` : ""}</div>
        ${l.answers.length ? `<dl>${l.answers.map((a) => `<dt>${esc(a.q)}</dt><dd>${esc(a.a)}</dd>`).join("")}</dl>` : ""}</section>`).join("")}</div>`
      : `<div class="card empty big"><span class="empty-ic">${ic("people")}</span><b>Ainda sem contactos</b>${Z.config.steps.some((s) => s.type === "lead") ? "Quando alguém deixar o nome ou o WhatsApp no quiz, aparece aqui com as respostas." : "Adiciona uma etapa “Contacto” ao quiz para recolheres nomes e números de WhatsApp."}</div>`;
  }

  // ---------- Ações ----------
  async function onClick(e) {
    const S = Z.config.steps, t = e.target.closest("[data-qa],[data-qtab],[data-qsel],[data-qadd],[data-qpane]"); if (!t) return;
    const d = t.dataset, s = cur();
    if (d.qtab) { tab = d.qtab; paint(); return; }
    if (d.qpane) { pane = d.qpane; paint(); return; }
    if (d.qsel) { sel = d.qsel; paint(); if (innerWidth <= 900) document.getElementById("qForm").scrollIntoView({ block: "start" }); return; }
    if (d.qadd) {
      const x = step(d.qadd); let i = S.indexOf(s) + 1;
      if (d.qadd !== "result" && s && s.type === "result") i = S.findIndex((y) => y.type === "result"); // antes dos resultados
      S.splice(i, 0, x); sel = x.id; touch(true); const f = document.querySelector('#qForm [data-k="title"]'); if (f) f.focus(); return;
    }
    const i = S.indexOf(s), oi = t.closest("[data-oi]") ? Number(t.closest("[data-oi]").dataset.oi) : -1;
    if (d.qa === "up" || d.qa === "down") { const j = i + (d.qa === "up" ? -1 : 1); if (S[j]) { [S[i], S[j]] = [S[j], S[i]]; touch(true); } }
    else if (d.qa === "sdup") { const c = JSON.parse(JSON.stringify(s)); c.id = uid("s"); (c.options || []).forEach((o) => (o.id = uid("o"))); S.splice(i + 1, 0, c); sel = c.id; touch(true); }
    else if (d.qa === "sdel") {
      if (!confirm("Apagar esta etapa?")) return;
      S.splice(i, 1);
      for (const x of S) { if (x.next === s.id) x.next = ""; for (const o of x.options || []) if (o.next === s.id) o.next = ""; }
      sel = (S[Math.min(i, S.length - 1)] || {}).id || ""; touch(true);
    }
    else if (d.qa === "oadd") { s.options.push(opt("")); touch(true); const l = [...document.querySelectorAll('#qForm [data-o="label"]')].pop(); if (l) l.focus(); }
    else if (d.qa === "odel") { s.options.splice(oi, 1); touch(true); }
    else if (d.qa === "save") { t.disabled = true; try { await save(Z.published); toast("Quiz guardado"); } catch (x) { toast(x.message, true); paintState(); } }
    else if (d.qa === "pub") {
      const on = !Z.published; t.disabled = true;
      try { await save(on); toast(on ? "Quiz publicado" : "Quiz despublicado: o link deixou de funcionar"); if (on) tab = "definicoes"; paint(); } catch (x) { toast(x.message, true); }
      t.disabled = false;
    }
    else if (d.qa === "test") {
      const bg = document.createElement("div"); bg.className = "modal-bg qtest";
      bg.innerHTML = `<div class="qp-f big" role="dialog" aria-modal="true" aria-label="Testar o quiz"></div><button type="button" class="btn">Fechar</button>`;
      document.body.appendChild(bg);
      const p = window.MidasQuizPlayer.mount(bg.firstElementChild, playable(), { preview: true, mini: true });
      const close = () => { p.stop(); bg.remove(); removeEventListener("keydown", k); }, k = (ev) => { if (ev.key === "Escape") close(); };
      addEventListener("keydown", k); bg.addEventListener("click", (ev) => { if (ev.target === bg || ev.target === bg.lastElementChild) close(); }); bg.lastElementChild.focus();
    }
  }
  const set = (o, k, v) => { const p = k.split("."); while (p.length > 1) o = o[p.shift()]; o[p[0]] = v; };
  function onInput(e) {
    const t = e.target, d = t.dataset, s = cur();
    if (t.id === "qName") { Z.name = t.value; return touch(); }
    if (t.id === "qSlug") { Z.slug = t.value; return touch(); }
    if (t.name === "q_logo") { Z.config.theme.logo = t.value.trim(); return touch(); }
    if (t.name === "q_image" && s) { s.image = t.value.trim(); return touch(); }
    if (t.type === "checkbox" || t.tagName === "SELECT") return; // tratados em change
    if (d.t) { Z.config.theme[d.t] = t.value; return touch(); }
    if (d.o) { s.options[Number(t.closest("[data-oi]").dataset.oi)][d.o] = t.value; return touch(); }
    if (d.k) { set(s, d.k, "lines" in d ? t.value.split("\n") : t.type === "number" ? Number(t.value) : t.value); if (d.k === "video") { const m = t.value.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/); if (m) s.video = m[1]; } touch(); }
  }
  async function onChange(e) {
    const t = e.target, d = t.dataset, s = cur();
    if ("oimg" in d && t.files[0]) {
      const o = s.options[Number(t.closest("[data-oi]").dataset.oi)];
      try { toast("A enviar a imagem…"); o.image = await uploadImage(t.files[0]); touch(true); } catch (x) { toast(x.message, true); }
      return;
    }
    if (t.type !== "checkbox" && t.tagName !== "SELECT") return;
    const v = t.type === "checkbox" ? t.checked : t.value;
    if (d.t) { Z.config.theme[d.t] = v; return touch(); }
    if (d.o) { s.options[Number(t.closest("[data-oi]").dataset.oi)][d.o] = v; return touch(); }
    if (d.k) { set(s, d.k, d.k === "product_id" ? Number(v) : v); touch(["multi", "layout", "action", "product_id"].includes(d.k)); }
  }
  function bindDrag(box) {
    let id = null;
    box.addEventListener("dragstart", (e) => { const li = e.target.closest && e.target.closest("[data-sid]"); if (li) { id = li.dataset.sid; li.classList.add("drag"); } });
    box.addEventListener("dragover", (e) => {
      const li = id && e.target.closest("[data-sid]"); if (!li) return; e.preventDefault();
      const src = box.querySelector(`[data-sid="${id}"]`); if (!src || src === li) return;
      const r = li.getBoundingClientRect(); li.parentNode.insertBefore(src, e.clientY > r.top + r.height / 2 ? li.nextSibling : li);
    });
    box.addEventListener("dragend", () => { if (!id) return; id = null; const o = [...box.querySelectorAll("[data-sid]")].map((x) => x.dataset.sid); Z.config.steps.sort((a, b) => o.indexOf(a.id) - o.indexOf(b.id)); touch(true); });
  }
  return { page: (id) => (id ? edit(id) : list()) };
};
