# monjaronatural

Página com VSL (vídeo no Bunny Stream) e botão de compra que aparece aos 17 minutos.

## Estrutura
- `index.html` – página (abrir a partir da raiz do repositório)
- `css/` – estilos
- `js/app.js` – controlo do player (play/pausa, som, progresso, botão de compra, evento Lead do Facebook)
- `js/fb-pixel.js`, `js/utmify-pixel.js` – pixels
- `images/` – favicon e imagem de partilha

## Configuração
- Minuto do botão de compra: `CTA_SECONDS` em `js/app.js`
- Link de checkout: atributo `href` do botão "EU QUERO EMAGRECER" no `index.html`
