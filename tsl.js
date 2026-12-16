(() => {
  "use strict";

  // ===================== LINKS (edita aqui) =====================
  const LINKS = {
    // Checkout da consulta presencial (15.000 Kz)
    upsell_checkout: "COLOCA_AQUI_O_LINK_DO_CHECKOUT_DO_UPSELL",
    // Checkout do acompanhamento de 21 dias pelo WhatsApp (4.900 Kz)
    downsell_checkout: "COLOCA_AQUI_O_LINK_DO_CHECKOUT_DO_DOWNSELL",
    // Para onde vai quem recusa o upsell
    upsell_decline: "/downsell",
    // Para onde vai quem recusa o downsell
    downsell_decline: "/obrigado"
  };
  // ==============================================================

  const qs = location.search.replace(/^\?/, "");
  const withQs = (url) => (!qs || !url || url.indexOf("COLOCA_AQUI") === 0) ? url : url + (url.includes("?") ? "&" : "?") + qs;

  document.querySelectorAll("[data-link]").forEach((a) => {
    const key = a.getAttribute("data-link");
    const url = LINKS[key];
    if (!url) return;
    a.href = withQs(url);
    if (/_checkout$/.test(key)) {
      a.target = "_self";
      a.addEventListener("click", (e) => {
        if (url.indexOf("COLOCA_AQUI") === 0) { e.preventDefault(); alert("Link de checkout ainda não configurado em tsl.js"); return; }
        try { if (typeof window.fbq === "function") window.fbq("track", "InitiateCheckout", { content_name: key }); } catch (_) {}
      });
    }
  });

  document.querySelectorAll("video[data-autoplay]").forEach((v) => {
    if (!("IntersectionObserver" in window)) { v.play().catch(() => {}); return; }
    new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
    }), { threshold: 0.35 }).observe(v);
  });

  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
