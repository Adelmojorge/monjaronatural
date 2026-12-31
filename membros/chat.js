/* Comunidade Código Drop · grupo ao estilo WhatsApp
   Respostas, reações, fotos, voz, editar, apagar, fixar, a escrever…, online, lida por, menções, não lidas. */
(function () {
  "use strict";
  var QUICK = ["❤️", "👍", "😂", "😮", "😢", "🙏"];
  var EMOJI = "😀 😁 😂 🤣 😊 😍 😘 😎 🤩 🤔 🙄 😅 😢 😭 😡 🥳 😴 🤯 👍 👎 👏 🙌 🙏 💪 👀 🔥 ✨ 🎉 💯 ❤️ 💚 💸 💰 🚀 ✅ ❌ ⚠️ 📌 📷 🎤 💻 📈 🌍 🇦🇴 🇵🇹 🇧🇷 🇺🇸".split(" ");
  var ICON = {
    send: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>',
    mic: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-12 0H4.3a7.7 7.7 0 0 0 6.85 7.64V22h1.7v-2.86a7.7 7.7 0 0 0 6.85-7.64z"/></svg>',
    clip: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 11.5 12.6 19.9a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg>',
    smile: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/></svg>',
    down: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>',
    chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>',
    play: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    trash: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    x: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    pin: '📌', reply: "↩️", copy: "📋", edit: "✏️", info: "ℹ️", del: "🗑️",
  };
  var X = null; // estado da conversa aberta

  function mount(root, ctx) {
    stop();
    var esc = ctx.esc;
    X = { ctx: ctx, list: [], byId: {}, last: 0, first: 0, since: "", timer: null, me: "", admin: false, reply: null, edit: null, more: false, unreadMark: 0, newWhileUp: 0, hiddenNew: 0, title: document.title, people: null, typingAt: 0, rec: null, audio: null, lastRead: Number(localStorage.getItem("cd_lastread") || 0) };
    root.innerHTML = '<div class="wa wa2"><div class="box">' +
      '<div class="head" data-act="wa-info" role="button" tabindex="0"><div class="gi"><img id="wa-gp" src="/membros/img/grupo.svg" alt=""></div><div class="ht"><b id="wa-gn">Comunidade Código Drop</b><small id="wa-sub">a carregar…</small></div><button class="hb" data-act="wa-info" aria-label="Informação do grupo">ⓘ</button></div>' +
      '<button class="wa-pin" id="wa-pin" hidden data-act="wa-pin-go"></button>' +
      '<div class="msgs" id="msgs" aria-live="polite"><div class="wa-load" id="wa-more" hidden><button data-act="wa-more">Carregar mensagens anteriores</button></div>' +
      '<div class="sys"><span>🔒 Só os membros da comunidade veem estas mensagens. Sê respeitoso e ajuda quem está a começar.</span></div><div id="wa-list"></div></div>' +
      '<button class="wa-down" id="wa-down" hidden data-act="wa-bottom" aria-label="Ir para o fim">' + ICON.down + '<i id="wa-dn"></i></button>' +
      '<div class="wa-ment" id="wa-ment" hidden></div>' +
      '<div class="wa-quote" id="wa-quote" hidden></div>' +
      '<div class="wa-emo" id="wa-emo" hidden>' + EMOJI.map(function (e) { return '<button type="button" data-act="wa-emo" data-e="' + e + '">' + e + "</button>"; }).join("") + "</div>" +
      '<form class="foot" id="waf"><button type="button" class="ib" data-act="wa-emo-t" aria-label="Emojis">' + ICON.smile + '</button>' +
      '<button type="button" class="ib" data-act="wa-attach" aria-label="Enviar foto">' + ICON.clip + "</button>" +
      '<textarea id="wat" rows="1" placeholder="Mensagem" maxlength="2000" aria-label="Mensagem"></textarea>' +
      '<button class="send" id="wa-send" type="submit" aria-label="Enviar">' + ICON.mic + "</button></form>" +
      '<div class="wa-rec" id="wa-rec" hidden><button type="button" class="ib red" data-act="wa-rec-x" aria-label="Cancelar">' + ICON.trash + '</button><span class="dot"></span><b id="wa-rt">0:00</b><span class="hint">A gravar…</span><button type="button" class="send" data-act="wa-rec-send" aria-label="Enviar voz">' + ICON.send + "</button></div>" +
      "</div></div>";
    var ta = $("#wat");
    ta.addEventListener("input", function () {
      ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px";
      sendIcon();
      if (ta.value && Date.now() - X.typingAt > 4000) { X.typingAt = Date.now(); ctx.api("chat_typing", {}).catch(function () {}); }
      mention();
    });
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); $("#waf").requestSubmit(); }
      if (e.key === "Escape") { cancelQuote(); }
    });
    $("#waf").onsubmit = function (e) { e.preventDefault(); submit(); };
    var box = $("#msgs");
    // Fotos a carregar não devem tirar a conversa do fim
    box.addEventListener("load", function (e) { if (e.target.tagName === "IMG" && X && X.stick) box.scrollTop = box.scrollHeight; }, true);
    box.addEventListener("scroll", function () {
      var near = nearBottom(); X.stick = near;
      $("#wa-down").hidden = near;
      if (near) { X.newWhileUp = 0; badge(); markRead(); }
      if (box.scrollTop < 60 && X.more && !X.loadingMore) loadMore();
    });
    // Tocar e segurar = menu; deslizar para a direita = responder
    var tStart = null, tTimer = null;
    box.addEventListener("touchstart", function (e) {
      var row = e.target.closest(".m[data-mid]"); if (!row || e.target.closest("a,button,audio,input")) return;
      tStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, row: row, dx: 0 };
      tTimer = setTimeout(function () { if (tStart && Math.abs(tStart.dx) < 10) { openMenu(Number(row.dataset.mid), row); tStart = null; } }, 480);
    }, { passive: true });
    box.addEventListener("touchmove", function (e) {
      if (!tStart) return;
      var dx = e.touches[0].clientX - tStart.x, dy = e.touches[0].clientY - tStart.y;
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { clearTimeout(tTimer); tStart = null; return; }
      tStart.dx = dx; if (dx > 8) clearTimeout(tTimer);
      if (dx > 0) tStart.row.style.transform = "translateX(" + Math.min(dx, 80) + "px)";
    }, { passive: true });
    box.addEventListener("touchend", function () {
      clearTimeout(tTimer); if (!tStart) return;
      var r = tStart.row; r.style.transition = "transform .2s"; r.style.transform = "";
      setTimeout(function () { r.style.transition = ""; }, 220);
      if (tStart.dx > 60) { if (navigator.vibrate) navigator.vibrate(12); startReply(Number(r.dataset.mid)); }
      tStart = null;
    });
    document.addEventListener("visibilitychange", onVis);
    root.addEventListener("click", onClick);
    sendIcon();
    poll(true);
  }

  function $(s) { return document.querySelector(s); }
  function stop() { if (!X) return; clearTimeout(X.timer); if (X.rec) cancelRec(); if (X.audio) X.audio.pause(); document.removeEventListener("visibilitychange", onVis); document.title = X.title; X = null; }
  function onVis() { if (!X) return; if (!document.hidden) { X.hiddenNew = 0; document.title = X.title; markRead(); clearTimeout(X.timer); poll(false); } }
  function nearBottom() { var b = $("#msgs"); return !b || b.scrollHeight - b.scrollTop - b.clientHeight < 120; }
  function badge() { var d = $("#wa-dn"); if (d) { d.textContent = X.newWhileUp || ""; d.hidden = !X.newWhileUp; } }
  function sendIcon() { var b = $("#wa-send"); if (!b) return; var t = ($("#wat").value || "").trim() || X.edit; b.innerHTML = t ? ICON.send : ICON.mic; b.setAttribute("aria-label", t ? "Enviar" : "Gravar mensagem de voz"); b.dataset.mode = t ? "send" : "mic"; }
  function markRead() {
    if (!X || document.hidden || !nearBottom() || !X.last) return;
    if (X.last > X.lastRead) { X.lastRead = X.last; try { localStorage.setItem("cd_lastread", String(X.last)); } catch (e) {} X.readDirty = true; }
  }

  function poll(first) {
    if (!X) return;
    clearTimeout(X.timer);
    var c = X.ctx;
    var qs = X.last ? "&after=" + X.last + (X.since ? "&since=" + encodeURIComponent(X.since) : "") : "";
    if (X.readDirty || first) qs += "&read=" + (X.lastRead || 0);
    X.readDirty = false;
    c.api("chat", undefined, { qs: qs }).then(function (j) {
      if (!X) return;
      X.me = j.me; X.admin = !!j.mod; X.role = j.role || ""; X.manage = !!j.manage; X.since = j.now; X.group = j.group;
      var box = $("#msgs"), wasNear = nearBottom();
      if (first) { X.more = !!j.more; $("#wa-more").hidden = !X.more; }
      var fresh = j.messages.filter(function (m) { return !X.byId[m.id]; });
      fresh.forEach(function (m) { X.list.push(m); X.byId[m.id] = m; if (m.id > X.last) X.last = m.id; });
      if (!X.first && X.list.length) X.first = X.list[0].id;
      (j.changed || []).forEach(function (m) { if (X.byId[m.id]) { Object.assign(X.byId[m.id], m); repaint(m.id); } });
      if (first) {
        // Marca «não lidas» a partir da última que viste
        var un = X.list.filter(function (m) { return m.id > X.lastRead && !m.mine; });
        X.unreadMark = un.length ? un[0].id : 0; X.unreadN = un.length;
        renderAll();
        var mk = X.unreadMark && box.querySelector(".unread");
        if (mk) { box.scrollTop = mk.offsetTop - 80; X.stick = false; } else { box.scrollTop = box.scrollHeight; X.stick = true; }
      } else if (fresh.length) {
        fresh.forEach(append);
        var others = fresh.filter(function (m) { return !m.mine; }).length;
        if (wasNear || fresh.some(function (m) { return m.mine; })) { box.scrollTop = box.scrollHeight; X.stick = true; }
        else { X.newWhileUp += others; badge(); }
        if (document.hidden && others) { X.hiddenNew += others; document.title = "(" + X.hiddenNew + ") " + X.title; }
      }
      head(j); pinBar(j.pinned); groupHead(j.group);
      if (!X.list.length && !$("#wa-list .empty")) $("#wa-list").innerHTML = '<div class="empty">Ainda não há mensagens. Sê o primeiro a dizer olá 👋</div>';
      markRead();
    }).catch(function (er) {
      if (!X) return;
      if (er.status === 402) X.ctx.onLost();
      if (er.status === 403) { X.removed = true; var sb = $("#wa-sub"); if (sb) sb.textContent = "Já não fazes parte deste grupo"; $("#wa-list").innerHTML = '<div class="empty">🚫 ' + X.ctx.esc(er.message) + "</div>"; $("#waf").hidden = true; }
    })
      
      .then(function () { if (X && !X.removed) X.timer = setTimeout(function () { poll(false); }, document.hidden ? 12000 : 2500); });
  }
  function head(j) {
    var s = $("#wa-sub"); if (!s) return;
    var t = j.typing || [];
    if (t.length) { s.innerHTML = '<span class="typ">' + X.ctx.esc(t.slice(0, 2).join(", ") + (t.length > 2 ? " e mais " + (t.length - 2) : "") + (t.length > 1 ? " estão" : " está") + " a escrever…") + "</span>"; return; }
    s.textContent = (j.online > 1 ? j.online + " online" : "1 online") + " · toca aqui para ver o grupo";
  }
  function groupHead(gr) {
    if (!gr) return;
    var im = $("#wa-gp"), nm = $("#wa-gn");
    if (im && im.getAttribute("src") !== gr.photo) im.src = gr.photo;
    if (nm && nm.textContent !== gr.name) nm.textContent = gr.name;
  }
  function pinBar(p) {
    var b = $("#wa-pin"); if (!b) return;
    X.pinned = p;
    if (!p) { b.hidden = true; return; }
    b.hidden = false; b.dataset.id = p.id;
    b.innerHTML = "<span>📌</span><div><b>" + X.ctx.esc(p.name) + "</b><small>" + X.ctx.esc(preview(p)) + "</small></div>";
  }
  function preview(m) { return m.kind === "sys" ? m.body : m.deleted ? "🚫 Mensagem apagada" : m.kind === "image" ? "📷 Foto" + (m.body ? ": " + m.body : "") : m.kind === "audio" ? "🎤 Mensagem de voz (" + dur(m.duration) + ")" : (m.body || "").slice(0, 140); }
  function dur(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  function loadMore() {
    if (!X.first) return;
    X.loadingMore = true;
    var box = $("#msgs"), h0 = box.scrollHeight, t0 = box.scrollTop;
    X.ctx.api("chat", undefined, { qs: "&before=" + X.first }).then(function (j) {
      if (!X) return;
      var older = j.messages.filter(function (m) { return !X.byId[m.id]; });
      older.forEach(function (m) { X.byId[m.id] = m; });
      X.list = older.concat(X.list); if (X.list.length) X.first = X.list[0].id;
      X.more = !!j.more; $("#wa-more").hidden = !X.more;
      renderAll();
      box.scrollTop = box.scrollHeight - h0 + t0;
    }).catch(function (er) { X.ctx.toast(er.message, true); }).then(function () { if (X) X.loadingMore = false; });
  }

  /* ---------- desenhar ---------- */
  function dayLabel(d) {
    var t = new Date(); t.setHours(0, 0, 0, 0); var x = new Date(d); x.setHours(0, 0, 0, 0);
    var diff = Math.round((t - x) / 86400000);
    if (diff === 0) return "Hoje"; if (diff === 1) return "Ontem";
    if (diff < 7) return x.toLocaleDateString("pt-PT", { weekday: "long" });
    return x.toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: x.getFullYear() !== t.getFullYear() ? "numeric" : undefined });
  }
  function who(m) { return m.admin ? "admin" : "m" + m.member_id; }
  var BADGE = { dono: "MENTOR", admin: "ADMIN", suporte: "SUPORTE", grupo: "ADMIN" };
  var ROLE_TAG = { dono: "Dono do grupo", admin: "Administrador", suporte: "Suporte", grupo: "Admin do grupo" };
  var RANK = { dono: 4, admin: 3, suporte: 2, grupo: 1, "": 0 };
  function badgeHtml(role) { return BADGE[role] ? '<span class="badge r-' + role + '">' + BADGE[role] + "</span>" : ""; }
  function renderAll() {
    var out = "", prev = null;
    X.list.forEach(function (m) { out += rowHtml(m, prev); prev = m; });
    $("#wa-list").innerHTML = out || '<div class="empty">Ainda não há mensagens. Sê o primeiro a dizer olá 👋</div>';
  }
  function append(m) {
    var i = X.list.indexOf(m), prev = i > 0 ? X.list[i - 1] : null;
    var em = $("#wa-list .empty"); if (em) em.remove();
    $("#wa-list").insertAdjacentHTML("beforeend", rowHtml(m, prev));
  }
  function repaint(id) {
    var el = document.querySelector('#wa-list [data-mid="' + id + '"]'); if (!el) return;
    var m = X.byId[id], i = X.list.indexOf(m), prev = i > 0 ? X.list[i - 1] : null;
    var tmp = document.createElement("div"); tmp.innerHTML = rowHtml(m, prev, true);
    el.replaceWith(tmp.lastElementChild);
  }
  function rowHtml(m, prev, only) {
    var c = X.ctx, esc = c.esc, out = "";
    var dl = dayLabel(m.at);
    if (!only && (!prev || dayLabel(prev.at) !== dl)) out += '<div class="day"><span>' + esc(dl) + "</span></div>";
    if (!only && X.unreadMark === m.id) out += '<div class="unread"><span>' + X.unreadN + (X.unreadN === 1 ? " mensagem não lida" : " mensagens não lidas") + "</span></div>";
    if (m.kind === "sys") return out + '<div class="evt" data-mid="' + m.id + '"><span>' + esc(m.body) + "</span></div>";
    var first = !prev || prev.kind === "sys" || who(prev) !== who(m) || dayLabel(prev.at) !== dl || (new Date(m.at) - new Date(prev.at)) > 5 * 60000 || X.unreadMark === m.id;
    var tm = new Date(m.at).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
    var name = !m.mine && first ? '<span class="n" style="color:' + (m.admin ? "var(--g)" : c.colorFor(m.name)) + '">' + esc(m.name) + badgeHtml(m.role) + "</span>" : "";
    var ticks = m.mine && !m.deleted ? '<i class="tk' + (m.read_by ? " rd" : "") + '" title="' + (m.read_by ? "Lida por " + m.read_by : "Enviada") + '">✓✓</i>' : "";
    var meta = '<span class="tm">' + (m.edited && !m.deleted ? "editada · " : "") + tm + ticks + "</span>";
    var quote = m.reply && !m.deleted ? '<button type="button" class="q" data-act="wa-jump" data-id="' + m.reply.id + '"><b style="color:' + (m.reply.admin ? "var(--g)" : c.colorFor(m.reply.name)) + '">' + esc(m.reply.name) + "</b><span>" + esc(m.reply.body) + "</span></button>" : "";
    var body;
    if (m.deleted) body = '<div class="b del">🚫 ' + (m.mine ? "Apagaste esta mensagem" : "Esta mensagem foi apagada") + meta + "</div>";
    else if (m.kind === "image") body = '<div class="b img">' + name + quote + '<button type="button" class="ph" data-act="wa-img" data-src="' + esc(m.file) + '"><img src="' + esc(m.file) + '" alt="Foto" loading="lazy"></button>' + (m.body ? '<div class="cap">' + rich(m.body) + "</div>" : "") + meta + chev(m) + "</div>";
    else if (m.kind === "audio") body = '<div class="b aud">' + name + quote + '<div class="vn" data-src="' + esc(m.file) + '" data-d="' + (m.duration || 0) + '">' + c.avatarHtml(m.avatar, m.name, "av vn-av") + '<button type="button" class="vp" data-act="wa-play" aria-label="Ouvir">' + ICON.play + '</button><div class="vt"><input type="range" min="0" max="1000" value="0" aria-label="Posição"><small>' + dur(m.duration) + "</small></div></div>" + meta + chev(m) + "</div>";
    else body = '<div class="b' + (isEmojiOnly(m.body) ? " big" : "") + '">' + name + quote + rich(m.body) + meta + chev(m) + "</div>";
    var rx = Object.keys(m.reactions || {}).length ? '<div class="rx">' + Object.keys(m.reactions).map(function (e) { var r = m.reactions[e]; return '<button type="button" class="' + (r.me ? "me" : "") + '" data-act="wa-react" data-id="' + m.id + '" data-e="' + e + '" title="' + esc(r.names.join(", ")) + '">' + e + (r.n > 1 ? " " + r.n : "") + "</button>"; }).join("") + "</div>" : "";
    var av = !m.mine ? (first ? c.avatarHtml(m.avatar, m.name, "av sm") : '<span class="av sm ghost"></span>') : "";
    out += '<div class="m ' + (m.mine ? "out " : "") + (first ? "first " : "") + (rx ? "hasrx" : "") + '" data-mid="' + m.id + '">' + av + '<div class="mw">' + body + rx + "</div></div>";
    return out;
  }
  function chev(m) { return '<button type="button" class="cv" data-act="wa-menu" data-id="' + m.id + '" aria-label="Opções">' + ICON.chev + "</button>"; }
  function isEmojiOnly(s) { return /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s){1,8}$/u.test(s || "") && !/[0-9#*]/.test(s); }
  function rich(s) {
    var e = X.ctx.esc(s || "");
    e = e.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener nofollow">$1</a>');
    e = e.replace(/(^|\s)@([\p{L}][\p{L}\-]{1,30})/gu, '$1<span class="at">@$2</span>');
    e = e.replace(/(^|\s)\*([^*\n]{1,80})\*(?=\s|$|[.,!?])/g, "$1<b>$2</b>").replace(/(^|\s)_([^_\n]{1,80})_(?=\s|$|[.,!?])/g, "$1<i>$2</i>").replace(/(^|\s)~([^~\n]{1,80})~(?=\s|$|[.,!?])/g, "$1<s>$2</s>");
    return e;
  }

  /* ---------- enviar ---------- */
  function submit() {
    var ta = $("#wat"), body = ta.value.trim();
    if (!body && !X.edit) { startRec(); return; }
    if (!body) return;
    var c = X.ctx;
    if (X.edit) {
      var id = X.edit; X.edit = null; cancelQuote(); ta.value = ""; ta.style.height = "auto"; sendIcon();
      c.api("chat_edit", { id: id, body: body }).then(function () { poll(false); }).catch(function (er) { c.toast(er.message, true); });
      return;
    }
    var reply = X.reply; ta.value = ""; ta.style.height = "auto"; cancelQuote(); sendIcon(); hide("#wa-emo"); hide("#wa-ment");
    c.api("chat", { body: body, reply_to: reply || undefined }).then(function () { poll(false); }).catch(function (er) { c.toast(er.message, true); ta.value = body; sendIcon(); });
  }
  function hide(s) { var e = $(s); if (e) e.hidden = true; }
  function startReply(id) {
    var m = X.byId[id]; if (!m || m.deleted) return;
    X.reply = id; X.edit = null;
    var q = $("#wa-quote");
    q.innerHTML = '<div class="qq"><b style="color:' + (m.admin ? "var(--g)" : X.ctx.colorFor(m.name)) + '">' + X.ctx.esc(m.mine ? "Tu" : m.name) + "</b><span>" + X.ctx.esc(preview(m)) + '</span></div><button type="button" class="ib" data-act="wa-unquote" aria-label="Cancelar">' + ICON.x + "</button>";
    q.hidden = false; $("#wat").focus();
  }
  function startEdit(id) {
    var m = X.byId[id]; if (!m) return;
    X.edit = id; X.reply = null;
    var q = $("#wa-quote");
    q.innerHTML = '<div class="qq"><b>✏️ A editar mensagem</b><span>' + X.ctx.esc(m.body) + '</span></div><button type="button" class="ib" data-act="wa-unquote" aria-label="Cancelar">' + ICON.x + "</button>";
    q.hidden = false; var ta = $("#wat"); ta.value = m.body; ta.focus(); ta.dispatchEvent(new Event("input"));
  }
  function cancelQuote() { X.reply = null; if (X.edit) { X.edit = null; $("#wat").value = ""; } hide("#wa-quote"); sendIcon(); }

  // Fotos: reduz no navegador (máx. 1600 px) e pede legenda
  function pickImage() {
    var inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      shrink(f, 1600, 0.82).then(function (blob) {
        var u = URL.createObjectURL(blob), c = X.ctx;
        var ov = document.createElement("div"); ov.className = "wa-pv";
        ov.innerHTML = '<div class="pvb"><button type="button" class="ib" data-x aria-label="Fechar">' + ICON.x + '</button><img src="' + u + '" alt=""><form><input placeholder="Adiciona uma legenda…" maxlength="1000"><button class="send" type="submit" aria-label="Enviar">' + ICON.send + "</button></form></div>";
        document.body.appendChild(ov);
        var inp2 = ov.querySelector("input"); inp2.focus();
        ov.querySelector("[data-x]").onclick = function () { URL.revokeObjectURL(u); ov.remove(); };
        ov.querySelector("form").onsubmit = function (e) {
          e.preventDefault();
          var b = ov.querySelector(".send"); b.disabled = true;
          upload(blob, "image/jpeg", { caption: inp2.value, reply: X.reply }).then(function () { URL.revokeObjectURL(u); ov.remove(); cancelQuote(); }).catch(function (er) { b.disabled = false; c.toast(er.message, true); });
        };
      }).catch(function (er) { X.ctx.toast(er.message, true); });
    };
    inp.click();
  }
  function shrink(file, max, q) {
    return new Promise(function (ok, bad) {
      if (!/^image\//.test(file.type)) return bad(new Error("Escolhe uma imagem."));
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
        cv.toBlob(function (b) { b ? ok(b) : bad(new Error("Não foi possível ler a foto.")); }, "image/jpeg", q);
      };
      img.onerror = function () { URL.revokeObjectURL(u); bad(new Error("Não foi possível abrir esta imagem.")); };
      img.src = u;
    });
  }
  function upload(blob, type, o) {
    var h = { "Content-Type": type };
    if (o.caption) h["X-Caption"] = encodeURIComponent(o.caption);
    if (o.reply) h["X-Reply"] = String(o.reply);
    if (o.duration) h["X-Duration"] = String(o.duration);
    return fetch("/api/m?a=chat_media", { method: "POST", headers: h, body: blob, credentials: "same-origin" }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Não foi possível enviar."); poll(false); return j; });
    });
  }

  // Mensagens de voz: toca no microfone para gravar, no lixo para cancelar, na seta para enviar
  function startRec() {
    var c = X.ctx;
    if (!navigator.mediaDevices || !window.MediaRecorder) return c.toast("Este navegador não grava áudio.", true);
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
      var type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0] || "";
      var mr = new MediaRecorder(st, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined), chunks = [];
      X.rec = { mr: mr, st: st, t0: Date.now(), send: false, tick: setInterval(function () { var s = (Date.now() - X.rec.t0) / 1000; $("#wa-rt").textContent = dur(s); if (s >= 300) stopRec(true); }, 250) };
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () {
        var r = X && X.rec; if (!r) return;
        st.getTracks().forEach(function (t) { t.stop(); }); clearInterval(r.tick);
        var secs = Math.round((Date.now() - r.t0) / 1000); X.rec = null;
        $("#wa-rec").hidden = true; $("#waf").hidden = false;
        if (!r.send) return;
        if (secs < 1) return c.toast("A mensagem de voz é demasiado curta.", true);
        var mime = (mr.mimeType || type || "audio/webm").split(";")[0];
        upload(new Blob(chunks, { type: mime }), mime, { duration: secs, reply: X.reply }).then(cancelQuote).catch(function (er) { c.toast(er.message, true); });
      };
      mr.start(250);
      $("#waf").hidden = true; $("#wa-rec").hidden = false; $("#wa-rt").textContent = "0:00";
      if (navigator.vibrate) navigator.vibrate(15);
    }).catch(function () { c.toast("Dá permissão ao microfone para gravar.", true); });
  }
  function stopRec(send) { if (!X || !X.rec) return; X.rec.send = send; try { X.rec.mr.stop(); } catch (e) {} }
  function cancelRec() { stopRec(false); }

  // Leitor de voz
  function playVoice(btn) {
    var vn = btn.closest(".vn"), src = vn.dataset.src, range = vn.querySelector("input"), small = vn.querySelector("small");
    if (X.audio && X.audioEl === vn) { if (X.audio.paused) { X.audio.play(); } else { X.audio.pause(); } return; }
    if (X.audio) { X.audio.pause(); var oldB = X.audioEl.querySelector(".vp"); if (oldB) oldB.innerHTML = ICON.play; }
    var a = new Audio(src); X.audio = a; X.audioEl = vn;
    a.onplay = function () { btn.innerHTML = ICON.pause; };
    a.onpause = function () { btn.innerHTML = ICON.play; };
    a.onended = function () { btn.innerHTML = ICON.play; range.value = 0; small.textContent = dur(vn.dataset.d); };
    a.ontimeupdate = function () { var d = isFinite(a.duration) ? a.duration : Number(vn.dataset.d) || 1; range.value = Math.round((a.currentTime / d) * 1000); small.textContent = dur(a.currentTime); };
    range.oninput = function () { var d = isFinite(a.duration) ? a.duration : Number(vn.dataset.d) || 0; a.currentTime = (range.value / 1000) * d; };
    a.play().catch(function () { X.ctx.toast("Não foi possível tocar este áudio neste navegador.", true); });
  }

  // Menções: escreve @ e escolhe a pessoa
  function people() {
    if (X.people) return Promise.resolve(X.people);
    return X.ctx.api("chat_info").then(function (j) { X.people = j.people; X.media = j.media; X.removed_list = j.removed || []; return j.people; });
  }
  function mention() {
    var ta = $("#wat"), v = ta.value.slice(0, ta.selectionStart), m = v.match(/(^|\s)@([\p{L}]{0,20})$/u), box = $("#wa-ment");
    if (!m) { box.hidden = true; return; }
    people().then(function (ps) {
      var k = m[2].toLowerCase();
      var hit = ps.filter(function (p) { return p.name.toLowerCase().split(" ").some(function (w) { return w.indexOf(k) === 0; }); }).slice(0, 6);
      if (!hit.length) { box.hidden = true; return; }
      box.innerHTML = hit.map(function (p) { return '<button type="button" data-act="wa-ment" data-n="' + X.ctx.esc(p.name.split(" ")[0]) + '">' + X.ctx.avatarHtml(p.avatar, p.name, "av sm") + "<span>" + X.ctx.esc(p.name) + (p.admin ? " · Mentor" : "") + "</span></button>"; }).join("");
      box.hidden = false;
    }).catch(function () {});
  }

  /* ---------- menus ---------- */
  function openMenu(id, row) {
    var m = X.byId[id]; if (!m || m.deleted || m.kind === "sys") return;
    if (navigator.vibrate) navigator.vibrate(10);
    closeMenu();
    var c = X.ctx, recent = Date.now() - new Date(m.at) < 15 * 60000;
    var items = [["reply", ICON.reply + " Responder"]];
    if (m.kind === "text") items.push(["copy", ICON.copy + " Copiar"]);
    if (m.mine && m.kind === "text" && recent) items.push(["edit", ICON.edit + " Editar"]);
    if (X.admin) items.push(["pin", ICON.pin + (X.pinned && X.pinned.id === id ? " Desafixar" : " Fixar no topo")]);
    if (m.mine) items.push(["info", ICON.info + " Lida por"]);
    if (m.mine || X.admin) items.push(["del", ICON.del + " Apagar"]);
    var mine = (m.reactions && Object.keys(m.reactions).filter(function (e) { return m.reactions[e].me; })[0]) || "";
    var el = document.createElement("div"); el.className = "wa-menu"; el.id = "wa-menu";
    el.innerHTML = '<div class="sheet" role="menu"><div class="qr">' + QUICK.map(function (e) { return '<button type="button" class="' + (mine === e ? "on" : "") + '" data-act="wa-react" data-id="' + id + '" data-e="' + e + '">' + e + "</button>"; }).join("") + "</div>" +
      items.map(function (it) { return '<button type="button" role="menuitem" data-act="wa-do" data-do="' + it[0] + '" data-id="' + id + '">' + it[1] + "</button>"; }).join("") + "</div>";
    document.body.appendChild(el);
    var sh = el.querySelector(".sheet");
    if (window.innerWidth > 700 && row) {
      var r = (row.querySelector(".b") || row).getBoundingClientRect();
      sh.style.position = "fixed"; sh.style.top = Math.max(10, Math.min(r.top, innerHeight - sh.offsetHeight - 10)) + "px";
      sh.style.left = (m.mine ? Math.max(10, r.right - sh.offsetWidth) : Math.min(innerWidth - sh.offsetWidth - 10, r.left)) + "px";
    }
    var hl = row && row.querySelector(".b"); if (hl) hl.classList.add("sel"); X.selEl = hl;
    el.addEventListener("click", function (e) { if (e.target === el) closeMenu(); });
  }
  function closeMenu() { var e = $("#wa-menu"); if (e) e.remove(); if (X && X.selEl) { X.selEl.classList.remove("sel"); X.selEl = null; } }
  function doAction(what, id) {
    var c = X.ctx, m = X.byId[id]; closeMenu(); if (!m) return;
    if (what === "reply") startReply(id);
    else if (what === "copy") { (navigator.clipboard ? navigator.clipboard.writeText(m.body) : Promise.reject()).then(function () { c.toast("Mensagem copiada"); }).catch(function () { c.toast("Não foi possível copiar.", true); }); }
    else if (what === "edit") startEdit(id);
    else if (what === "pin") c.api("chat_pin", { id: X.pinned && X.pinned.id === id ? 0 : id }).then(function () { poll(false); c.toast(X.pinned && X.pinned.id === id ? "Mensagem desafixada" : "Mensagem fixada"); });
    else if (what === "del") c.ask(m.mine ? "Apagar esta mensagem para todos?" : "Apagar esta mensagem de " + m.name + " para todos?", function () { c.api("chat_del", { id: id }).then(function () { poll(false); }).catch(function (er) { c.toast(er.message, true); }); });
    else if (what === "info") c.api("chat_info", undefined, { qs: "&id=" + id }).then(function (j) {
      sheet("Lida por", j.read_by.length ? j.read_by.map(function (r) { return '<div class="pr"><span>' + c.esc(r.name) + '</span><small>' + new Date(r.at).toLocaleString("pt-PT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + "</small></div>"; }).join("") : '<p class="mut">Ainda ninguém leu esta mensagem.</p>');
    });
  }
  function sheet(title, html) {
    var el = document.createElement("div"); el.className = "wa-menu"; el.id = "wa-menu";
    el.innerHTML = '<div class="sheet big"><div class="sh-h"><b>' + X.ctx.esc(title) + '</b><button type="button" class="ib" data-act="wa-close" aria-label="Fechar">' + ICON.x + "</button></div><div class=\"sh-b\">" + html + "</div></div>";
    document.body.appendChild(el);
    el.addEventListener("click", function (e) { if (e.target === el) closeMenu(); });
  }
  function groupInfo() {
    var c = X.ctx;
    X.people = null; closeMenu();
    people().then(function (ps) {
      var on = ps.filter(function (p) { return p.online; }).length;
      var media = (X.media || []).slice(0, 12);
      var gr = X.group || {};
      sheet("Informação do grupo", '<div class="gi-top"><div class="gi big"><img src="' + c.esc(gr.photo || "/membros/img/grupo.svg") + '" alt="">' + (X.admin ? '<button type="button" class="cam" data-act="wa-gphoto" aria-label="Mudar a foto do grupo">📷</button>' : "") + "</div><h3>" + c.esc(gr.name || "Comunidade") + "</h3><small>Grupo · " + ps.length + " participantes · " + on + " online</small><p>" + c.esc(gr.desc || "") + "</p>" +
        (X.admin ? '<button type="button" class="btn sm ghost" data-act="wa-gedit" style="margin-top:12px">✏️ Editar foto, nome e descrição</button>' : "") + "</div>" +
        (media.length ? '<div class="sh-t">Fotos</div><div class="gmed">' + media.map(function (m) { return '<button type="button" data-act="wa-img" data-src="' + c.esc(m.file) + '"><img src="' + c.esc(m.file) + '" alt="" loading="lazy"></button>'; }).join("") + "</div>" : "") +
        '<div class="sh-t">' + ps.length + " participantes</div>" + ps.map(function (p) {
          var can = canTouch(p);
          return '<' + (can ? 'button type="button" data-act="wa-person" data-id="' + p.id + '"' : "div") + ' class="pp">' + c.avatarHtml(p.avatar, p.name, "av") + (p.online ? '<i class="on"></i>' : "") + "<span>" + c.esc(p.me ? "Tu" : p.name) + "</span>" + (ROLE_TAG[p.role] ? '<em class="r-' + p.role + '">' + ROLE_TAG[p.role] + "</em>" : "") + (can ? '<b class="more">⋮</b>' : "") + "</" + (can ? "button" : "div") + ">";
        }).join("") +
        ((X.removed_list || []).length ? '<div class="sh-t">Removidos do grupo</div>' + X.removed_list.map(function (p) { return '<div class="pp">' + c.avatarHtml(p.avatar, p.name, "av") + "<span>" + c.esc(p.name) + '</span><button type="button" class="btn sm ghost" data-act="wa-readd" data-id="' + p.id + '">Adicionar de volta</button></div>'; }).join("") : "") +
        (X.manage ? '<p class="mut" style="font-size:13px">Para convidar pessoas da tua equipa (suporte, administradores) vai a Gestão → Equipa.</p>' : ""));
    }).catch(function (er) { c.toast(er.message, true); });
  }
  function editGroup() {
    var c = X.ctx, gr = X.group || {};
    closeMenu();
    sheet("Editar grupo", '<form id="wa-gf" style="padding:14px 20px"><div class="field"><label>Nome do grupo</label><input name="name" maxlength="60" value="' + c.esc(gr.name || "") + '"></div><div class="field"><label>Descrição</label><textarea name="desc" rows="4" maxlength="500">' + c.esc(gr.desc || "") + '</textarea></div>' +
      '<div class="field"><label>Foto do grupo</label><div class="gpre">' + ["a", "b", "c"].map(function (k) { var u = "/membros/img/grupo-" + k + ".svg"; var on = (gr.photo || "") === u || (k === "a" && /grupo\.svg$/.test(gr.photo || "")); return '<button type="button" data-act="wa-gpreset" data-u="' + u + '" class="' + (on ? "on" : "") + '" aria-label="Capa ' + k.toUpperCase() + '"><img src="' + u + '" alt=""></button>'; }).join("") + '<button type="button" data-act="wa-gphoto" class="up">📷<small>A tua foto</small></button></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn green" type="submit">Guardar</button></div></form>');
    document.getElementById("wa-gf").onsubmit = function (e) {
      e.preventDefault();
      c.api("chat_group", { name: e.target.name.value, desc: e.target.desc.value }).then(function (r) { X.group = r.group; groupHead(r.group); c.toast("Grupo atualizado"); closeMenu(); poll(false); }).catch(function (er) { c.toast(er.message, true); });
    };
  }
  function groupPhoto() {
    var c = X.ctx, inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      squareShrink(f, 640).then(function (blob) {
        return fetch("/api/m?a=chat_group_photo", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob, credentials: "same-origin" }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Não foi possível mudar a foto."); return j; }); });
      }).then(function (j) { X.group = Object.assign({}, X.group, { photo: j.photo }); groupHead(X.group); c.toast("Foto do grupo atualizada"); poll(false); groupInfo(); }).catch(function (er) { c.toast(er.message, true); });
    };
    inp.click();
  }
  // Corta ao centro em quadrado, como a foto de um grupo
  function squareShrink(file, size) {
    return new Promise(function (ok, bad) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var s0 = Math.min(img.naturalWidth, img.naturalHeight), k = Math.min(size, s0), cv = document.createElement("canvas");
        cv.width = cv.height = k;
        cv.getContext("2d").drawImage(img, (img.naturalWidth - s0) / 2, (img.naturalHeight - s0) / 2, s0, s0, 0, 0, k, k);
        URL.revokeObjectURL(u); cv.toBlob(function (b) { b ? ok(b) : bad(new Error("Não foi possível ler a foto.")); }, "image/jpeg", 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(u); bad(new Error("Escolhe uma imagem.")); };
      img.src = u;
    });
  }
  function myRank() { return RANK[X.me === "admin" ? "dono" : X.role] || 0; }
  function canTouch(p) { return X.admin && !p.me && p.role !== "dono" && (X.manage || p.role === "" || p.role === "grupo" || (RANK[p.role] || 0) < myRank()); }
  function personMenu(id) {
    var p = (X.people || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var c = X.ctx, opts = [];
    if (X.manage) {
      if (p.role !== "grupo") opts.push(["grupo", "👑 Tornar admin do grupo"]);
      if (p.role !== "suporte") opts.push(["suporte", "🛟 Tornar suporte"]);
      if (X.me === "admin" && p.role !== "admin") opts.push(["admin", "⭐ Tornar administrador"]);
      if (p.role) opts.push(["", "↩️ Tirar a função de " + ROLE_TAG[p.role].toLowerCase()]);
    } else if (p.role === "") opts.push(["grupo", "👑 Tornar admin do grupo"]);
    else if (p.role === "grupo") opts.push(["", "↩️ Remover como admin do grupo"]);
    closeMenu();
    sheet(p.name, '<div class="gi-top" style="padding:16px 20px 12px">' + c.avatarHtml(p.avatar, p.name, "av xl") + "<h3>" + c.esc(p.name) + "</h3><small>" + (ROLE_TAG[p.role] || "Participante") + "</small></div>" +
      opts.map(function (o) { return '<button type="button" class="row" data-act="wa-setrole" data-id="' + id + '" data-role="' + o[0] + '">' + o[1] + "</button>"; }).join("") +
      ((RANK[p.role] || 0) < myRank() ? '<button type="button" class="row red" data-act="wa-kick" data-id="' + id + '">🚫 Remover do grupo</button>' : ""));
  }
  function setRole(id, role) {
    var c = X.ctx; closeMenu();
    c.api("chat_role", { id: id, role: role }).then(function () { c.toast(role ? "Função atualizada" : "Função removida"); X.people = null; poll(false); groupInfo(); }).catch(function (er) { c.toast(er.message, true); });
  }
  function kick(id, back) {
    var c = X.ctx, p = (X.people || []).concat(X.removed_list || []).filter(function (x) { return x.id === id; })[0] || { name: "esta pessoa" };
    function go() { closeMenu(); c.api("chat_remove", { id: id, removed: !back }).then(function () { c.toast(back ? p.name + " voltou ao grupo" : p.name + " foi removido do grupo"); poll(false); groupInfo(); }).catch(function (er) { c.toast(er.message, true); }); }
    if (back) go(); else c.ask("Remover " + p.name + " do grupo? Deixa de ver e de enviar mensagens até alguém o adicionar de volta.", go, "Sim, remover");
  }
  function lightbox(src) {
    var el = document.createElement("div"); el.className = "wa-lb";
    el.innerHTML = '<button type="button" class="ib" aria-label="Fechar">' + ICON.x + '</button><img src="' + X.ctx.esc(src) + '" alt="">';
    el.onclick = function () { el.remove(); };
    document.body.appendChild(el);
  }
  function jump(id) {
    var el = document.querySelector('#wa-list [data-mid="' + id + '"]');
    if (!el) { X.ctx.toast("Essa mensagem é mais antiga. Carrega as mensagens anteriores.", true); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }

  function onClick(e) {
    if (!X) return;
    var t = e.target.closest("[data-act]"); if (!t || !t.dataset.act.startsWith("wa-")) { if (!e.target.closest("#wa-emo,[data-act=wa-emo-t]")) hide("#wa-emo"); return; }
    e.preventDefault(); e.stopPropagation();
    var a = t.dataset.act, id = Number(t.dataset.id) || 0, c = X.ctx;
    if (a === "wa-info") groupInfo();
    else if (a === "wa-menu") openMenu(id, t.closest(".m"));
    else if (a === "wa-do") doAction(t.dataset.do, id);
    else if (a === "wa-react") { closeMenu(); c.api("chat_react", { id: id, emoji: t.dataset.e }).then(function () { poll(false); }).catch(function (er) { c.toast(er.message, true); }); }
    else if (a === "wa-unquote") cancelQuote();
    else if (a === "wa-jump") jump(id);
    else if (a === "wa-pin-go") jump(Number(t.dataset.id));
    else if (a === "wa-bottom") { var b = $("#msgs"); b.scrollTo({ top: b.scrollHeight, behavior: "smooth" }); }
    else if (a === "wa-more") loadMore();
    else if (a === "wa-attach") pickImage();
    else if (a === "wa-emo-t") { var em = $("#wa-emo"); em.hidden = !em.hidden; }
    else if (a === "wa-emo") { var ta = $("#wat"), p = ta.selectionStart || ta.value.length; ta.value = ta.value.slice(0, p) + t.dataset.e + ta.value.slice(p); ta.focus(); ta.selectionStart = ta.selectionEnd = p + t.dataset.e.length; ta.dispatchEvent(new Event("input")); }
    else if (a === "wa-ment") { var ta2 = $("#wat"), pos = ta2.selectionStart, before = ta2.value.slice(0, pos).replace(/@([\p{L}]{0,20})$/u, "@" + t.dataset.n + " "); ta2.value = before + ta2.value.slice(pos); ta2.focus(); ta2.selectionStart = ta2.selectionEnd = before.length; hide("#wa-ment"); }
    else if (a === "wa-img") { closeMenu(); lightbox(t.dataset.src); }
    else if (a === "wa-play") playVoice(t);
    else if (a === "wa-rec-x") cancelRec();
    else if (a === "wa-rec-send") stopRec(true);
    else if (a === "wa-close") closeMenu();
    else if (a === "wa-person") personMenu(id);
    else if (a === "wa-gedit") editGroup();
    else if (a === "wa-gpreset") X.ctx.api("chat_group", { photo: t.dataset.u }).then(function (r) { X.group = r.group; groupHead(r.group); X.ctx.toast("Foto do grupo atualizada"); poll(false); editGroup(); }).catch(function (er) { X.ctx.toast(er.message, true); });
    else if (a === "wa-gphoto") groupPhoto();
    else if (a === "wa-gphoto-reset") X.ctx.api("chat_group", { photo: "" }).then(function (r) { X.group = r.group; groupHead(r.group); closeMenu(); X.ctx.toast("Foto original reposta"); poll(false); }).catch(function (er) { X.ctx.toast(er.message, true); });
    else if (a === "wa-setrole") setRole(id, t.dataset.role);
    else if (a === "wa-kick") kick(id, false);
    else if (a === "wa-readd") kick(id, true);
  }
  document.addEventListener("click", function (e) {
    if (!X) return;
    var t = e.target.closest("#wa-menu [data-act], .wa-menu [data-act]");
    if (t) onClick(e);
  });

  window.CDChat = { mount: mount, stop: stop };
})();
