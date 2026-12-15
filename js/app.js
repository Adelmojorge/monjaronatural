// Controlo do player de vídeo (Bunny Stream via player.js) sem depender do React.
(function () {
  var CTA_SECONDS = 1020; // mostra o botão de compra aos 17 minutos
  var PLAYERJS_SRC = "https://assets.mediadelivery.net/playerjs/player-0.1.0.min.js";

  var ICON_PLAY = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"></path></svg>';
  var ICON_PAUSE = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="14" y="3" width="5" height="18" rx="1"></rect><rect x="5" y="3" width="5" height="18" rx="1"></rect></svg>';
  var ICON_VOL = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"></path><path d="M16 9a5 5 0 0 1 0 6"></path><path d="M19.364 18.364a9 9 0 0 0 0-12.728"></path></svg>';
  var ICON_MUTE = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"></path><line x1="22" x2="16" y1="9" y2="15"></line><line x1="16" x2="22" y1="9" y2="15"></line></svg>';

  function loadPlayerJs() {
    return new Promise(function (resolve, reject) {
      if (window.playerjs) return resolve();
      var s = document.createElement("script");
      s.src = PLAYERJS_SRC;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  }

  function init() {
    var box = document.querySelector(".expert-player");
    var iframe = box && box.querySelector("iframe");
    if (!iframe) return;

    var overlay = box.querySelector(".expert-player-overlay");
    var bigPlay = box.querySelector(".expert-player-play");
    var fill = box.querySelector(".expert-player-progress-fill");
    var ctaWrap = document.querySelector("main .mt-6.flex.justify-center");
    var ctaLink = ctaWrap && ctaWrap.querySelector("a");
    var checkoutUrl = ctaLink ? ctaLink.href : "#";

    var player = null, started = false, playing = false, muted = false, duration = 0, ctaShown = false;

    // Modal de pausa
    var modal = el("div", "expert-player-pause-modal");
    modal.innerHTML = '<div class="expert-player-pause-box"><h3 class="expert-player-pause-title">O vídeo está em pausa</h3>' +
      '<p class="expert-player-pause-text">Clique abaixo para continuar a assistir.</p>' +
      '<button type="button" class="expert-player-pause-btn">CONTINUAR VENDO</button></div>';
    modal.style.display = "none";
    box.appendChild(modal);

    // Controlos
    var controls = el("div", "expert-player-controls");
    var btnPlay = el("button", "expert-player-ctrl", ICON_PLAY);
    var btnMute = el("button", "expert-player-ctrl", ICON_VOL);
    btnPlay.type = btnMute.type = "button";
    controls.appendChild(btnPlay);
    controls.appendChild(btnMute);
    controls.style.display = "none";
    box.appendChild(controls);

    // Botão de compra dentro do player
    var playerCta = el("a", "expert-player-cta", "EU QUERO EMAGRECER");
    playerCta.href = checkoutUrl;
    playerCta.target = "_blank";
    playerCta.rel = "noopener noreferrer";
    playerCta.style.display = "none";
    box.appendChild(playerCta);

    function trackLead() { if (window.fbq) window.fbq("track", "Lead"); }
    playerCta.addEventListener("click", trackLead);
    if (ctaLink) ctaLink.addEventListener("click", trackLead);

    function play() { if (player) player.play(); }
    function toggle() {
      if (!player) return;
      player.getPaused(function (p) { p ? player.play() : player.pause(); });
    }
    function render() {
      btnPlay.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
      btnPlay.setAttribute("aria-label", playing ? "Pausar" : "Reproduzir");
      btnMute.innerHTML = muted ? ICON_MUTE : ICON_VOL;
      btnMute.setAttribute("aria-label", muted ? "Ativar som" : "Silenciar");
      controls.style.display = started ? "" : "none";
      if (bigPlay) bigPlay.style.display = started ? "none" : "";
    }
    function showCta() {
      if (ctaShown) return;
      ctaShown = true;
      playerCta.style.display = "";
      if (ctaWrap) ctaWrap.classList.remove("hidden");
    }

    if (bigPlay) bigPlay.addEventListener("click", play);
    if (overlay) overlay.addEventListener("click", function () { started ? toggle() : play(); });
    btnPlay.addEventListener("click", toggle);
    btnMute.addEventListener("click", function () {
      if (!player) return;
      muted ? player.unmute() : player.mute();
      muted = !muted;
      render();
    });
    modal.querySelector("button").addEventListener("click", play);

    loadPlayerJs().then(function () {
      player = new window.playerjs.Player(iframe);
      player.on("ready", function () {
        player.getMuted(function (m) { muted = !!m; render(); });
        player.getDuration(function (d) { duration = Number(d) || 0; });
        player.on("play", function () { started = true; playing = true; modal.style.display = "none"; render(); });
        player.on("pause", function () { playing = false; if (started) modal.style.display = ""; render(); });
        player.on("ended", function () { playing = false; modal.style.display = "none"; if (fill) fill.style.width = "100%"; render(); });
        player.on("timeupdate", function (t) {
          var sec = t && typeof t.seconds === "number" ? t.seconds : null;
          if (sec === null) return;
          var total = (t && t.duration) || duration;
          if (fill && total) fill.style.width = Math.min(100, (sec / total) * 100) + "%";
          if (sec >= CTA_SECONDS) showCta();
        });
      });
    }).catch(function () {
      // Se o player.js não carregar, devolve os controlos nativos do vídeo.
      if (overlay) overlay.style.display = "none";
      if (bigPlay) bigPlay.style.display = "none";
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
