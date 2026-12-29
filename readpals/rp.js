// ReadPals: contador do preço de lançamento, etapas, demo «tapa o desenho» e links do funil
(() => {
  // Data real do fim do preço de lançamento (hora de Luanda). Muda aqui quando mudares o preço.
  const END = new Date("2027-01-15T23:59:59+01:00").getTime();
  const pad = (n) => String(n).padStart(2, "0");
  const tick = () => {
    let s = Math.max(0, Math.floor((END - Date.now()) / 1000));
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    document.querySelectorAll("[data-clock]").forEach((el) => { el.textContent = d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}h ${pad(m)}m ${pad(s)}s`; });
    document.querySelectorAll("[data-timer]").forEach((t) => {
      t.querySelector("[data-d]").textContent = pad(d); t.querySelector("[data-h]").textContent = pad(h);
      t.querySelector("[data-m]").textContent = pad(m); t.querySelector("[data-s]").textContent = pad(s);
    });
  };
  if (document.querySelector("[data-clock],[data-timer]")) { tick(); setInterval(tick, 1000); }

  const path = document.getElementById("path");
  if (path) {
    const S = [["As vogais", "a e i o u", "#2F80ED"], ["P, T e L", "pato · lua", "#EC4899"], ["M, N e D", "mala · dado", "#16A34A"],
      ["B, V, F e S", "bola · sapo", "#F59E0B"], ["C, G, QU e J", "macaco · janela", "#8B5CF6"], ["R, Z, CE/CI, GE/GI", "rato · girafa", "#0EA5E9"],
      ["CH, LH, NH e H", "chuva · galinha", "#DC2626"], ["Sons nasais, Ç e S", "mãe · funje · casa", "#0D9488"], ["Encontros e finais", "prato · flor · mar", "#1E3A8A"]];
    path.innerHTML = S.map(([n, ex, c], i) => `<div class="stage"><span class="num" style="background:${c}">${i + 1}</span><span><b>${n}</b><small>${ex}</small></span></div>`).join("");
  }

  const btn = document.getElementById("cover"), rd = document.getElementById("reader");
  if (btn && rd) btn.addEventListener("click", () => {
    const on = rd.classList.toggle("covered");
    btn.textContent = on ? "Mostrar o desenho" : "Tapar o desenho";
  });

  // Upsell: o «não, obrigado» segue o caminho que a MidasPay indicou (?nao=...), senão vai para o downsell
  const qs = new URLSearchParams(location.search);
  document.querySelectorAll("[data-decline]").forEach((a) => {
    const nao = qs.get("nao");
    if (nao && nao.startsWith("/")) a.href = nao;
  });
})();
