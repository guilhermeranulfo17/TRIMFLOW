import { expect, test, type Page } from '@playwright/test';
import { noBanco } from './banco';
import { cadastrar, emailUnico, entrar, SENHA_SEED, semRolagemHorizontal } from './helpers';

/*
 * Landing completa em `/` (§95): cabeçalho fixo, topo, para quem é, rotina, demonstração (o
 * "Buffet Exemplo" com os passos reais do link público, rodando no navegador), resultado (o
 * pedido como chega para o dono), como funciona, recursos, painel por dentro, um preço só (do
 * banco) com o que inclui, dúvidas e o botão final para o cadastro. A página não toca no Auth e a
 * origem do anúncio vai para empresas.origem_cadastro.
 */

const normal = (s: string) => s.replace(/ /g, ' ');
/** Requisições que a demonstração NÃO pode fazer: tudo o que não é leitura nem contagem. */
const ehEnvio = (metodo: string, url: string) =>
  metodo !== 'GET' && !url.includes('/api/landing/contar') && !url.includes('/api/prospeccao/');

async function irParaDemonstracao(page: Page) {
  await page.goto('/');
  await page.getByTestId('ir-para-demonstracao').click();
  await expect(page).toHaveURL(/#demonstracao$/);
  await expect(page.getByTestId('demonstracao')).toBeInViewport();
}

test('é a landing (sem redirecionar), com todas as seções, e não chama o Auth', async ({
  page,
}) => {
  const auth: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/auth/v1')) auth.push(r.url());
  });
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Seu cliente monta o orçamento sozinho.',
  );
  // o convite do topo leva a "Como funciona"
  await expect(page.getByTestId('ver-como-funciona')).toHaveText(
    'Feche mais eventos, aumente seu faturamento e trabalhe menos',
  );
  await expect(page.getByTestId('ver-como-funciona')).toHaveAttribute('href', '#como-funciona');
  await expect(page.getByRole('link', { name: 'Montar um orçamento de exemplo' })).toHaveAttribute(
    'href',
    '#demonstracao',
  );
  // topo, diagnóstico (quiz), para quem, rotina, demonstração, resultado, como funciona,
  // recursos, painel, preço, dúvidas e chamada final
  await expect(page.locator('main > section')).toHaveCount(12);
  for (const titulo of [
    'Onde o seu buffet está perdendo festas?',
    'Você conhece essa rotina.',
    'É assim que o pedido chega pra você.',
    'Do cadastro ao primeiro pedido.',
    'Do primeiro contato à festa.',
    'Seu dia em uma tela.',
    'Perguntas de quem está começando.',
    'Agora com a sua marca.',
  ]) {
    await expect(page.getByRole('heading', { name: titulo, level: 2 })).toBeVisible();
  }
  // o cabeçalho fica fixo e leva às seções que existem
  const cabecalho = page.locator('header').first();
  await expect(cabecalho.getByTestId('cabecalho-testar')).toHaveAttribute('href', '/cadastro');
  await page.mouse.wheel(0, 3000);
  await expect(cabecalho.getByTestId('cabecalho-testar')).toBeInViewport();
  await page.waitForLoadState('networkidle');
  expect(auth).toEqual([]);
  expect(await semRolagemHorizontal(page)).toBe(true);
});

