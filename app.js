(() => {
  "use strict";
  const STREAM = "https://stream.mux.com/Ma02eTCrXfmBW02cKg1jPz5yI018aH901Dd6yKw6RC5oXL00.m3u8";
  const REVEAL_AFTER = 17 * 60;
  const video = document.getElementById("video");
  const offer = document.getElementById("offer");
  const hint = document.getElementById("videoHint");
  let playedSeconds = 0;
  let lastTick = 0;
  let lastCountdown = 240;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById("deadline").textContent =
    tomorrow.toLocaleDateString("pt-PT", {day:"2-digit",month:"2-digit",year:"numeric"});
  document.getElementById("year").textContent = new Date().getFullYear();

  function revealOffer() {
    offer.classList.remove("hidden");
    if (playedSeconds >= REVEAL_AFTER) {
      hint.textContent = "A oferta já está disponível abaixo do vídeo";
    }
  }

  function updateCountdown() {
    const remaining = Math.max(0, REVEAL_AFTER - Math.floor(playedSeconds));
    const mm = String(Math.floor(remaining / 60)).padStart(2,"0");
    const ss = String(remaining % 60).padStart(2,"0");
    document.getElementById("countdown").textContent = `${mm}:${ss}`;
  }

  video.addEventListener("play", () => {
    video.parentElement.classList.add("playing");
    lastTick = Date.now();
  });
  video.addEventListener("pause", () => {
    video.parentElement.classList.remove("playing");
    lastTick = 0;
  });
  video.addEventListener("ended", () => {
    video.parentElement.classList.remove("playing");
    lastTick = 0;
  });
  document.addEventListener("visibilitychange", () => {
    lastTick = (!document.hidden && !video.paused) ? Date.now() : 0;
  });

  setInterval(() => {
    const now = Date.now();
    if (!video.paused && !video.ended && !document.hidden && lastTick) {
      const elapsed = Math.min((now - lastTick) / 1000, 1.5);
      playedSeconds += elapsed;
      if (playedSeconds >= REVEAL_AFTER) revealOffer();
    }
    lastTick = (!video.paused && !video.ended && !document.hidden) ? now : 0;
    updateCountdown();
  }, 500);

  // HLS: native support on Safari; hls.js elsewhere.
  if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = STREAM;
  } else if (window.Hls && Hls.isSupported()) {
    const hls = new Hls({enableWorker:true});
    hls.loadSource(STREAM);
    hls.attachMedia(video);
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (data && data.fatal) {
        hint.textContent = "Não foi possível carregar o vídeo. Atualize a página ou tente novamente.";
        hint.style.opacity = "1";
      }
    });
  } else {
    hint.textContent = "Este navegador não suporta a reprodução deste vídeo.";
  }

  document.getElementById("checkout").addEventListener("click", () => {
    try {
      if (typeof window.fbq === "function") window.fbq("track", "Lead");
    } catch (_) {}
  });

  let viewers = 656;
  setInterval(() => {
    viewers = Math.max(600, Math.min(700, viewers + (Math.random() > .5 ? 1 : -1)));
    document.getElementById("viewers").textContent = viewers;
  }, 3000);
  updateCountdown();
})();
