(() => {
  "use strict";

  // ===== Configuração =====
  const STREAM = "https://stream.mux.com/Ma02eTCrXfmBW02cKg1jPz5yI018aH901Dd6yKw6RC5oXL00.m3u8";
  const REVEAL_AFTER = 17 * 60;        // segundos de vídeo até mostrar a página de vendas
  const KEY = "mn_vsl_v2";             // chave de memória no navegador
  const RESUME_MIN = 10;               // só oferece "continuar" se já viu mais de 10 s

  const $ = (id) => document.getElementById(id);
  const video = $("video");
  const player = $("player");
  const bar = $("fakebar");
  const ovUnmute = $("ovUnmute");
  const ovPlay = $("ovPlay");
  const ovResume = $("ovResume");
  const ovError = $("ovError");
  const sales = $("sales");
  const sticky = $("stickyCta");

  // ===== Memória =====
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
  const save = (patch) => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(load(), patch))); } catch (_) {} };
  const state = load();

  let mode = "idle";          // "preview" (mudo, autoplay) | "watch" (com som, a contar)
  let revealed = false;
  let lastSaved = 0;

  // ===== Barra de progresso "VTurb": rápida no início, lenta no fim =====
  const K = 18;
  const curve = (x) => Math.log(1 + K * x) / Math.log(1 + K);
  function updateBar() {
    const d = video.duration;
    if (!isFinite(d) || d <= 0) return;
    const x = Math.min(1, Math.max(0, video.currentTime / d));
    bar.style.width = (curve(x) * 100).toFixed(2) + "%";
  }

  // ===== Revelar página de vendas =====
  function reveal(scroll) {
    if (revealed) return;
    revealed = true;
    save({ revealed: true });
    document.body.classList.add("revealed");
    sales.hidden = false;
    sticky.hidden = false;
    const sv = $("storyVideo");
    if (sv && "IntersectionObserver" in window) {
      new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { sv.play().catch(() => {}); } else { sv.pause(); }
      }), { threshold: 0.4 }).observe(sv);
    }
    // Vídeos dos blocos novos: tocam sem som quando aparecem; o botão liga o som (só um de cada vez)
    const vids = [...sales.querySelectorAll("video[data-autoplay]")];
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause();
      }), { threshold: 0.4 });
      vids.forEach((v) => io.observe(v));
    }
    sales.querySelectorAll(".vsound").forEach((b) => b.addEventListener("click", () => {
      const v = b.parentElement.querySelector("video");
      const turnOn = v.muted;
      vids.forEach((o) => { o.muted = true; const ob = o.parentElement.querySelector(".vsound"); if (ob) { ob.classList.remove("on"); ob.textContent = "🔊 Toca para ouvir"; } });
      if (sv) sv.muted = true;
      if (turnOn) { v.muted = false; v.currentTime = 0; v.play().catch(() => {}); b.classList.add("on"); b.textContent = "🔇 Tirar o som"; }
    }));
    if (scroll) setTimeout(() => {
      const top = sales.getBoundingClientRect().top + window.scrollY - window.innerHeight + 130;
      if (window.scrollY < top) window.scrollTo({ top, behavior: "smooth" });
    }, 300);
  }

  // CTA fixo: aparece quando o botão principal sai do ecrã
  const mainCta = document.querySelector(".sec-cta-main .cta");
  if ("IntersectionObserver" in window && mainCta) {
    new IntersectionObserver(([e]) => {
      const below = e.boundingClientRect.top < 0;
      sticky.classList.toggle("show", revealed && !e.isIntersecting && below);
    }).observe(mainCta);
  }

  // ===== Overlays =====
  function show(el) { [ovUnmute, ovPlay, ovResume].forEach((o) => { o.hidden = o !== el; }); }

  function startWatching(from) {
    mode = "watch";
    video.muted = false;
    if (typeof from === "number") { try { video.currentTime = from; } catch (_) {} }
    show(null);
    const p = video.play();
    if (p && p.catch) p.catch(() => show(ovPlay));
  }

  ovUnmute.addEventListener("click", () => startWatching(0));
  ovPlay.addEventListener("click", () => {
    if (mode !== "watch") return startWatching(0);
    show(null);
    video.play().catch(() => show(ovPlay));
  });
  $("btnContinue").addEventListener("click", () => startWatching(Number(load().pos) || 0));
  $("btnRestart").addEventListener("click", () => { save({ pos: 0 }); startWatching(0); });

  // Toque no vídeo = pausa
  video.addEventListener("click", () => {
    if (mode === "watch" && !video.paused) video.pause();
  });

  // ===== Eventos do vídeo =====
  video.addEventListener("timeupdate", () => {
    updateBar();
    if (mode !== "watch") return;
    const t = video.currentTime;
    if (t >= REVEAL_AFTER) reveal(true);
    const now = Date.now();
    if (now - lastSaved > 2000) { lastSaved = now; save({ pos: t }); }
  });
  video.addEventListener("loadedmetadata", updateBar);
  video.addEventListener("pause", () => {
    if (mode === "watch" && !video.ended) { save({ pos: video.currentTime }); show(ovPlay); }
  });
  video.addEventListener("play", () => { if (mode === "watch") show(null); });
  video.addEventListener("ended", () => {
    save({ pos: 0 });
    if (video.duration >= REVEAL_AFTER) reveal(false);
    show(ovPlay);
    mode = "idle";
  });
  const flush = () => { if (mode === "watch") save({ pos: video.currentTime }); };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

  // ===== Carregar stream =====
  function attach() {
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = STREAM;
    } else if (window.Hls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, startLevel: -1 });
      hls.loadSource(STREAM);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data && data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
          else ovError.hidden = false;
        }
      });
    } else {
      video.src = STREAM;
    }
  }

  // ===== Arranque =====
  const params = new URLSearchParams(location.search);
  if (params.get("pv") === "1") save({ revealed: true }); // pré-visualização para o dono da página
  if (load().revealed) reveal(false);

  attach();

  const savedPos = Number(state.pos) || 0;
  if (savedPos > RESUME_MIN) {
    // Já viu parte do vídeo: perguntar se quer continuar ou recomeçar
    video.preload = "auto";
    video.addEventListener("loadedmetadata", () => {
      try { video.currentTime = savedPos; } catch (_) {}
      updateBar();
    }, { once: true });
    show(ovResume);
  } else {
    // Primeira visita: autoplay mudo + "o teu vídeo já começou"
    mode = "preview";
    video.muted = true;
    video.setAttribute("muted", "");
    show(ovUnmute);
    const p = video.play();
    if (p && p.catch) p.catch(() => {
      ovUnmute.querySelector(".ov-title").textContent = "Assiste ao vídeo até ao final";
      ovUnmute.querySelector(".ov-sub").textContent = "Clica para assistir";
    });
  }

  // ===== Checkout: passa UTMs e regista o clique =====
  const qs = location.search.replace(/^\?/, "").split("&").filter((p) => p && !/^pv=/.test(p)).join("&");
  document.querySelectorAll(".js-checkout").forEach((a) => {
    if (qs) a.href += (a.href.includes("?") ? "&" : "?") + qs;
  });

  const y = $("year");
  if (y) y.textContent = new Date().getFullYear();
})();
