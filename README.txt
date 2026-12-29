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
- Os botões já apontam para os checkouts da Midas: /c/consulta e /c/acompanhamento (tsl.js, LINKS).


MIDAS · PLATAFORMA DE VENDAS
- Painel: /midas   ·   Checkouts: /c/<endereço> (ex.: /c/protocolo, /c/consulta, /c/acompanhamento)
- Código: api/ (funções da Vercel) + midas/ (painel, checkout, logótipo, banners)
- Pagamento manual por referência (Entidade/Referência em Definições). O cliente envia o comprovativo,
  tu recebes e-mail "Venda realizada" e confirmas no painel; o cliente recebe o link de acesso por e-mail.

CONFIGURAÇÃO (uma vez) · base de dados SUPABASE
1. Base de dados (escolhe UMA das opções):
   a) Mais simples: Vercel > projeto > Storage (ou Integrations) > Supabase > Create/Connect.
      A Vercel cria o projeto Supabase e a variável POSTGRES_URL sozinha.
   b) Projeto Supabase que já tens: Supabase > botão "Connect" > "Transaction pooler" (porta 6543) >
      copia o URI, troca [YOUR-PASSWORD] pela palavra-passe da base de dados e cola-o na Vercel como DATABASE_URL.
   As tabelas e os 3 produtos do funil são criados sozinhos no primeiro acesso, com RLS ligado
   (a API pública do Supabase não consegue ler os pedidos).
2. Vercel > Settings > Environment Variables:
   ADMIN_PASSWORD   = a palavra-passe do painel (escolhe uma forte)
   RESEND_API_KEY   = chave de https://resend.com (grátis até 3.000 e-mails/mês)
   EMAIL_FROM       = (opcional) ex.: Midas <vendas@teudominio.com>, depois de verificares o domínio no Resend.
                      Sem domínio verificado, o Resend só entrega e-mails ao endereço da tua conta Resend
                      (chega para as notificações de venda, mas não para os e-mails de acesso aos clientes).
   NOTIFY_EMAIL     = (opcional) o teu e-mail; também se define no painel em Definições.
3. Deployments > Redeploy.
4. Entra em /midas, define o preço do Protocolo em Produtos e o teu e-mail em Definições.

TESTE LOCAL
  npm i --no-save @electric-sql/pglite
  MIDAS_TEST_PGLITE=1 ADMIN_PASSWORD=teste node dev/server.mjs
  (ou com um Postgres real: DATABASE_URL=postgres://... ADMIN_PASSWORD=teste node dev/server.mjs)   ->  http://localhost:8790/midas


MIDASPAY · RASTREAMENTO (Meta)
- Painel > Rastreamento: ID do pixel, token da API de Conversões, conta de anúncios + token ads_read e câmbio.
- Eventos: PageView/ViewContent (VSL, upsell, downsell), InitiateCheckout, GerouReferencia, AddPaymentInfo (comprovativo),
  Purchase (só pelo servidor, quando confirmas o pagamento). Navegador e servidor usam o mesmo event_id (deduplicação).
- Espelhamento de UTMs: midas/t.js guarda as UTMs, o fbclid e o _fbc (30 dias) e acrescenta-os a todos os links do funil.
- Padrão de UTMs para os anúncios (Parâmetros de URL):
  utm_source=FB&utm_campaign={{campaign.name}}|{{campaign.id}}&utm_medium={{adset.name}}|{{adset.id}}&utm_content={{ad.name}}|{{ad.id}}&utm_term={{placement}}
- Painel > Campanhas: gasto, visitas, checkout, pedidos, pagas, faturação, custo por venda e ROAS por campanha, conjunto e anúncio.

======================================================================
MIDASPAY · PLATAFORMA DE VENDAS DE INFOPRODUTOS (multi-produtor)
======================================================================
Páginas
- /pay ............ página da MidasPay (apresentação, taxas, criar conta)
- /midas .......... painel (produtores e administração). /midas?criar=1 abre o registo
- /mercado ........ mercado de afiliados (produtos marcados "No mercado")
- /aluno .......... área do aluno: todas as compras e o leitor de aulas
- /c/<slug> ....... checkout de cada produto (cupões: ?cupom=CODIGO)
- /afiliados?p=ID . inscrição de afiliados de um produtor (sem ?p = conta-dona)

Contas
- A conta-dona (id 1) é a administração da MidasPay. Entra como antes: só a palavra-passe
  (ou o e-mail de notificações + palavra-passe). Vê a área "Plataforma".
- Os produtores criam conta com e-mail e palavra-passe e só veem os seus dados.

Dinheiro
- É a MidasPay que recebe os pagamentos (referência da plataforma ou ProxyPay).
- Cada venda: líquido do produtor = total − taxa MidasPay − comissão do afiliado.
- O saldo fica disponível ao fim de N dias (Plataforma → Taxas e pagamentos).
- Produtores e afiliados pedem levantamentos para o IBAN; a administração marca como pagos.

Pagamentos automáticos (opcional, ProxyPay / EMIS)
- Na Vercel: PROXYPAY_API_KEY, PROXYPAY_ENTITY (e PROXYPAY_SANDBOX=1 para testes).
- Callback na ProxyPay: https://<domínio>/api/p?a=proxypay
- Sem estas variáveis, o fluxo continua manual (comprovativo + confirmação).

======================================================================
DOMÍNIOS
======================================================================
- https://usemidaspay.online ............ MidasPay (página inicial, /midas, /mercado, /aluno, /q/<quiz>, /c/<checkout>, /termos, /privacidade)
- https://www.usemidaspay.online ........ redireciona para usemidaspay.online
- https://monjaronatural.vercel.app ..... só o funil Monjaro (/, /upsell, /downsell, /obrigado, /c/protocolo, /c/consulta, /c/acompanhamento)
  Qualquer página da plataforma aberta neste domínio passa para usemidaspay.online.
- A página do funil é vsl.html e a da MidasPay é pay.html: a raiz de cada domínio está definida em vercel.json (rewrites).
- DNS na Hostinger: A @ -> 216.198.79.1 · CNAME www -> 32dcd0813aef8d41.vercel-dns-017.com
- Callback da ProxyPay/EMIS: https://usemidaspay.online/api/p?a=proxypay

QUIZ
- Painel > Quiz: midas/quiz-builder.js · página pública /q/<slug>: midas/quiz.js · API: api/_lib/quiz.js (tabelas quizzes e quiz_sessions)
