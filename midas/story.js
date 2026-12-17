// Midas · história, marcos da jornada e placas de premiação (arte original em SVG)
(() => {
  "use strict";

  const COIN_INNER = "<defs>\n    <radialGradient id=\"cg-f\" cx=\"24\" cy=\"20\" r=\"44\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#FFF0BA\"/><stop offset=\".35\" stop-color=\"#E4B04A\"/><stop offset=\".75\" stop-color=\"#B07A1C\"/><stop offset=\"1\" stop-color=\"#7C5310\"/></radialGradient>\n    <linearGradient id=\"cg-r\" x1=\"10\" y1=\"8\" x2=\"54\" y2=\"58\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#FCE3A0\"/><stop offset=\".5\" stop-color=\"#A87418\"/><stop offset=\"1\" stop-color=\"#6E4A0E\"/></linearGradient>\n    <linearGradient id=\"cg-m\" x1=\"20\" y1=\"22\" x2=\"46\" y2=\"44\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#FFF6D2\"/><stop offset=\".5\" stop-color=\"#F0C25C\"/><stop offset=\"1\" stop-color=\"#B9831F\"/></linearGradient>\n  </defs>\n  <path d=\"M61.81 32.00 L61.77 35.35 L61.26 38.68 L60.43 41.95 L58.91 44.96 L57.35 47.93 L54.69 50.09 L52.71 52.71 L50.47 55.15 L47.57 56.78 L44.77 58.52 L41.48 59.09 L38.46 60.31 L35.24 60.71 L32.00 61.25 L28.71 61.20 L25.55 60.27 L22.32 59.65 L19.22 58.53 L15.99 57.48 L13.30 55.44 L11.19 52.81 L8.57 50.68 L7.19 47.59 L5.31 44.85 L4.56 41.60 L3.88 38.42 L2.67 35.31 L3.16 32.00 L3.38 28.78 L3.25 25.44 L4.23 22.28 L5.91 19.43 L6.89 16.22 L9.02 13.67 L11.05 11.05 L13.72 9.08 L16.00 6.54 L19.03 5.06 L22.04 3.52 L25.31 2.67 L28.70 2.69 L32.00 2.54 L35.27 3.00 L38.46 3.68 L41.53 4.76 L44.57 5.89 L47.52 7.29 L49.84 9.64 L52.66 11.34 L54.64 13.95 L56.56 16.57 L58.64 19.17 L59.73 22.30 L60.61 25.47 L61.41 28.69Z\" fill=\"url(#cg-f)\" stroke=\"url(#cg-r)\" stroke-width=\"2.2\"/>\n  <circle cx=\"32\" cy=\"32\" r=\"25.4\" fill=\"none\" stroke=\"#7C5310\" stroke-width=\".9\" opacity=\".55\"/>\n  <g fill=\"#8A5E12\" opacity=\".75\"><circle cx=\"54.60\" cy=\"32.00\" r=\"1.05\"/><circle cx=\"54.26\" cy=\"35.92\" r=\"1.05\"/><circle cx=\"53.24\" cy=\"39.73\" r=\"1.05\"/><circle cx=\"51.57\" cy=\"43.30\" r=\"1.05\"/><circle cx=\"49.31\" cy=\"46.53\" r=\"1.05\"/><circle cx=\"46.53\" cy=\"49.31\" r=\"1.05\"/><circle cx=\"43.30\" cy=\"51.57\" r=\"1.05\"/><circle cx=\"39.73\" cy=\"53.24\" r=\"1.05\"/><circle cx=\"35.92\" cy=\"54.26\" r=\"1.05\"/><circle cx=\"32.00\" cy=\"54.60\" r=\"1.05\"/><circle cx=\"28.08\" cy=\"54.26\" r=\"1.05\"/><circle cx=\"24.27\" cy=\"53.24\" r=\"1.05\"/><circle cx=\"20.70\" cy=\"51.57\" r=\"1.05\"/><circle cx=\"17.47\" cy=\"49.31\" r=\"1.05\"/><circle cx=\"14.69\" cy=\"46.53\" r=\"1.05\"/><circle cx=\"12.43\" cy=\"43.30\" r=\"1.05\"/><circle cx=\"10.76\" cy=\"39.73\" r=\"1.05\"/><circle cx=\"9.74\" cy=\"35.92\" r=\"1.05\"/><circle cx=\"9.40\" cy=\"32.00\" r=\"1.05\"/><circle cx=\"9.74\" cy=\"28.08\" r=\"1.05\"/><circle cx=\"10.76\" cy=\"24.27\" r=\"1.05\"/><circle cx=\"12.43\" cy=\"20.70\" r=\"1.05\"/><circle cx=\"14.69\" cy=\"17.47\" r=\"1.05\"/><circle cx=\"17.47\" cy=\"14.69\" r=\"1.05\"/><circle cx=\"20.70\" cy=\"12.43\" r=\"1.05\"/><circle cx=\"24.27\" cy=\"10.76\" r=\"1.05\"/><circle cx=\"28.08\" cy=\"9.74\" r=\"1.05\"/><circle cx=\"32.00\" cy=\"9.40\" r=\"1.05\"/><circle cx=\"35.92\" cy=\"9.74\" r=\"1.05\"/><circle cx=\"39.73\" cy=\"10.76\" r=\"1.05\"/><circle cx=\"43.30\" cy=\"12.43\" r=\"1.05\"/><circle cx=\"46.53\" cy=\"14.69\" r=\"1.05\"/><circle cx=\"49.31\" cy=\"17.47\" r=\"1.05\"/><circle cx=\"51.57\" cy=\"20.70\" r=\"1.05\"/><circle cx=\"53.24\" cy=\"24.27\" r=\"1.05\"/><circle cx=\"54.26\" cy=\"28.08\" r=\"1.05\"/></g>\n  <circle cx=\"32\" cy=\"32\" r=\"20.2\" fill=\"none\" stroke=\"#7C5310\" stroke-width=\".8\" opacity=\".45\"/>\n  <g fill=\"#5A3A08\"><circle cx=\"10.1\" cy=\"39.8\" r=\"1.1\" opacity=\"0.12\"/><circle cx=\"46.0\" cy=\"31.2\" r=\"1.1\" opacity=\"0.14\"/><circle cx=\"41.0\" cy=\"12.5\" r=\"2.2\" opacity=\"0.08\"/><circle cx=\"43.0\" cy=\"47.2\" r=\"0.6\" opacity=\"0.17\"/><circle cx=\"26.1\" cy=\"35.5\" r=\"0.6\" opacity=\"0.09\"/><circle cx=\"18.0\" cy=\"52.0\" r=\"0.9\" opacity=\"0.17\"/><circle cx=\"50.9\" cy=\"51.4\" r=\"1.2\" opacity=\"0.12\"/><circle cx=\"33.1\" cy=\"44.1\" r=\"0.8\" opacity=\"0.17\"/><circle cx=\"45.1\" cy=\"47.8\" r=\"0.7\" opacity=\"0.19\"/><circle cx=\"14.0\" cy=\"25.0\" r=\"1.6\" opacity=\"0.19\"/><circle cx=\"25.0\" cy=\"50.7\" r=\"1.5\" opacity=\"0.12\"/><circle cx=\"23.9\" cy=\"17.8\" r=\"0.7\" opacity=\"0.10\"/><circle cx=\"40.3\" cy=\"53.9\" r=\"0.9\" opacity=\"0.09\"/><circle cx=\"53.4\" cy=\"33.5\" r=\"1.2\" opacity=\"0.11\"/><circle cx=\"36.1\" cy=\"46.4\" r=\"1.3\" opacity=\"0.13\"/><circle cx=\"12.5\" cy=\"50.3\" r=\"0.7\" opacity=\"0.14\"/></g>\n  <path d=\"M19.5 43.5 h5.2 v-1.4 h-1.4 V27.6 L31.2 40.4 h1.6 L40.7 27.6 V42.1 h-1.4 v1.4 h8.4 v-1.4 h-1.6 V23.9 h1.6 v-1.4 h-6.2 L32 36.2 L24.6 22.5 h-6.3 v1.4 h1.6 v18.2 h-1.6 Z\" fill=\"#6E4A0E\" opacity=\".55\" transform=\"translate(.9 1.1)\"/>\n  <path d=\"M19.5 43.5 h5.2 v-1.4 h-1.4 V27.6 L31.2 40.4 h1.6 L40.7 27.6 V42.1 h-1.4 v1.4 h8.4 v-1.4 h-1.6 V23.9 h1.6 v-1.4 h-6.2 L32 36.2 L24.6 22.5 h-6.3 v1.4 h1.6 v18.2 h-1.6 Z\" fill=\"url(#cg-m)\" stroke=\"#8A5E12\" stroke-width=\".5\"/>\n  <path d=\"M15 20 C19 14 25 11 31 10.5\" fill=\"none\" stroke=\"#FFF7DC\" stroke-width=\"1.3\" stroke-linecap=\"round\" opacity=\".7\"/>\n";
  const MARK = (size = 64, id = "s") => `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${COIN_INNER.replace(/cg-/g, id + "-")}</svg>`;

  // ---------- Cenas da história (login) ----------
  const cypress = (x, y, h, c = "#14100B") => `<path d="M${x} ${y} C${x - h * .09} ${y - h * .35} ${x - h * .07} ${y - h * .8} ${x} ${y - h} C${x + h * .07} ${y - h * .8} ${x + h * .09} ${y - h * .35} ${x} ${y}Z" fill="${c}"/>`;
  const stars = (n, seed) => { let s = ""; let r = seed; for (let i = 0; i < n; i++) { r = (r * 9301 + 49297) % 233280; const x = (r / 233280) * 400; r = (r * 9301 + 49297) % 233280; const y = (r / 233280) * 260; r = (r * 9301 + 49297) % 233280; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(.4 + (r / 233280) * 1.1).toFixed(2)}" fill="#FFF3CF" opacity="${(.35 + (r / 233280) * .6).toFixed(2)}"/>`; } return s; };

  const SCENES = [
    {
      ch: "I · Frígia", t: "Há quase três mil anos, na Frígia, vivia um rei chamado Midas.", s: "Tinha um reino, um palácio e muito ouro. E queria sempre mais.",
      svg: `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="a1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B1430"/><stop offset=".55" stop-color="#7A3E1E"/><stop offset="1" stop-color="#E6A04A"/></linearGradient><radialGradient id="a1s" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".6" stop-color="#F2B54E"/><stop offset="1" stop-color="#F2B54E" stop-opacity="0"/></radialGradient></defs>
        <rect width="400" height="520" fill="url(#a1)"/>${stars(40, 7)}<circle cx="250" cy="330" r="120" fill="url(#a1s)" opacity=".85"/><circle cx="250" cy="330" r="46" fill="#FFE3A0"/>
        <path d="M0 360 C80 330 140 340 210 350 C280 360 340 330 400 340 V520 H0Z" fill="#3A2412"/>
        <path d="M120 352 v-40 h14 v-14 h8 v14 h22 v-26 h10 v-12 h8 v12 h10 v26 h22 v-14 h8 v14 h14 v40Z" fill="#20150C"/>
        <path d="M0 410 C90 380 170 395 250 405 C320 414 370 392 400 396 V520 H0Z" fill="#20150C"/>
        ${cypress(40, 420, 130)}${cypress(70, 425, 95)}${cypress(350, 430, 140)}${cypress(378, 432, 100)}
        <g fill="#E8B64A">${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="${200 + (i % 2) * 6}" cy="${470 - i * 7}" rx="26" ry="7"/>`).join("")}</g>
        <g fill="#FFE08A" opacity=".9">${[0, 1, 2].map((i) => `<ellipse cx="${246 + i * 4}" cy="${476 - i * 7}" rx="20" ry="5.5"/>`).join("")}</g></svg>`,
    },
    {
      ch: "II · O favor", t: "Uma noite, Midas acolheu Sileno, mestre do deus Dioniso, que andava perdido.", s: "Tratou-o como um rei durante dez dias. O deus, agradecido, ofereceu-lhe um desejo.",
      svg: `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="a2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#090A1C"/><stop offset="1" stop-color="#2A1B3A"/></linearGradient><radialGradient id="a2m" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF6DA" stop-opacity=".7"/><stop offset="1" stop-color="#FFF6DA" stop-opacity="0"/></radialGradient></defs>
        <rect width="400" height="520" fill="url(#a2)"/>${stars(90, 21)}<circle cx="300" cy="110" r="80" fill="url(#a2m)"/><circle cx="300" cy="110" r="30" fill="#FFF1CC"/><circle cx="312" cy="102" r="28" fill="#0C0D22"/>
        <path d="M0 400 C100 370 200 385 400 360 V520 H0Z" fill="#160F22"/>
        <g transform="translate(200 300)" fill="none" stroke="#F2C661" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <path d="M-46 -40 H46 C46 0 26 22 0 24 C-26 22 -46 0 -46 -40Z" fill="#F2C661" fill-opacity=".12"/>
          <path d="M0 24 V70 M-34 76 H34"/>
          <path d="M-30 -24 C-10 -16 10 -16 30 -24" opacity=".6"/>
        </g>
        <g fill="#B98AE8" opacity=".9">${[[120, 300], [132, 312], [108, 312], [120, 324], [144, 324], [96, 324], [132, 336], [108, 336], [120, 348]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</g>
        <path d="M120 290 C124 276 134 270 146 272" stroke="#6E8A3A" stroke-width="3" fill="none"/>${cypress(330, 420, 120, "#0E0A18")}${cypress(360, 425, 90, "#0E0A18")}</svg>`,
    },
    {
      ch: "III · O desejo", t: "Midas pediu: «Que tudo o que eu tocar se transforme em ouro.»", s: "E o desejo foi concedido.",
      svg: `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="a3" cx=".5" cy=".08" r="1"><stop offset="0" stop-color="#FFF1C2"/><stop offset=".25" stop-color="#D9A93F"/><stop offset=".6" stop-color="#4A3214"/><stop offset="1" stop-color="#1C1712"/></radialGradient></defs>
        <rect width="400" height="520" fill="url(#a3)"/>
        <g stroke="#FFE7A0" stroke-width="2" opacity=".35">${Array.from({ length: 18 }, (_, i) => { const a = (-80 + i * 9.5) * Math.PI / 180; return `<line x1="200" y1="30" x2="${(200 + Math.sin(a) * 600).toFixed(0)}" y2="${(30 + Math.cos(a) * 600).toFixed(0)}"/>`; }).join("")}</g>
        <g transform="translate(200 360)" fill="#1C1712">
          <path d="M-34 160 V40 C-34 30 -30 20 -24 14 L-24 -62 C-24 -72 -10 -72 -10 -62 L-10 0 L-8 -84 C-8 -95 8 -95 8 -84 L10 0 L12 -70 C12 -81 28 -81 28 -70 L26 6 L32 -40 C33 -50 48 -48 46 -38 L40 30 C38 60 30 90 34 160Z"/>
        </g></svg>`,
    },
    {
      ch: "IV · O primeiro toque", t: "O primeiro que tocou foi um ramo de carvalho.", s: "E diante dos seus olhos, o ramo transformou-se em ouro.",
      svg: `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="a4" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#4A3417"/><stop offset="1" stop-color="#140F0A"/></radialGradient>
        <linearGradient id="a4o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1BF"/><stop offset=".45" stop-color="#E4B04A"/><stop offset=".7" stop-color="#A9781C"/><stop offset=".85" stop-color="#6F7A35"/><stop offset="1" stop-color="#4E6A2E"/></linearGradient>
        <radialGradient id="a4g" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".8"/><stop offset="1" stop-color="#FFE9A8" stop-opacity="0"/></radialGradient></defs>
        <rect width="400" height="520" fill="url(#a4)"/>${stars(30, 33)}<circle class="scene-glow" cx="150" cy="170" r="150" fill="url(#a4g)"/>
        <g class="scene-oak">
          <path d="M120 140 C170 200 220 290 300 430" stroke="url(#a4o)" stroke-width="9" fill="none" stroke-linecap="round"/>
          ${[[150, 190, -30, 1.25], [190, 250, 160, 1.1], [205, 290, -20, 1.15], [240, 345, 165, 1], [255, 385, -15, .95], [140, 160, 150, 1.05]].map(([x, y, r, k]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="M0 0 C10 -8 24 -8 28 3 C38 0 44 11 39 18 C47 23 44 37 33 37 C31 48 15 50 10 40 C2 45 -8 38 -3 27 C-11 22 -8 8 0 0Z" fill="url(#a4o)" stroke="#6E4A0E" stroke-width="1"/>`).join("")}
          <circle cx="226" cy="318" r="10" fill="url(#a4o)"/><circle cx="268" cy="368" r="9" fill="url(#a4o)"/>
        </g>
        <g fill="#FFF6D6">${[[118, 132, 3], [100, 150, 1.6], [140, 118, 1.8], [96, 120, 1.2], [160, 140, 1.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}<path d="M118 112 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z"/></g></svg>`,
    },
    {
      ch: "V · O rio Pactolo", t: "Mas o ouro que não flui pesa. Midas lavou as mãos no rio Pactolo.", s: "Desde então, dizem, o rio corre sobre areias de ouro: riqueza que corre e se multiplica.",
      svg: `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="a5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A2A2E"/><stop offset=".5" stop-color="#3D5A4E"/><stop offset="1" stop-color="#C9A55A"/></linearGradient><linearGradient id="a5r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7DD8C"/><stop offset="1" stop-color="#B07F1E"/></linearGradient></defs>
        <rect width="400" height="520" fill="url(#a5)"/>
        <path d="M0 230 L70 150 L130 210 L200 120 L280 220 L340 170 L400 220 V300 H0Z" fill="#22322F"/>
        <path d="M0 280 C90 250 180 270 400 250 V520 H0Z" fill="#2B3B2C"/>
        <path d="M180 270 C150 320 260 340 210 390 C160 440 300 460 260 520 H120 C170 460 60 430 120 380 C170 340 110 310 150 270Z" fill="url(#a5r)"/>
        <g fill="#FFF6D6">${Array.from({ length: 26 }, (_, i) => `<circle cx="${(140 + ((i * 37) % 120)).toFixed(0)}" cy="${(290 + ((i * 53) % 220)).toFixed(0)}" r="${(1 + (i % 3) * .6).toFixed(1)}" opacity=".85"/>`).join("")}</g>
        ${cypress(50, 330, 120, "#16211D")}${cypress(78, 336, 90, "#16211D")}${cypress(340, 320, 130, "#16211D")}</svg>`,
    },
    {
      ch: "VI · A tua vez", t: "Hoje, cada venda é um toque.", s: "Entra no teu reino e transforma o teu trabalho em ouro.",
      svg: `<svg viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="a6" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#5A3E15"/><stop offset=".6" stop-color="#241B11"/><stop offset="1" stop-color="#140F0A"/></radialGradient><linearGradient id="a6g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF0B8"/><stop offset=".5" stop-color="#E2AE45"/><stop offset="1" stop-color="#9A6B12"/></linearGradient></defs>
        <rect width="400" height="520" fill="url(#a6)"/>${stars(50, 77)}
        <g transform="translate(200 200)" fill="url(#a6g)">${Array.from({ length: 9 }, (_, i) => { const a = (200 + i * 15) * Math.PI / 180; const x = Math.cos(a) * 90, y = Math.sin(a) * 90; const r = (a * 180 / Math.PI) + 90; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="9" ry="20" transform="rotate(${(r + 20).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/><ellipse cx="${(-x).toFixed(1)}" cy="${y.toFixed(1)}" rx="9" ry="20" transform="rotate(${(-r - 20).toFixed(0)} ${(-x).toFixed(1)} ${y.toFixed(1)})"/>`; }).join("")}</g>
        <g transform="translate(150 150) scale(1.5625)">${MARK(64, "sc6").replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "")}</g></svg>`,
    },
  ];

  // ---------- Marcos da jornada ----------
  const MILESTONES = [
    { id: "m100k", value: 100000, short: "100 mil", tag: "100k", name: "A Pulseira de Ouro", ch: "Capítulo I", story: "O primeiro brilho. Como a primeira pulseira de ouro que Midas pôs no pulso, esta é a prova de que o teu toque funciona. Cem mil kwanzas não são sorte: são o início da lenda." },
    { id: "m1m", value: 1000000, short: "1 milhão", tag: "1M", name: "A Placa do Primeiro Milhão", ch: "Capítulo II", story: "O toque desperta. Midas olhou para o ramo de carvalho a brilhar e percebeu que tinha um dom. Tu acabaste de transformar um milhão de kwanzas em ouro. Poucos chegam aqui." },
    { id: "m5m", value: 5000000, short: "5 milhões", tag: "5M", name: "O Ramo de Carvalho Dourado", ch: "Capítulo III", story: "Tudo o que tocas floresce. Cinco milhões: já não é um toque isolado, é um ramo inteiro de ouro. O teu reino está a crescer." },
    { id: "m10m", value: 10000000, short: "10 milhões", tag: "10M", name: "A Coroa da Frígia", ch: "Capítulo IV", story: "O reino reconhece o seu rei. Dez milhões de kwanzas. A coroa da Frígia é tua: lidera, ensina e multiplica." },
    { id: "m25m", value: 25000000, short: "25 milhões", tag: "25M", name: "As Areias do Pactolo", ch: "Capítulo V · Lenda", story: "O ouro que corre como um rio. Vinte e cinco milhões. Como o Pactolo, o teu ouro já não para: corre, multiplica-se e deixa marca por onde passa. És lenda." },
  ];

  function progress(total) {
    let prev = 0;
    for (let i = 0; i < MILESTONES.length; i++) {
      const m = MILESTONES[i];
      if (total < m.value) {
        const pct = Math.max(0, Math.min(1, (total - prev) / (m.value - prev)));
        return { next: m, index: i, pct, remaining: m.value - total, prev };
      }
      prev = m.value;
    }
    return { next: null, index: MILESTONES.length, pct: 1, remaining: 0, prev };
  }
  // posição global na régua (cada marco ocupa um troço igual)
  function trackPos(total) {
    const p = progress(total);
    return Math.min(1, (p.index + (p.next ? p.pct : 0)) / MILESTONES.length);
  }

  // ---------- Placas de premiação ----------
  const GOLD = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF2C4"/><stop offset=".3" stop-color="#E6B24A"/><stop offset=".55" stop-color="#B9831F"/><stop offset=".8" stop-color="#F2D27A"/><stop offset="1" stop-color="#8E5F10"/></linearGradient>`;
  const emblem = {
    m100k: (g) => `<g transform="translate(150 150)">
        <ellipse cx="0" cy="0" rx="78" ry="78" fill="none" stroke="url(#${g})" stroke-width="22"/>
        <ellipse cx="0" cy="0" rx="78" ry="78" fill="none" stroke="#7A520C" stroke-width="1.5" stroke-dasharray="6 7" opacity=".6"/>
        <ellipse cx="0" cy="0" rx="66" ry="66" fill="none" stroke="#FFF3CC" stroke-width="1.2" opacity=".6"/>
        <rect x="-38" y="58" width="76" height="34" rx="8" fill="url(#${g})" stroke="#7A520C" stroke-width="1.2"/>
        <text x="0" y="82" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="20" fill="#3A2708">100K</text></g>`,
    m1m: (g) => `<g transform="translate(150 150)">${Array.from({ length: 8 }, (_, i) => { const a = (205 + i * 16) * Math.PI / 180, x = Math.cos(a) * 70, y = Math.sin(a) * 70, r = (a * 180 / Math.PI) + 110; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="8" ry="18" fill="url(#${g})" transform="rotate(${r.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/><ellipse cx="${(-x).toFixed(1)}" cy="${y.toFixed(1)}" rx="8" ry="18" fill="url(#${g})" transform="rotate(${(-r).toFixed(0)} ${(-x).toFixed(1)} ${y.toFixed(1)})"/>`; }).join("")}
        <text x="0" y="22" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="66" fill="url(#${g})">1M</text></g>`,
    m5m: (g) => `<g transform="translate(150 152)"><path d="M-70 60 C-30 30 20 -10 70 -66" stroke="url(#${g})" stroke-width="7" fill="none" stroke-linecap="round"/>
        ${[[-44, 38, -30], [-14, 14, -40], [16, -12, -45], [44, -40, -50], [-30, 24, 140], [0, 0, 135], [30, -26, 130]].map(([x, y, r]) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0 C8 -6 18 -6 22 2 C30 0 34 8 30 14 C36 18 34 28 26 28 C24 36 12 38 8 30 C2 34 -6 28 -2 20 C-8 16 -6 6 0 0Z" fill="url(#${g})" stroke="#7A520C" stroke-width=".8"/>`).join("")}
        <circle cx="58" cy="-52" r="9" fill="url(#${g})"/><circle cx="-60" cy="52" r="7" fill="url(#${g})"/>
        <text x="0" y="104" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="30" fill="url(#${g})">5M</text></g>`,
    m10m: (g) => `<g transform="translate(150 160)"><path d="M-80 40 L-90 -40 L-45 0 L0 -70 L45 0 L90 -40 L80 40Z" fill="url(#${g})" stroke="#7A520C" stroke-width="1.5"/>
        <rect x="-82" y="40" width="164" height="26" rx="4" fill="url(#${g})" stroke="#7A520C" stroke-width="1.5"/>
        <circle cx="0" cy="-70" r="9" fill="#C2412D"/><circle cx="-90" cy="-40" r="7" fill="#1F8A4C"/><circle cx="90" cy="-40" r="7" fill="#1F8A4C"/>
        <circle cx="-40" cy="53" r="5" fill="#C2412D"/><circle cx="0" cy="53" r="6" fill="#2D6FB0"/><circle cx="40" cy="53" r="5" fill="#C2412D"/>
        <text x="0" y="104" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="30" fill="url(#${g})">10M</text></g>`,
    m25m: (g) => `<g transform="translate(150 150)"><circle r="86" fill="#1C1712" stroke="url(#${g})" stroke-width="8"/>
        ${[-30, -8, 14, 36].map((y, i) => `<path d="M-70 ${y} C-40 ${y - 14} -20 ${y + 14} 0 ${y} C20 ${y - 14} 40 ${y + 14} 70 ${y}" stroke="url(#${g})" stroke-width="${6 - i}" fill="none" stroke-linecap="round" opacity="${1 - i * .15}"/>`).join("")}
        ${Array.from({ length: 14 }, (_, i) => `<circle cx="${(-60 + (i * 47) % 120).toFixed(0)}" cy="${(-50 + (i * 29) % 100).toFixed(0)}" r="1.8" fill="#FFF3CC"/>`).join("")}
        <text x="0" y="74" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="24" fill="url(#${g})">25M</text></g>`,
  };

  function plaque(m, opts = {}) {
    const g = "pg" + m.id + (opts.uid || "");
    const owner = opts.owner ? String(opts.owner).replace(/[<>&"]/g, "").slice(0, 40) : "";
    const legend = m.id === "m25m";
    return `<svg class="plaque" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${m.name}">
      <defs>${GOLD(g)}
        <linearGradient id="${g}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${legend ? "#26324A" : "#2A2118"}"/><stop offset="1" stop-color="${legend ? "#0E1422" : "#120E0A"}"/></linearGradient>
        <pattern id="${g}mq" width="20" height="10" patternUnits="userSpaceOnUse"><path d="M0 9 H6 V3 H14 V7 H10 V5" fill="none" stroke="url(#${g})" stroke-width="1.3"/></pattern>
      </defs>
      <rect x="4" y="4" width="292" height="392" rx="22" fill="url(#${g}bg)"/>
      <rect x="4" y="4" width="292" height="392" rx="22" fill="none" stroke="url(#${g})" stroke-width="6"/>
      <rect x="18" y="18" width="264" height="364" rx="14" fill="none" stroke="url(#${g})" stroke-width="1.2" opacity=".7"/>
      <rect x="30" y="26" width="240" height="10" fill="url(#${g}mq)" opacity=".85"/>
      <rect x="30" y="364" width="240" height="10" fill="url(#${g}mq)" opacity=".85"/>
      ${emblem[m.id](g)}
      <text x="150" y="292" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="17" font-weight="700" fill="#F7E3A6" letter-spacing=".5">${m.name}</text>
      <text x="150" y="316" text-anchor="middle" font-family="Georgia, serif" font-size="13" fill="#CDBB8E">${m.value.toLocaleString("pt-PT").replace(/\s/g, ".")} Kz faturados</text>
      ${owner ? `<text x="150" y="338" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="12.5" fill="#E8D7A8">${owner}</text>` : ""}
      <text x="150" y="356" text-anchor="middle" font-family="Georgia, serif" font-size="10" fill="#A89670" letter-spacing="4">MIDAS</text>
    </svg>`;
  }

  window.MidasStory = { MARK, SCENES, MILESTONES, progress, trackPos, plaque };
})();
