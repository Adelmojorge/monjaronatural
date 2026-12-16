PROTOCOLO MONJARO NATURAL — VERSÃO ESTÁTICA INDEPENDENTE

Esta versão não utiliza Lovable, React, TanStack Router ou um processo de build.
É servida diretamente como HTML/CSS/JavaScript estático pela Vercel.

PUBLICAÇÃO NO GITHUB
1. Descompacte este ZIP.
2. Abra a pasta e selecione TODO o conteúdo interno (index.html, app.js, styles.css, vercel.json, ficheiros de pixel, favicon e assets/).
3. No repositório GitHub, escolha Add file > Upload files.
4. Arraste o conteúdo para a raiz do repositório.
5. Faça Commit changes.

VERCEL
- Framework Preset: Other
- Build Command: deixar vazio
- Output Directory: . (ponto)
- Install Command: deixar vazio

FUNCIONALIDADES
- VSL vertical (9:16) limpa, sem cabeçalho nem texto. Autoplay sem som com "O teu vídeo já começou / Clica para ouvir".
- Barra de progresso própria (rápida no início, lenta no fim), a barra real fica escondida.
- Memória no navegador: quem volta escolhe "Continuar a assistir" ou "Ver desde o início".
- Aos 17 minutos aparece o botão de compra e o resto da página de vendas. Quem já chegou aos 17 min vê a página completa sempre que volta.
- Pré-visualização para o dono: abrir a página com ?pv=1 mostra logo a página completa (fica memorizado nesse navegador).
- UTMs do URL são passadas para o link do checkout. Pixels de Facebook e UTMify preservados.

NOTAS IMPORTANTES
- O contador de espectadores é apenas um elemento visual dinâmico, não uma medição real.
- A secção usa as imagens fornecidas; confirme autorização de utilização e a veracidade das condições de garantia antes de publicar.
- Esta versão é uma reconstrução estática independente, não uma conversão automática do código-fonte original.
- Teste a reprodução do stream e o evento de conversão após publicar.

UPSELL / DOWNSELL (TSL)
- /upsell   -> Consulta presencial com a Dra. Sara: 15.000 Kz (valor normal 80.000 Kz)
- /downsell -> Acompanhamento de 21 dias pelo WhatsApp: 4.900 Kz
- /obrigado -> Página final para quem recusa o downsell
- Os links de checkout configuram-se no topo de tsl.js (LINKS).