test('quiz logo abaixo do topo: cinco perguntas, voltar, contato para ver o diagnóstico e refazer', async ({
  page,
}) => {
  const envios: string[] = [];
  page.on('request', (r) => {
    if (ehEnvio(r.method(), r.url())) envios.push(new URL(r.url()).pathname);
  });
  // um número por execução (celular e desktop rodam juntos)
  const numero = `9${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const whatsapp = `(34) ${numero.slice(0, 5)}-${numero.slice(5)}`;
  const e164 = `+5534${numero}`;
  await noBanco((sql) => sql`delete from publico.tentativas where acao = 'diagnostico'`);

  await page.goto('/');
  // é a seção que vem logo depois do topo
  await expect(page.locator('main > section').nth(1)).toHaveAttribute('id', 'diagnostico');
  const quiz = page.getByTestId('quiz');
  await expect(quiz).toContainText('Pergunta 1 de 5');
  await expect(quiz.getByTestId('quiz-voltar')).toHaveCount(0);

  // responde a 1ª, volta e a escolha continua marcada
  await quiz.getByRole('radio', { name: 'Mais de 60' }).click();
  await expect(quiz).toContainText('Pergunta 2 de 5');
  await quiz.getByTestId('quiz-voltar').click();
  await expect(quiz).toContainText('Pergunta 1 de 5');
  await expect(quiz.getByRole('radio', { name: 'Mais de 60' })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // tudo na pior situação; o diagnóstico só abre com nome e WhatsApp
  for (let i = 0; i < 5; i++) {
    await expect(quiz).toContainText(`Pergunta ${i + 1} de 5`);
    await quiz.getByTestId('quiz-opcao').nth(3).click();
  }
  const contato = quiz.getByTestId('quiz-contato');
  await expect(contato.getByRole('heading', { name: 'Seu diagnóstico está pronto' })).toBeFocused();
  await expect(quiz.getByTestId('quiz-resultado')).toHaveCount(0);
  await expect(contato.getByRole('link', { name: 'Privacidade' })).toHaveAttribute(
    'href',
    '/privacidade',
  );

  // sem nada e com telefone fixo: o navegador avisa e nada é enviado
  await contato.getByTestId('quiz-ver-diagnostico').click();
  await expect(contato).toContainText('Informe seu nome.');
  await expect(contato.getByTestId('quiz-nome')).toBeFocused();
  await contato.getByTestId('quiz-nome').fill('Ana Souza');
  await contato.getByTestId('quiz-whatsapp').fill('3432135450');
  await expect(contato.getByTestId('quiz-whatsapp')).toHaveValue('(34) 3213-5450');
  await contato.getByTestId('quiz-ver-diagnostico').click();
  await expect(contato).toContainText('Informe um celular com DDD.');
  expect(envios).toEqual([]);

  // voltar leva à última pergunta e o contato digitado continua lá
  await quiz.getByTestId('quiz-voltar').click();
  await expect(quiz).toContainText('Pergunta 5 de 5');
  await quiz.getByTestId('quiz-opcao').nth(3).click();
  await expect(contato.getByTestId('quiz-nome')).toHaveValue('Ana Souza');

  await contato.getByTestId('quiz-whatsapp').fill(whatsapp);
  await contato.getByTestId('quiz-ver-diagnostico').click();
  const resultado = quiz.getByTestId('quiz-resultado');
  await expect(resultado).toHaveAttribute('data-estado', 'limite');
  await expect(resultado.getByRole('heading', { name: 'No limite' })).toBeFocused();
  await expect(resultado.getByTestId('quiz-recebido')).toContainText(
    'A equipe do Orkestra vai te chamar no WhatsApp.',
  );
  await expect(resultado.getByTestId('quiz-encaixe')).toHaveAttribute('data-encaixe', 'alto');
  await expect(resultado).toContainText('Com mais de 60 pedidos por mês');
  await expect(resultado.getByTestId('quiz-motivos').locator('li')).toHaveCount(3);
  const teste = resultado.getByRole('link', { name: 'Testar grátis por 14 dias' });
  await expect(teste).toHaveAttribute('href', '/cadastro');
  await expect(teste).toHaveAttribute('data-cta-teste');
  await expect(
    resultado.getByRole('link', { name: 'Ver o link de orçamento funcionando' }),
  ).toHaveAttribute('href', '#demonstracao');
  expect(normal(await resultado.innerText())).not.toMatch(/[—–]/);
  expect(envios).toEqual(['/api/landing/diagnostico']);

  // o contato ficou no banco, com o diagnóstico calculado no servidor
  const linha = async () =>
    (
      await noBanco(
        (sql) => sql`select nome, estado, encaixe, pontos from public.diagnosticos_landing
          where whatsapp_e164 = ${e164}`,
      )
    ).map((l) => ({ ...l }));
  expect(await linha()).toEqual([
    { nome: 'Ana Souza', estado: 'limite', encaixe: 'alto', pontos: 12 },
  ]);

  // refazer não pede o contato de novo: o diagnóstico novo abre direto e atualiza a mesma linha
  await resultado.getByTestId('quiz-refazer').click();
  await expect(quiz).toContainText('Pergunta 1 de 5');
  for (let i = 0; i < 5; i++) await quiz.getByTestId('quiz-opcao').nth(0).click();
  await expect(quiz.getByTestId('quiz-resultado')).toHaveAttribute('data-estado', 'organizado');
  await expect(quiz.getByTestId('quiz-encaixe')).toHaveAttribute('data-encaixe', 'parcial');
  await expect(quiz.getByTestId('quiz-motivos')).toContainText('Vender enquanto você descansa');
  await expect
    .poll(linha)
    .toEqual([{ nome: 'Ana Souza', estado: 'organizado', encaixe: 'parcial', pontos: 0 }]);

  expect(await semRolagemHorizontal(page)).toBe(true);
  await noBanco(
    (sql) => sql`delete from public.diagnosticos_landing where whatsapp_e164 = ${e164}`,
  );
});

test('quiz: se o envio falhar do nosso lado, o diagnóstico abre mesmo assim', async ({ page }) => {
  await page.route('**/api/landing/diagnostico', (rota) =>
    rota.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' }),
  );
  await page.goto('/');
  const quiz = page.getByTestId('quiz');
  for (let i = 0; i < 5; i++) await quiz.getByTestId('quiz-opcao').nth(1).click();
  await quiz.getByTestId('quiz-nome').fill('Ana Souza');
  await quiz.getByTestId('quiz-whatsapp').fill('(34) 99135-5450');
  await quiz.getByTestId('quiz-ver-diagnostico').click();
  await expect(quiz.getByTestId('quiz-resultado')).toBeVisible();
  await expect(quiz.getByTestId('quiz-recebido')).toHaveCount(0);
});

test('um preço só, vindo do banco: sem outro plano, sem anual e sem valor de implantação', async ({
  page,
}) => {
  const planos = await noBanco(
    (sql) =>
      sql<
        { codigo: string; preco_mensal_centavos: number; preco_anual_centavos: number }[]
      >`select codigo, preco_mensal_centavos, preco_anual_centavos from public.planos where ativo`,
  );
  const reais = (centavos: number) => `R$ ${(centavos / 100).toLocaleString('pt-BR')}`;
  const vendido = planos.find((p) => p.codigo === 'profissional')!;
  await page.goto('/');
  const preco = page.locator('#preco');
  await expect(preco.getByTestId('preco')).toContainText(reais(vendido.preco_mensal_centavos));
  await expect(preco.getByTestId('preco')).toContainText('por mês');
  await expect(preco).toContainText('14 dias grátis, sem cartão');
  await expect(preco).toContainText('Implantação assistida grátis');
  // o que inclui sai dos limites do plano (nada fixo)
  const [limites] = await noBanco(
    (sql) =>
      sql<
        { max_usuarios: number }[]
      >`select max_usuarios from public.planos where codigo = 'profissional'`,
  );
  await expect(preco.getByTestId('preco-inclui')).toContainText(
    `Até ${limites!.max_usuarios} usuários da equipe`,
  );

  // fora da demonstração e das maquetes (valores fictícios do Buffet Exemplo), um único valor
  const fora = normal(
    await page.evaluate(() =>
      [...document.querySelectorAll('main > section:not(#demonstracao):not(#resultado), footer')]
        .map((e) => {
          const copia = e.cloneNode(true) as HTMLElement;
          copia.querySelectorAll('[data-exemplo]').forEach((x) => x.remove());
          return copia.textContent ?? '';
        })
        .join('\n'),
    ),
  );
  expect(fora.match(/R\$\s?[\d.,]+/g)).toEqual([reais(vendido.preco_mensal_centavos)]);
  for (const p of planos.filter((x) => x.codigo !== vendido.codigo)) {
    expect(fora).not.toContain(reais(p.preco_mensal_centavos));
  }
  expect(fora).not.toMatch(/anual|por ano|fundador/i);
});

test('demonstração: convidados, pacote e extras mudam o valor na hora, e o pedido chega igual', async ({
  page,
}) => {
  const enviados: string[] = [];
  page.on('request', (r) => {
    if (ehEnvio(r.method(), r.url())) enviados.push(r.url());
  });
  await irParaDemonstracao(page);
  const demo = page.getByTestId('demonstracao');
  const total = page.getByTestId('demo-total');
  const lerTotal = async () => normal(await total.innerText());

  await expect(demo).toContainText('Buffet Exemplo');
  await expect(page.getByTestId('demo-passo')).toHaveText('Passo 1 de 2 · Pacote');
  await expect(total).toHaveText(/^Total R\$\s?[\d.]+,\d{2}$/);

  // convidados: o mesmo contador do link público (aqui de 10 em 10)
  const inicial = await lerTotal();
  await demo.getByRole('button', { name: 'Aumentar convidados' }).click();
  await expect(demo.getByRole('spinbutton', { name: 'Convidados' })).toHaveValue('60');
  await expect(total).not.toHaveText(inicial);
  await expect(page.getByTestId('demo-resumo')).toContainText('60 convidados');

  // pacote: os cartões do passo real, cada um com o total para esta festa
  const pacotes = demo.getByTestId('opcao-pacote');
  await expect(pacotes).toHaveCount(3);
  const porPacote = new Set<string>();
  for (const nome of ['Alegria', 'Super', 'Encanto']) {
    const cartao = pacotes.filter({ hasText: nome });
    await cartao.click();
    await expect(cartao).toHaveAttribute('aria-checked', 'true');
    const valor = await lerTotal();
    expect(normal(await cartao.innerText())).toContain(valor.replace('Total ', ''));
    porPacote.add(valor);
  }
  expect(porPacote.size).toBe(3);

  // extras: o passo real, somando ao total
  await pacotes.filter({ hasText: 'Super' }).click();
  const semExtra = await lerTotal();
  await demo.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('demo-passo')).toHaveText('Passo 2 de 2 · Extras');
  await demo.getByRole('checkbox', { name: /Mesa temática/ }).click();
  await expect(total).not.toHaveText(semExtra);
  const final = (await lerTotal()).replace('Total ', '');

  // resultado: o pedido como o dono recebe, com data, convidados, pacote, extra e o mesmo valor
  await demo.getByRole('button', { name: 'Ver como o buffet recebe' }).click();
  const pedido = page.getByTestId('pedido');
  await expect(pedido).toBeInViewport();
  await expect(page.locator('#resultado')).toHaveAttribute('data-chegou', 'true');
  await expect(pedido).toContainText('WhatsApp');
  await expect(pedido).toContainText('Aniversário infantil');
  await expect(pedido).toContainText(/Sáb, \d{2}\/\d{2} · Tarde/);
  await expect(pedido).toContainText('60 convidados');
  await expect(pedido).toContainText('Pacote Super');
  await expect(pedido).toContainText('Mesa temática');
  expect(normal(await page.getByTestId('pedido-total').innerText())).toBe(final);

  // voltar e trocar: o pedido acompanha
  await demo.getByRole('button', { name: 'Voltar ao passo anterior' }).click();
  await pacotes.filter({ hasText: 'Alegria' }).click();
  await expect(pedido).toContainText('Pacote Alegria');

  // nada da demonstração foi enviado ao servidor (não gera lead, reserva nem número)
  expect(enviados).toEqual([]);
  expect(await semRolagemHorizontal(page)).toBe(true);
});

test('destinos: Entrar e os botões de teste; nenhum link quebrado', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('entrar')).toHaveAttribute('href', '/login');
  // todo botão de teste vai ao cadastro e conta como "Testar grátis"
  for (const nome of [
    'Testar grátis',
    'Testar grátis por 14 dias',
    'Quero receber pedidos assim',
    'Começar meu teste grátis',
    'Quero isso com o nome do meu buffet',
  ]) {
    const botoes = await page.getByRole('link', { name: nome, exact: true }).all();
    expect(botoes.length, nome).toBeGreaterThan(0);
    for (const botao of botoes) {
      await expect(botao, nome).toHaveAttribute('href', '/cadastro');
      await expect(botao, nome).toHaveAttribute('data-cta-teste');
    }
  }
  // nenhum link sem destino e nenhuma âncora para seção que não existe
  const quebrados = await page.evaluate(() =>
    [...document.querySelectorAll('a')]
      .map((a) => a.getAttribute('href') ?? '')
      .filter(
        (h) => !h || h === '#' || (h.startsWith('#') && !document.getElementById(h.slice(1))),
      ),
  );
  expect(quebrados).toEqual([]);
});

test('o botão final leva ao cadastro mínimo e a conta nasce com a origem do anúncio', async ({
  page,
}) => {
  await page.goto('/?utm_source=Instagram&utm_campaign=lancamento&ref=bio');
  await page.getByRole('link', { name: 'Quero isso com o nome do meu buffet' }).click();
  await expect(page).toHaveURL(/\/cadastro$/);

  // só o mínimo: nome, nome do buffet, WhatsApp, e-mail e senha (mais o aceite dos termos)
  const campos = page.locator('form').locator('input:not([type="checkbox"])');
  await expect(campos).toHaveCount(5);
  await expect(page.getByLabel('WhatsApp (com DDD)')).toBeVisible();
  // tipo de buffet (§90): quatro opções em botões, não campos de texto
  await expect(page.getByRole('radio')).toHaveCount(4);

  // WhatsApp é obrigatório e precisa do DDD
  await page.getByLabel('Seu nome').fill('Lia Landing');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByText('Informe seu WhatsApp')).toBeVisible();
  await page.getByLabel('WhatsApp (com DDD)').fill('99135-5450');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByText('Informe um celular válido com DDD')).toBeVisible();

  const email = emailUnico('landing');
  await cadastrar(page, {
    nome: 'Lia Landing',
    email,
    whatsapp: '34991355450',
    senha: 'senha-boa-123',
    buffet: `Buffet Landing ${Date.now()}`,
  });
  await expect(page).toHaveURL(/\/app\/comecar/);
  const origem = await noBanco(async (sql) => {
    const [l] = await sql<{ o: Record<string, string> | null }[]>`
      select e.origem_cadastro as o from public.empresas e
      join public.usuarios u on u.empresa_id = e.id where u.email = ${email}`;
    return l!.o;
  });
  expect(origem).toEqual({ utm_source: 'instagram', utm_campaign: 'lancamento', ref: 'bio' });
});

test('nada inventado e nenhum travessão na página', async ({ page }) => {
  await page.goto('/');
  const texto = (await page.locator('body').innerText()).toLowerCase();
  expect(texto).not.toMatch(/depoimento|avalia[çc][ãa]o|estrelas|clientes satisfeitos/);
  expect(texto).not.toMatch(/mais de \d+\s*(buffets|clientes)/);
  expect(texto).not.toMatch(/você só entra quando ele quer reservar/);
  expect(texto).not.toMatch(/[—–]/);
  // o exemplo é identificado como exemplo
  await expect(page.getByText(/Valores fictícios/)).toBeVisible();
  await expect(page.getByText('Exemplo ilustrativo')).toBeVisible();
  // uma imagem só: a foto do topo (com texto alternativo); nenhum vídeo
  await expect(page.locator('video')).toHaveCount(0);
  await expect(page.locator('img')).toHaveCount(1);
  await expect(page.getByTestId('foto-topo')).toHaveAttribute('alt', /avental do Orkestra/);
  expect(
    await page
      .getByTestId('foto-topo')
      .evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0),
  ).toBe(true);
});

test('dúvidas abrem sem JavaScript e viram FAQPage para o Google', async ({ page }) => {
  await page.goto('/');
  const duvidas = page.getByTestId('lista-duvidas');
  await duvidas.getByText('O sistema conversa com o cliente sozinho?').click();
  await expect(duvidas.getByText(/^Não\. O Orkestra organiza os pedidos/)).toBeVisible();
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  const faq = ld.map((t) => JSON.parse(t)).find((j) => j['@type'] === 'FAQPage');
  expect(faq.mainEntity.length).toBe(await duvidas.locator('details').count());
});

/*
 * SEO (ARQUITETURA §98): título com "sistema para buffet", páginas por tipo de buffet com texto
 * próprio, sitemap, dados estruturados e nenhum pixel sem id configurado.
 */
const SEGMENTOS = [
  ['/sistema-para-buffet-infantil', 'Sistema para buffet infantil'],
  ['/sistema-para-buffet-de-casamento', 'Sistema para buffet de casamento e 15 anos'],
  ['/sistema-para-buffet-de-eventos', 'Sistema para buffet de eventos e corporativo'],
  ['/sistema-para-buffet-em-domicilio', 'Sistema para buffet em domicílio'],
] as const;

test('SEO da landing: título com a busca, Organization e WebSite, links para os tipos', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/^Sistema para buffet de festas/);
  const descricao = await page.locator('meta[name="description"]').getAttribute('content');
  expect(descricao!.length).toBeLessThanOrEqual(160);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
    (t) => JSON.parse(t)['@type'],
  );
  expect(ld).toEqual(
    expect.arrayContaining(['SoftwareApplication', 'FAQPage', 'Organization', 'WebSite']),
  );
  // "Já vem com modelo pronto para": cada tipo leva à sua página
  for (const [caminho] of SEGMENTOS) {
    await expect(page.locator(`main a[href="${caminho}"]`)).toHaveCount(1);
    await expect(page.locator(`footer a[href="${caminho}"]`)).toHaveCount(1);
  }
  // sem id de pixel no ambiente: nem aviso de cookies, nem script de fora
  await expect(page.getByTestId('aviso-cookies')).toHaveCount(0);
  expect(
    await page.locator('script[src*="googletagmanager"], script[src*="facebook"]').count(),
  ).toBe(0);
});

test('páginas por tipo de buffet: h1 próprio, canonical, trilha e sem link quebrado', async ({
  page,
}) => {
  for (const [caminho, h1] of SEGMENTOS) {
    const resposta = await page.goto(caminho);
    expect(resposta!.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
    await expect(page).toHaveTitle(/Sistema para buffet .*\| Orkestra$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new RegExp(`${caminho}$`),
    );
    await expect(page.getByTestId('recursos-segmento').locator('li')).toHaveCount(4);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
      (t) => JSON.parse(t),
    );
    const trilha = ld.find((j) => j['@type'] === 'BreadcrumbList');
    expect(trilha.itemListElement[1].item).toMatch(new RegExp(`${caminho}$`));
    const faq = ld.find((j) => j['@type'] === 'FAQPage');
    expect(faq.mainEntity.length).toBe(
      await page.getByTestId('lista-duvidas').locator('details').count(),
    );
    const texto = await page.locator('body').innerText();
    expect(texto).not.toMatch(/[—–]/);
    expect(await semRolagemHorizontal(page)).toBe(true);
  }
  // o cabeçalho leva às seções que existem nesta página também
  for (const ancora of ['#como-funciona', '#recursos', '#preco', '#duvidas']) {
    await expect(page.locator(ancora)).toHaveCount(1);
  }
});

test('sitemap e robots: landing e páginas por tipo, painel fora', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [caminho] of SEGMENTOS) expect(sitemap).toContain(`${caminho}</loc>`);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/Disallow: \/app/);
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);
});

test('logado, o topo leva ao painel', async ({ page }) => {
  await entrar(page, 'dono@demo.local', SENHA_SEED);
  await page.goto('/');
  await expect(page.getByTestId('ir-para-painel')).toBeVisible();
  await page.getByTestId('ir-para-painel').click();
  await expect(page).toHaveURL(/\/app\/leads$/);
});

/*
 * Rastreio para o CRM de prospecção (ARQUITETURA §81): o link da prospecção leva ?r=<id do lead>.
 * A landing guarda o r e avisa o servidor (que fala com o CRM em segundo plano); aqui só o que o
 * navegador faz. Os fluxos do CRM têm testes próprios (unitários e de integração).
 */
const R = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

async function vigiarProspeccao(page: Page) {
  const avisos: { evento: string; r: string }[] = [];
  await page.route('**/api/prospeccao/evento', async (rota) => {
    avisos.push(rota.request().postDataJSON() as { evento: string; r: string });
    await rota.fulfill({ status: 204 });
  });
  return avisos;
}

test('link com ?r=: guarda o r, avisa que abriu a demonstração e que montou um orçamento', async ({
  page,
  context,
}) => {
  const avisos = await vigiarProspeccao(page);
  await page.goto(`/?r=${R}`);
  await expect.poll(() => avisos).toEqual([{ evento: 'abriu_demo', r: R }]);
  const cookies = await context.cookies();
  expect(cookies.find((c) => c.name === 'orkestra_r')?.value).toBe(R);
  expect(await page.evaluate(() => localStorage.getItem('orkestra_r'))).toBe(R);

  // recarregar não repete o aviso
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(avisos).toHaveLength(1);

  // chegar ao resultado avisa uma vez (mesmo voltando e chegando de novo)
  await page.getByTestId('ir-para-demonstracao').click();
  const demo = page.getByTestId('demonstracao');
  await demo.getByRole('button', { name: 'Continuar' }).click();
  await demo.getByRole('button', { name: 'Ver como o buffet recebe' }).click();
  await expect.poll(() => avisos.length).toBe(2);
  expect(avisos[1]).toEqual({ evento: 'montou_orcamento', r: R });
  await demo.getByRole('button', { name: 'Ver como o buffet recebe' }).click();
  await page.waitForTimeout(300);
  expect(avisos).toHaveLength(2);

  // o r vale também numa visita seguinte sem o parâmetro (até o cadastro)
  await page.goto('/cadastro');
  expect((await context.cookies()).find((c) => c.name === 'orkestra_r')?.value).toBe(R);
});

test('sem r (ou com r inválido), a landing não avisa nada', async ({ page, context }) => {
  const avisos = await vigiarProspeccao(page);
  for (const url of ['/', '/?r=123', '/?r=../leads']) {
    await page.goto(url);
    await page.getByTestId('ir-para-demonstracao').click();
    const demo = page.getByTestId('demonstracao');
    await demo.getByRole('button', { name: 'Aumentar convidados' }).click();
    await demo.getByRole('button', { name: 'Continuar' }).click();
    await demo.getByRole('button', { name: 'Ver como o buffet recebe' }).click();
    await expect(page.locator('#resultado')).toHaveAttribute('data-chegou', 'true');
  }
  await page.waitForLoadState('networkidle');
  expect(avisos).toEqual([]);
  expect((await context.cookies()).find((c) => c.name === 'orkestra_r')).toBeUndefined();
});

test('rota do rastreio: responde na hora e recusa evento ou r fora do formato', async ({
  request,
}) => {
  const enviar = (data: unknown) => request.post('/api/prospeccao/evento', { data });
  expect((await enviar({ evento: 'abriu_demo', r: R })).status()).toBe(204);
  expect((await enviar({ evento: 'montou_orcamento', r: R })).status()).toBe(204);
  expect((await enviar({ evento: 'criou_conta', r: R })).status()).toBe(400);
  expect((await enviar({ evento: 'abriu_demo', r: '../leads' })).status()).toBe(400);
  expect((await enviar({ evento: 'abriu_demo' })).status()).toBe(400);
});
