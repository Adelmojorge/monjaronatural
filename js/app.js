// Comportamento da página (substitui o bundle React exportado do Lovable, que falhava ao arrancar).
// PROJETO ACADÉMICO: sem pixels, sem UTMify e sem link de checkout real.
(function () {
  var CTA_SECONDS = 1020; // botão de compra aparece aos 17 minutos
  var PLAYERJS_SRC = "https://assets.mediadelivery.net/playerjs/player-0.1.0.min.js";
  var COMMENTS = [{"name": "Ana Mendes", "text": "Boa noite doutora 🙌 estou aqui desde o início!", "likes": 12}, {"name": "Lucia Kiala", "text": "Eu comecei há 2 semanas e já perdi 5kg 😍", "likes": 34}, {"name": "Teresa Domingos", "text": "Nunca pensei que fosse tão simples, sem dieta mesmo", "likes": 21}, {"name": "Joana Cardoso", "text": "Minha irmã fez e emagreceu 11kg, estou impressionada", "likes": 47}, {"name": "Neusa Baptista", "text": "Doutora, funciona também depois dos 45 anos?", "likes": 8}, {"name": "Marta Sebastião", "text": "A barriga baixou muito, as minhas colegas notaram 😅", "likes": 29}, {"name": "Isabel Fernandes", "text": "Já tinha tentado de tudo… só isto resultou 🙏", "likes": 52}, {"name": "Cátia Miguel", "text": "Estou a assistir de Luanda, obrigada por partilhar!", "likes": 15}, {"name": "Rosa Ndala", "text": "Perdi 8kg em 3 semanas e sem passar fome", "likes": 63}, {"name": "Elsa Tavares", "text": "O melhor é que dá para fazer com o que temos em casa", "likes": 19}, {"name": "Domingas Paulo", "text": "As minhas roupas antigas voltaram a servir ❤️", "likes": 41}, {"name": "Sandra Lopes", "text": "Sigo à risca e a balança não mente 👏👏", "likes": 26}, {"name": "Vanessa Cruz", "text": "Doutora explica tão bem, dá vontade de começar hoje", "likes": 33}, {"name": "Helena Bumba", "text": "Retenção de líquidos acabou logo na primeira semana", "likes": 22}, {"name": "Paula Simão", "text": "Minha mãe também está fazendo e adorou 🥰", "likes": 17}, {"name": "Beatriz Costa", "text": "Melhor decisão que tomei este ano, sério mesmo", "likes": 38}, {"name": "Adelina Mateus", "text": "Já indiquei para todas as minhas amigas ✨", "likes": 44}, {"name": "Fátima Neto", "text": "Muita energia durante o dia, isso mudou tudo para mim", "likes": 11}];
  var BUYERS = [{"name": "Ana Mendes", "city": "Luanda"}, {"name": "Lucia Kiala", "city": "Benguela"}, {"name": "Teresa Domingos", "city": "Huíla"}, {"name": "Joana Cardoso", "city": "Lubango"}, {"name": "Neusa Baptista", "city": "Malanje"}, {"name": "Marta Sebastião", "city": "Cabinda"}, {"name": "Isabel Fernandes", "city": "Kuito"}, {"name": "Cátia Miguel", "city": "Uíge"}, {"name": "Rosa Ndala", "city": "Namibe"}, {"name": "Elsa Tavares", "city": "Soyo"}, {"name": "Domingas Paulo", "city": "Sumbe"}, {"name": "Sandra Lopes", "city": "Huambo"}, {"name": "Vanessa Cruz", "city": "Menongue"}, {"name": "Helena Bumba", "city": "Caxito"}, {"name": "Paula Simão", "city": "Luena"}, {"name": "Beatriz Costa", "city": "Ondjiva"}, {"name": "Adelina Mateus", "city": "Luanda"}, {"name": "Fátima Neto", "city": "Lobito"}, {"name": "Mariana Silva", "city": "Benguela"}, {"name": "Carla António", "city": "Huíla"}];
  var COLORS = ["bg-brand", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

  var SVG = function (cls, body, filled) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="' + (filled ? "currentColor" : "none") +
      '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="' + cls + '" aria-hidden="true">' + body + "</svg>";
  };
  var P_PLAY = '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"></path>';
  var P_PAUSE = '<rect x="14" y="3" width="5" height="18" rx="1"></rect><rect x="5" y="3" width="5" height="18" rx="1"></rect>';
  var P_SPK = '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"></path>';
  var P_VOL = P_SPK + '<path d="M16 9a5 5 0 0 1 0 6"></path><path d="M19.364 18.364a9 9 0 0 0 0-12.728"></path>';
  var P_MUTE = P_SPK + '<line x1="22" x2="16" y1="9" y2="15"></line><line x1="16" x2="22" y1="9" y2="15"></line>';
  var P_HEART = '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"></path>';
  var P_PIN = '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path><circle cx="12" cy="10" r="3"></circle>';
  var P_CHECK = '<circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path>';

  function esc(t) { var d = document.createElement("div"); d.textContent = t; return d.innerHTML; }
  function mmss(s) { return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }
  // barra de progresso "acelerada" do original
  function fakeProgress(sec) { var t = .6 * (1 - Math.exp(-sec / 40)) + .37 * (1 - Math.exp(-sec / 420)); return Math.min(99, t * 100); }

  var ctaShown = false, onCta = [];
  function showCta() { if (ctaShown) return; ctaShown = true; onCta.forEach(function (f) { f(); }); }

  // Links de checkout desativados (projeto académico)
  function disableCheckout(a) {
    a.setAttribute("href", "#");
    a.removeAttribute("target");
    a.addEventListener("click", function (e) { e.preventDefault(); });
  }

  function initHeader() {
    var strongs = document.querySelectorAll("header p strong");
    if (strongs.length >= 2) {
      var d = new Date(); d.setDate(d.getDate() + 1);
      strongs[1].textContent = d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
    }
  }

  function initCounters() {
    var spans = document.querySelectorAll("main .mt-4.flex.flex-col span.text-brand");
    var timer = spans[0], viewers = spans[1];
    var left = 240, count = 656;
    if (timer) setInterval(function () { left = left > 0 ? left - 1 : 240; timer.textContent = mmss(left); }, 1000);
    if (viewers) setInterval(function () {
      count = Math.max(600, Math.min(700, count + (Math.random() > .5 ? 1 : -1)));
      viewers.textContent = count;
    }, 3000);
  }

  function initComments() {
    var list = document.querySelector("section .max-h-80");
    if (!list) return;
    var shown = COMMENTS.slice(0, 4), next = 4;
    function render() {
      list.innerHTML = shown.map(function (c, i) {
        return '<div class="flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2 duration-500">' +
          '<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-brand-foreground ' + COLORS[i % COLORS.length] + '" aria-hidden="true">' + esc(c.name.charAt(0)) + "</div>" +
          '<div class="min-w-0"><p class="text-xs font-bold text-foreground">' + esc(c.name) + "</p>" +
          '<p class="text-sm text-foreground/80">' + esc(c.text) + "</p>" +
          '<p class="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">' + SVG("h-3 w-3 text-brand", P_HEART) + c.likes + "</p></div></div>";
      }).join("");
      list.scrollTop = list.scrollHeight;
    }
    setInterval(function () {
      shown = shown.slice(-11).concat([COMMENTS[next % COMMENTS.length]]);
      next++;
      render();
    }, 4500);
  }

  function initNotifications() {
    var box = document.createElement("div");
    box.className = "pointer-events-none fixed left-4 z-50 flex flex-col gap-2 sm:left-6";
    box.style.bottom = "64px"; // acima da faixa do projeto académico
    document.body.appendChild(box);
    var items = [], idx = 0;
    function when() { return "há " + (Math.floor(Math.random() * 55) + 5) + " segundos"; }
    function push() {
      var b = BUYERS[idx % BUYERS.length]; idx++;
      items = items.slice(-2).concat([{ name: b.name, city: b.city, time: when() }]);
      box.innerHTML = items.map(function (e, i) {
        return '<div class="animate-in slide-in-from-left-full fade-in duration-500 pointer-events-auto flex max-w-[16rem] items-center gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur-sm sm:max-w-[18rem]">' +
          '<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-brand-foreground ' + COLORS[i % COLORS.length] + '" aria-hidden="true">' + esc(e.name.charAt(0)) + "</div>" +
          '<div class="min-w-0"><p class="text-xs font-bold text-foreground">' + esc(e.name) + "</p>" +
          '<p class="flex items-center gap-1 text-[11px] text-muted-foreground">' + SVG("h-3 w-3", P_PIN) + esc(e.city) + "</p>" +
          '<p class="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-green-600">' + SVG("h-3 w-3", P_CHECK) + "Acabou de adquirir o protocolo</p>" +
          '<p class="text-[10px] text-muted-foreground">' + e.time + "</p></div></div>";
      }).join("");
    }
    onCta.push(function () { push(); setInterval(push, 4200); });
  }

  function loadPlayerJs() {
    return new Promise(function (resolve, reject) {
      if (window.playerjs) return resolve();
      var s = document.createElement("script");
      s.src = PLAYERJS_SRC; s.async = true; s.onload = function () { resolve(); }; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function initPlayer() {
    var box = document.querySelector(".expert-player");
    var iframe = box && box.querySelector("iframe");
    if (!iframe) return;
    var overlay = box.querySelector(".expert-player-overlay");
    var bigPlay = box.querySelector(".expert-player-play");
    var fill = box.querySelector(".expert-player-progress-fill");
    var ctaWrap = document.querySelector("main .mt-6.flex.justify-center");
    var player = null, started = false, playing = false, everPlayed = false, muted = false;

    var modal = document.createElement("div");
    modal.className = "expert-player-pause-modal";
    modal.innerHTML = '<div class="expert-player-pause-box"><h3 class="expert-player-pause-title">ATENÇÃO! CONTINUE VENDO O VÍDEO PARA CONTINUAR A APRESENTAÇÃO.</h3>' +
      '<p class="expert-player-pause-text">Este vídeo pode sair do ar a qualquer momento.</p>' +
      '<button type="button" class="expert-player-pause-btn">CONTINUAR VENDO</button></div>';
    modal.style.display = "none";
    box.appendChild(modal);

    var controls = document.createElement("div");
    controls.className = "expert-player-controls";
    var btnPlay = document.createElement("button"), btnMute = document.createElement("button");
    btnPlay.type = btnMute.type = "button";
    btnPlay.className = btnMute.className = "expert-player-ctrl";
    controls.appendChild(btnPlay); controls.appendChild(btnMute);
    controls.style.display = "none";
    box.appendChild(controls);

    var playerCta = document.createElement("a");
    playerCta.className = "expert-player-cta";
    playerCta.textContent = "EU QUERO EMAGRECER";
    disableCheckout(playerCta);
    playerCta.style.display = "none";
    box.appendChild(playerCta);

    onCta.push(function () {
      playerCta.style.display = "";
      if (ctaWrap) ctaWrap.classList.remove("hidden");
    });

    function render() {
      btnPlay.innerHTML = SVG("", playing ? P_PAUSE : P_PLAY, true).replace('width="24" height="24"', 'width="20" height="20"');
      btnPlay.setAttribute("aria-label", playing ? "Pausar" : "Reproduzir");
      btnMute.innerHTML = SVG("", muted ? P_MUTE : P_VOL).replace('width="24" height="24"', 'width="20" height="20"');
      btnMute.setAttribute("aria-label", muted ? "Ativar som" : "Silenciar");
      controls.style.display = started ? "" : "none";
      if (bigPlay) bigPlay.style.display = started ? "none" : "";
    }
    function play() { if (player) player.play(); }
    function toggle() { if (player) player.getPaused(function (p) { p ? player.play() : player.pause(); }); }

    if (bigPlay) bigPlay.addEventListener("click", play);
    if (overlay) overlay.addEventListener("click", function () { started ? toggle() : play(); });
    btnPlay.addEventListener("click", toggle);
    btnMute.addEventListener("click", function () {
      if (!player) return;
      muted ? player.unmute() : player.mute(); muted = !muted; render();
    });
    modal.querySelector("button").addEventListener("click", play);

    loadPlayerJs().then(function () {
      player = new window.playerjs.Player(iframe);
      player.on("ready", function () {
        player.getMuted(function (m) { muted = !!m; render(); });
        player.on("play", function () { everPlayed = started = playing = true; modal.style.display = "none"; render(); });
        player.on("pause", function () { playing = false; if (everPlayed) modal.style.display = ""; render(); });
        player.on("ended", function () { playing = false; modal.style.display = "none"; if (fill) fill.style.width = "100%"; render(); });
        player.on("timeupdate", function (t) {
          var sec = t && typeof t.seconds === "number" ? t.seconds : null;
          if (sec === null) return;
          if (fill) fill.style.width = fakeProgress(sec) + "%";
          if (sec >= CTA_SECONDS) showCta();
        });
      });
    }).catch(function () {
      if (overlay) overlay.style.display = "none";
      if (bigPlay) bigPlay.style.display = "none";
    });
  }

  function init() {
    document.querySelectorAll("main .mt-6.flex.justify-center a").forEach(disableCheckout);
    initHeader(); initCounters(); initComments(); initNotifications(); initPlayer();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
