(() => {
  "use strict";
  const STREAM = "https://stream.mux.com/Ma02eTCrXfmBW02cKg1jPz5yI018aH901Dd6yKw6RC5oXL00.m3u8";
  const REVEAL_AFTER = 17 * 60;
  const STORAGE_KEY = "protocolo-monjaro-video-progress-v2";
  const video = document.getElementById("video");
  const offer = document.getElementById("offer");
  const soundPrompt = document.getElementById("soundPrompt");
  const resumePanel = document.getElementById("resumePanel");
  const progressFill = document.getElementById("progressFill");
  const progressTrack = document.getElementById("progressTrack");
  const soundToggle = document.getElementById("soundToggle");
  const soundIcon = document.getElementById("soundIcon");
  const soundText = document.getElementById("soundText");
  const playToggle = document.getElementById("playToggle");
  let watchedSeconds = 0;
  let lastTick = 0;
  let savedTime = 0;
  let hlsInstance = null;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById("deadline").textContent =
    tomorrow.toLocaleDateString("pt-PT", {day:"2-digit",month:"2-digit",year:"numeric"});
  document.getElementById("year").textContent = new Date().getFullYear();

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    savedTime = Number(saved.currentTime) || 0;
    watchedSeconds = Number(saved.watchedSeconds) || 0;
    if (watchedSeconds >= REVEAL_AFTER) offer.classList.remove("hidden");
  } catch (_) {}

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        currentTime: Number.isFinite(video.currentTime) ? video.currentTime : 0,
        watchedSeconds,
        savedAt: Date.now()
      }));
    } catch (_) {}
  }

  function updateProgress() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const percent = duration > 0 ? Math.min(100, (video.currentTime / duration) * 100) : 0;
    progressFill.style.width = percent + "%";
    progressTrack.setAttribute("aria-valuenow", String(Math.round(percent)));
  }

  function updateSoundButton() {
    soundIcon.textContent = video.muted ? "🔇" : "🔊";
    soundText.textContent = video.muted ? "Ativar som" : "Som ativo";
  }

  function revealOffer() {
    offer.classList.remove("hidden");
  }

  video.addEventListener("loadedmetadata", () => {
    if (savedTime > 3 && savedTime < video.duration - 2) {
      resumePanel.classList.remove("hidden");
      video.pause();
    } else {
      // Autoplay is attempted muted to comply with browser autoplay policies.
      video.play().catch(() => {
        soundPrompt.classList.remove("hidden");
      });
    }
    updateProgress();
  });

  video.addEventListener("timeupdate", updateProgress);
  video.addEventListener("play", () => {
    video.parentElement.classList.add("playing");
    lastTick = Date.now();
    playToggle.textContent = "Ⅱ";
  });
  video.addEventListener("pause", () => {
    video.parentElement.classList.remove("playing");
    lastTick = 0;
    playToggle.textContent = "▶";
    saveProgress();
  });
  video.addEventListener("ended", () => {
    lastTick = 0;
    saveProgress();
  });
  video.addEventListener("volumechange", updateSoundButton);
  window.addEventListener("pagehide", saveProgress);
  document.addEventListener("visibilitychange", () => {
    lastTick = (!document.hidden && !video.paused) ? Date.now() : 0;
    if (document.hidden) saveProgress();
  });

  setInterval(() => {
    const now = Date.now();
    if (!video.paused && !video.ended && !document.hidden && lastTick) {
      watchedSeconds += Math.min((now - lastTick) / 1000, 1.5);
      if (watchedSeconds >= REVEAL_AFTER) revealOffer();
    }
    lastTick = (!video.paused && !video.ended && !document.hidden) ? now : 0;
    saveProgress();
  }, 1000);

  async function activateSound() {
    video.muted = false;
    try { await video.play(); } catch (_) {}
  
  // Contador demonstrativo, identificado na interface como simulado.
  const viewerCount = document.getElementById("viewerCount");
  if (viewerCount) {
    let simulatedViews = 656;
    viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    setInterval(() => {
      simulatedViews = Math.ceil(simulatedViews * 1.01);
      viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    }, 20000);
  }

  updateSoundButton();
    soundPrompt.classList.add("hidden");
  }

  soundPrompt.addEventListener("click", activateSound);
  soundToggle.addEventListener("click", async () => {
    video.muted = !video.muted;
    try { await video.play(); } catch (_) {}
  
  // Contador demonstrativo, identificado na interface como simulado.
  const viewerCount = document.getElementById("viewerCount");
  if (viewerCount) {
    let simulatedViews = 656;
    viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    setInterval(() => {
      simulatedViews = Math.ceil(simulatedViews * 1.01);
      viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    }, 20000);
  }

  updateSoundButton();
    if (video.muted) soundPrompt.classList.remove("hidden");
    else soundPrompt.classList.add("hidden");
  });
  playToggle.addEventListener("click", async () => {
    if (video.paused) {
      try { await video.play(); } catch (_) {}
    } else video.pause();
  });
  video.addEventListener("click", async () => {
    if (video.muted) {
      video.muted = false;
      try { await video.play(); } catch (_) {}
    
  // Contador demonstrativo, identificado na interface como simulado.
  const viewerCount = document.getElementById("viewerCount");
  if (viewerCount) {
    let simulatedViews = 656;
    viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    setInterval(() => {
      simulatedViews = Math.ceil(simulatedViews * 1.01);
      viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    }, 20000);
  }

  updateSoundButton();
      soundPrompt.classList.add("hidden");
    } else if (video.paused) {
      try { await video.play(); } catch (_) {}
    }
  });

  document.getElementById("resumeButton").addEventListener("click", async () => {
    resumePanel.classList.add("hidden");
    if (savedTime > 0) video.currentTime = savedTime;
    try { await video.play(); } catch (_) {}
  });
  document.getElementById("restartButton").addEventListener("click", async () => {
    resumePanel.classList.add("hidden");
    video.currentTime = 0;
    watchedSeconds = 0;
    saveProgress();
    try { await video.play(); } catch (_) {}
  });

  // HLS: native support on Safari; hls.js elsewhere.
  if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = STREAM;
  } else if (window.Hls && Hls.isSupported()) {
    hlsInstance = new Hls({enableWorker:true});
    hlsInstance.loadSource(STREAM);
    hlsInstance.attachMedia(video);
    hlsInstance.on(Hls.Events.ERROR, (_event, data) => {
      if (data && data.fatal) {
        soundPrompt.classList.remove("hidden");
      }
    });
  } else {
    soundPrompt.classList.remove("hidden");
  }

  ["checkout", "videoCheckout"].forEach((id) => {
    const button = document.getElementById(id);
    if (button) button.addEventListener("click", () => {
      try { if (typeof window.fbq === "function") window.fbq("track", "Lead"); } catch (_) {}
    });
  });


  // Contador demonstrativo, identificado na interface como simulado.
  const viewerCount = document.getElementById("viewerCount");
  if (viewerCount) {
    let simulatedViews = 656;
    viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    setInterval(() => {
      simulatedViews = Math.ceil(simulatedViews * 1.01);
      viewerCount.textContent = simulatedViews.toLocaleString("pt-PT");
    }, 20000);
  }

  updateSoundButton();
  if (video.muted) soundPrompt.classList.remove("hidden");
  updateProgress();
})();
