// Midas · história, marcos da jornada e placas de premiação (arte original em SVG)
(() => {
  "use strict";

  const COIN_INNER = "<defs><radialGradient id=\"cg-tb\" cx=\"32\" cy=\"20\" r=\"46\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#5A3F12\"/><stop offset=\".55\" stop-color=\"#1E150A\"/><stop offset=\"1\" stop-color=\"#0B0805\"/></radialGradient></defs><rect width=\"64\" height=\"64\" rx=\"15\" fill=\"url(#cg-tb)\"/><rect x=\".75\" y=\".75\" width=\"62.5\" height=\"62.5\" rx=\"14.25\" fill=\"none\" stroke=\"#F2C35B\" stroke-opacity=\".28\" stroke-width=\"1.5\"/><g transform=\"translate(8.50 5) scale(0.235)\"><defs>\n<linearGradient id=\"cg-thg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#FFE9A6\"/><stop offset=\".45\" stop-color=\"#E9B23E\"/><stop offset=\"1\" stop-color=\"#9A6412\"/></linearGradient>\n<linearGradient id=\"cg-thp\" x1=\"60\" y1=\"150\" x2=\"140\" y2=\"240\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#F7CF6A\"/><stop offset=\".55\" stop-color=\"#C98C22\"/><stop offset=\"1\" stop-color=\"#6E4508\"/></linearGradient>\n<linearGradient id=\"cg-tgm\" x1=\"70\" y1=\"18\" x2=\"135\" y2=\"160\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#FFF8DC\"/><stop offset=\".35\" stop-color=\"#FFE08A\"/><stop offset=\".7\" stop-color=\"#F0B53A\"/><stop offset=\"1\" stop-color=\"#B9791A\"/></linearGradient>\n<radialGradient id=\"cg-tglow\" cx=\"100\" cy=\"85\" r=\"95\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#FFD66B\" stop-opacity=\".55\"/><stop offset=\".5\" stop-color=\"#E9A82A\" stop-opacity=\".18\"/><stop offset=\"1\" stop-color=\"#E9A82A\" stop-opacity=\"0\"/></radialGradient>\n</defs><circle cx=\"100\" cy=\"88\" r=\"95\" fill=\"url(#cg-tglow)\"/><g transform=\"translate(0 -6)\">\n<path d=\"M100 10 136 52 130 124 100 152 70 124 64 52Z\" fill=\"url(#cg-tgm)\"/>\n<path d=\"M100 10 117 54 100 66 83 54Z\" fill=\"#FFFBEA\" opacity=\".6\"/>\n<path d=\"M64 52 83 54 100 66 117 54 136 52\" fill=\"none\" stroke=\"#8A5A0E\" stroke-opacity=\".45\" stroke-width=\"1.2\"/>\n<path d=\"M83 54 70 124M117 54 130 124M100 66 100 152\" stroke=\"#8A5A0E\" stroke-opacity=\".28\" stroke-width=\"1.1\"/>\n<path d=\"M136 52 130 124 100 152 100 66 117 54Z\" fill=\"#7A4A08\" opacity=\".2\"/>\n<path d=\"M64 52 70 124 100 152 83 54Z\" fill=\"#fff\" opacity=\".14\"/>\n<path d=\"M100 10 136 52 130 124 100 152 70 124 64 52Z\" fill=\"none\" stroke=\"#5C3A06\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/>\n<path d=\"M85 104V78l7.5 12.5L100 76l7.5 14.5L115 78v26\" fill=\"none\" stroke=\"#3B2405\" stroke-width=\"5.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n</g><path d=\"M64 150C60 156 61 162 65 167C71 173 74 180 76 190L80 238H128C128 214 134 196 146 182C156 170 161 154 157 141\nC155 132 146 130 142 137C140 128 130 126 126 135C124 126 112 124 110 133C108 126 96 126 95 136C92 148 78 150 68 145C66 145 64 147 64 150Z\"\n fill=\"url(#cg-thp)\" stroke=\"#2A1904\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/>\n<path d=\"M142 137C143 146 141 154 137 160M126 135C127 145 125 154 121 161M110 133C111 143 109 153 105 160\" fill=\"none\" stroke=\"#5A3606\" stroke-opacity=\".75\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n<path d=\"M68 145C74 156 86 162 100 163\" fill=\"none\" stroke=\"#5A3606\" stroke-opacity=\".5\" stroke-width=\"1.8\" stroke-linecap=\"round\"/>\n<path d=\"M999 999M96 135C99 130 105 130 108 134M111 133C114 128 121 128 125 133M127 134C130 129 137 129 141 135M143 136C146 132 152 133 155 138\" fill=\"none\" stroke=\"#FFF1C2\" stroke-opacity=\".38\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>\n<path d=\"M62 166C55 152 58 138 68 128C75 121 82 116 88 117C94 119 94 126 90 131C84 138 80 147 82 160Z\" fill=\"url(#cg-thg)\" stroke=\"#2A1904\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/>\n<path d=\"M78 122C82 119 86 118 89 119.5\" fill=\"none\" stroke=\"#FFF6D6\" stroke-opacity=\".6\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>\n<path d=\"M72 112.8C74.5 112 77 112.6 78.5 114.4\" fill=\"none\" stroke=\"#5A3606\" stroke-opacity=\".0\" stroke-width=\"1.5\"/>\n<path d=\"M84 200C86 216 86 228 85 236\" fill=\"none\" stroke=\"#FFE7A0\" stroke-opacity=\".35\" stroke-width=\"3\" stroke-linecap=\"round\"/></g>";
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
