// Fase 2 do comercial: capturas reais do Orkestra (Buffet Villa Aurora, banco LOCAL).
// Um JPEG (qualidade 92) por microestado, 1600x900 CSS a 2.4x (3840x2160), tema claro,
// e um indice.json com as caixas (CSS px da janela; multiplique por 2.4 para o JPEG).
//
// Antes: psql ... -f comercial/seed-villa-aurora.sql (recria a Villa Aurora sem a Ana).
// SENHA_VILLA=... node comercial/captura/capturar.mjs comercial/capturas
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const BASE = 'http://localhost:3000';
const SAIDA = path.resolve(process.argv[2] ?? 'comercial/capturas');
const ESCALA = 2.4;
const DIA = '2026-12-19';
const VISITA = '2026-12-10';

fs.rmSync(SAIDA, { recursive: true, force: true });
for (const s of ['A', 'B', 'C', 'D']) fs.mkdirSync(path.join(SAIDA, s), { recursive: true });

const browser = await chromium.launch();
const indice = [];
let n = 0;

async function contexto(viewport) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: ESCALA,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });
  await ctx.addCookies([{ name: 'orkestra_tema', value: 'claro', url: BASE }]);
  return ctx;
}

/** Caixas pedidas pelo roteiro, mais as da tela. Só entra o que está visível. */
function alvosPadrao(page) {
  return {
    sino: page.getByTestId('sino'),
    botaoOrcamento: page.getByRole('link', { name: 'Novo orçamento' }),
    campoNome: page.getByLabel('Nome do cliente'),
    botaoSalvar: page.getByRole('button', { name: 'Salvar orçamento' }),
    cardAna: page.getByTestId('card-funil').filter({ hasText: 'Ana Souza' }),
    colunaNovo: page.getByTestId('coluna-novo'),
    colunaConversa: page.getByTestId('coluna-conversa'),
    colunaProposta: page.getByTestId('coluna-proposta'),
    colunaPreReserva: page.getByTestId('coluna-pre_reserva'),
    colunaReservado: page.getByTestId('coluna-reservado'),
    colunaPerdido: page.getByTestId('coluna-perdido'),
  };
}

async function caixa(loc) {
  try {
    const l = loc.first();
    if ((await loc.count()) === 0 || !(await l.isVisible())) return null;
    const b = await l.boundingBox();
    if (!b || b.width === 0) return null;
    return {
      x: +b.x.toFixed(1),
      y: +b.y.toFixed(1),
      w: +b.width.toFixed(1),
      h: +b.height.toFixed(1),
    };
  } catch {
    return null;
  }
}

/** Fim do texto de um input (para o cursor de digitação desenhado na montagem). */
async function caret(loc) {
  try {
    return await loc.first().evaluate((el) => {
      const cs = getComputedStyle(el);
      const c = document.createElement('canvas').getContext('2d');
      c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const r = el.getBoundingClientRect();
      const x =
        r.left +
        parseFloat(cs.paddingLeft) +
        parseFloat(cs.borderLeftWidth) +
        c.measureText(el.value).width;
      return { x: +x.toFixed(1), y: +(r.top + r.height / 2).toFixed(1) };
    });
  } catch {
    return null;
  }
}

async function cap(page, seq, nome, extra = {}, opcoes = {}) {
  n++;
  const arquivo = `${seq}/${String(n).padStart(3, '0')}-${nome}.jpg`;
  await page.waitForTimeout(opcoes.espera ?? 250);
  await page.screenshot({ path: path.join(SAIDA, arquivo), type: 'jpeg', quality: 92 });
  const caixas = {};
  const alvos = { ...(opcoes.semPadrao ? {} : alvosPadrao(page)), ...(extra.alvos ?? {}) };
  for (const [k, loc] of Object.entries(alvos)) {
    const b = await caixa(loc);
    if (b) caixas[k] = b;
  }
  const item = { arquivo, sequencia: seq, estado: nome, url: page.url().replace(BASE, ''), caixas };
  if (extra.caret) item.caret = await caret(extra.caret);
  if (extra.mouse) item.mouse = extra.mouse;
  if (extra.nota) item.nota = extra.nota;
  indice.push(item);
  console.log(arquivo);
}

const centro = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const aoCentro = (loc) => loc.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));

// ---------------------------------------------------------------- painel (Helena, dona)
const ctx = await contexto({ width: 1600, height: 900 });
const page = await ctx.newPage();
await page.goto(`${BASE}/login`);
await page.getByLabel('E-mail').fill('helena@villaaurora.local');
await page.getByLabel('Senha', { exact: true }).fill(process.env.SENHA_VILLA ?? '');
await page.getByRole('button', { name: /entrar/i }).click();
await page.waitForURL('**/app/**', { timeout: 60000 });
await page.goto(`${BASE}/app/leads`);
await page.waitForLoadState('networkidle');
const dispensar = page.getByRole('button', { name: 'Dispensar checklist' });
if (await dispensar.count()) {
  await dispensar.click();
  await page.waitForTimeout(1200);
}
await page.mouse.move(800, 450);

// ---------------------------------------------------------------- A. Novo orçamento
await cap(page, 'A', 'funil-antes-do-orcamento');
await page.getByRole('link', { name: 'Novo orçamento' }).click();
await page.waitForURL('**/app/orcamentos/novo');
await page.waitForLoadState('networkidle');
const nome = page.getByLabel('Nome do cliente');
const whats = page.getByLabel('WhatsApp do cliente');
await nome.click();
await cap(page, 'A', 'vazio-foco-no-nome', { caret: nome });
await whats.click();
await cap(page, 'A', 'foco-no-whatsapp', { caret: whats, alvos: { campoWhatsApp: whats } });
let dig = 0;
for (const ch of '31900001919') {
  await page.keyboard.type(ch);
  dig++;
  await cap(
    page,
    'A',
    `whatsapp-${String(dig).padStart(2, '0')}`,
    { caret: whats, alvos: { campoWhatsApp: whats } },
    { espera: 120 },
  );
}
await nome.click();
await cap(page, 'A', 'whatsapp-preenchido-foco-no-nome', {
  caret: nome,
  alvos: { campoWhatsApp: whats },
});
let digitado = '';
for (const ch of 'Ana Souza') {
  await page.keyboard.type(ch);
  digitado += ch;
  await cap(
    page,
    'A',
    `nome-${digitado.replace(/ /g, '_')}`,
    { caret: nome, alvos: { campoWhatsApp: whats } },
    { espera: 120 },
  );
}

const casamento = page.getByRole('radio', { name: 'Casamento', exact: true });
await aoCentro(casamento);
await cap(page, 'A', 'tipos-de-festa', { alvos: { casamento } });
await casamento.click();
await cap(page, 'A', 'casamento-escolhido', { alvos: { casamento } });

const dia = page.getByTestId(`data-${DIA}`);
await aoCentro(dia);
await cap(page, 'A', 'calendario', { alvos: { dia19: dia } });
await dia.click();
await cap(page, 'A', 'dia-19-escolhido', { alvos: { dia19: dia } });
const turno = page.getByText('começa às 20:00');
await turno.click();
await cap(page, 'A', 'turno-noite', { alvos: { turno } });

const mais = page.getByRole('button', { name: 'Aumentar adultos' });
const adultos = page.getByLabel('Adultos', { exact: true });
await aoCentro(mais);
await cap(page, 'A', 'adultos-0', { alvos: { mais, adultos } });
for (let i = 0; i < 10; i++) await mais.click();
await cap(page, 'A', 'adultos-10', { alvos: { mais, adultos } }, { espera: 900 });
const classico = page.getByRole('radio', { name: /^Clássico/ });
await aoCentro(classico);
await cap(page, 'A', 'pacotes', { alvos: { classico } });
await classico.click();
await cap(page, 'A', 'classico-escolhido', { alvos: { classico } }, { espera: 1200 });
await aoCentro(mais);
for (let q = 20; q <= 150; q += 10) {
  for (let i = 0; i < 10; i++) await mais.click();
  await cap(page, 'A', `adultos-${q}`, { alvos: { mais, adultos } }, { espera: 1200 });
}
const salvar = page.getByRole('button', { name: 'Salvar orçamento' });
await page.getByText('R$ 18.450,00').first().waitFor();
await cap(page, 'A', 'total-18450-pronto-para-salvar', {}, { espera: 600 });
await salvar.hover();
await cap(page, 'A', 'salvar-hover');
await salvar.click();
await page.getByText(/Orçamento nº \d+ salvo/).waitFor({ timeout: 30000 });
await page.evaluate(() => window.scrollTo(0, 0));
await cap(
  page,
  'A',
  'orcamento-salvo',
  { alvos: { confirmacao: page.getByText(/Orçamento nº \d+ salvo/) } },
  { espera: 800 },
);
const href = await page
  .locator('a[href*="/b/villa-aurora/proposta/"]')
  .first()
  .getAttribute('href')
  .catch(() => null);
const textoLink =
  href ??
  (await page.locator('body').innerText()).match(
    /\/b\/villa-aurora\/proposta\/[A-Za-z0-9_-]+/,
  )?.[0];
const token = textoLink?.split('/proposta/')[1]?.split(/[/?#]/)[0];
if (!token) throw new Error('token da proposta não encontrado');
fs.writeFileSync(path.join(SAIDA, 'token.txt'), token);

// ---------------------------------------------------------------- B. Funil
await page.goto(`${BASE}/app/leads`);
await page.waitForLoadState('networkidle');
await page.mouse.move(800, 860);
const ana = page.getByTestId('card-funil').filter({ hasText: 'Ana Souza' });
await ana.waitFor();
await cap(page, 'B', 'funil-ana-em-proposta', {}, { espera: 800 });

// ---------------------------------------------------------------- Ana, no celular, pede uma visita
// Evento real do cliente: vira aviso no sino da equipe.
const ctxAna = await contexto({ width: 430, height: 932 });
const cel = await ctxAna.newPage();
await cel.goto(`${BASE}/b/villa-aurora/proposta/${token}`);
await cel.waitForLoadState('networkidle');
await cap(cel, 'D', 'proposta-celular-topo', {}, { espera: 800, semPadrao: true });
await cel.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.45));
await cap(cel, 'D', 'proposta-celular-meio', {}, { espera: 500, semPadrao: true });
const visitar = cel.getByRole('button', { name: 'Quero visitar o espaço' });
if (await visitar.count()) {
  await aoCentro(visitar);
  await cap(
    cel,
    'D',
    'proposta-celular-acoes',
    { alvos: { visitar } },
    { espera: 400, semPadrao: true },
  );
  await visitar.click();
  await cel.getByLabel('Data preferida').fill(VISITA);
  await cel.getByText('Noite', { exact: true }).click();
  const pedir = cel.getByRole('button', { name: 'Pedir visita' });
  await aoCentro(pedir);
  await cap(
    cel,
    'D',
    'proposta-celular-pedir-visita',
    { alvos: { pedir } },
    { espera: 400, semPadrao: true },
  );
  await pedir.click();
  await cel.getByText('Pedido de visita enviado!').waitFor({ timeout: 20000 });
  await cap(cel, 'D', 'proposta-celular-visita-enviada', {}, { espera: 500, semPadrao: true });
} else {
  console.log('AVISO: botão "Quero visitar o espaço" não apareceu na proposta');
}

// B. O sino sobe sozinho com o pedido da Ana
await page.waitForTimeout(21000); // o sino consulta a contagem a cada 20 s
await cap(
  page,
  'B',
  'sino-com-contagem',
  { alvos: { contador: page.getByTestId('contador-avisos') } },
  { espera: 300 },
);

async function arrastar(para, prefixo) {
  const origem = centro(await ana.first().boundingBox());
  const col = page.getByTestId(`coluna-${para}`);
  const cb = await col.boundingBox();
  const destino = { x: cb.x + cb.width / 2, y: cb.y + 120 };
  await page.mouse.move(origem.x, origem.y, { steps: 8 });
  await cap(page, 'B', `${prefixo}-cursor-no-card`, { mouse: origem });
  await page.mouse.down();
  const passos = 24;
  for (let i = 1; i <= passos; i++) {
    const t = i / passos;
    const p = {
      x: origem.x + (destino.x - origem.x) * t,
      y: origem.y + (destino.y - origem.y) * t,
    };
    await page.mouse.move(p.x, p.y);
    if (i === 8 || i === 16 || i === passos)
      await cap(page, 'B', `${prefixo}-arrastando-${i}`, { mouse: p }, { espera: 60 });
  }
  await page.mouse.up();
  return destino;
}

// Proposta -> Pré-reserva: folha "Pré-reservar a data?"
let fim = await arrastar('pre_reserva', 'pre');
const confirmar = page.getByTestId('confirmar-pre-reserva');
await confirmar.waitFor();
await cap(
  page,
  'B',
  'folha-pre-reservar',
  { mouse: fim, alvos: { confirmarPreReserva: confirmar } },
  { espera: 700 },
);
await confirmar.hover();
await cap(page, 'B', 'folha-pre-reservar-hover', { alvos: { confirmarPreReserva: confirmar } });
await confirmar.click();
await page.getByText('Pré-reserva feita. Está na Agenda.').waitFor({ timeout: 20000 });
await page.mouse.move(800, 860);
await cap(
  page,
  'B',
  'toast-pre-reserva-feita',
  { alvos: { toast: page.getByText('Pré-reserva feita. Está na Agenda.') } },
  { espera: 600 },
);
await page.waitForTimeout(4500);
await cap(page, 'B', 'funil-ana-em-pre-reserva', {}, { espera: 300 });

// B. Sino aberto, com o pedido da Ana
await page.getByTestId('sino').click();
await page.getByTestId('lista-avisos').waitFor();
await cap(
  page,
  'B',
  'sino-lista-aberta',
  {
    alvos: {
      lista: page.getByTestId('lista-avisos'),
      avisoAna: page.getByTestId('item-aviso').filter({ hasText: 'Ana' }),
    },
  },
  { espera: 800 },
);
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// Pré-reserva -> Reservado: o painel leva ao lead para confirmar o sinal
fim = await arrastar('reservado', 'res');
await page.waitForURL('**/app/leads/*', { timeout: 20000 });
await page.waitForLoadState('networkidle');
await cap(
  page,
  'B',
  'lead-confirme-o-sinal',
  {
    alvos: {
      toast: page.getByText('Confirme o sinal para reservar.'),
      reserva: page.getByTestId('reserva-lead'),
    },
  },
  { espera: 600 },
);
const btnSinal = page.getByRole('button', { name: 'Confirmar (sinal pago)' });
await aoCentro(btnSinal);
await btnSinal.hover();
await cap(page, 'B', 'lead-botao-sinal', {
  alvos: { btnSinal, reserva: page.getByTestId('reserva-lead') },
});
await btnSinal.click();
const campoSinal = page.getByTestId('reserva-lead').locator('input[id^="sinal-"]');
await campoSinal.click();
await campoSinal.fill('');
await page.keyboard.type('5535,00', { delay: 40 });
const btnReserva = page.getByRole('button', { name: 'Confirmar reserva' });
await cap(page, 'B', 'lead-sinal-preenchido', {
  alvos: { btnReserva, campoSinal, reserva: page.getByTestId('reserva-lead') },
});
await btnReserva.click();
await page.waitForTimeout(3500);
await cap(
  page,
  'B',
  'lead-reservado',
  { alvos: { reserva: page.getByTestId('reserva-lead') } },
  { espera: 300 },
);

await page.goto(`${BASE}/app/leads`);
await page.waitForLoadState('networkidle');
await page.mouse.move(800, 860);
await cap(page, 'B', 'funil-ana-reservada', {}, { espera: 800 });

// 19/12 agora aparece ocupado no "+ Orçamento"
await page.getByRole('link', { name: 'Novo orçamento' }).click();
await page.waitForURL('**/app/orcamentos/novo');
await page.waitForLoadState('networkidle');
const casamento2 = page.getByRole('radio', { name: 'Casamento', exact: true });
await casamento2.click();
const dia2 = page.getByTestId(`data-${DIA}`);
await aoCentro(dia2);
await cap(page, 'B', 'dia-19-ocupado-no-calendario', { alvos: { dia19: dia2 } }, { espera: 800 });

// ---------------------------------------------------------------- C. Agenda
await page.goto(`${BASE}/app/agenda?mes=2026-12`);
await page.waitForLoadState('networkidle');
await page.mouse.move(800, 860);
const diaAgenda = page.getByTestId(`dia-${DIA}`);
await cap(page, 'C', 'agenda-dezembro', { alvos: { dia19: diaAgenda } }, { espera: 800 });
if (await diaAgenda.count()) {
  await aoCentro(diaAgenda);
  await cap(page, 'C', 'agenda-dia-19', { alvos: { dia19: diaAgenda } });
  await diaAgenda.click();
  await cap(page, 'C', 'agenda-dia-19-aberto', { alvos: { dia19: diaAgenda } }, { espera: 1000 });
}

// ---------------------------------------------------------------- D. Proposta web (PC) e PDF
const web = await ctxAna.browser().newContext({
  viewport: { width: 1600, height: 900 },
  deviceScaleFactor: ESCALA,
  locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo',
});
const pw = await web.newPage();
await pw.goto(`${BASE}/b/villa-aurora/proposta/${token}`);
await pw.waitForLoadState('networkidle');
await cap(pw, 'D', 'proposta-web-topo', {}, { espera: 800, semPadrao: true });
await pw.evaluate(() => window.scrollTo(0, 700));
await cap(pw, 'D', 'proposta-web-valores', {}, { espera: 500, semPadrao: true });
const pdf = await pw.request.get(`${BASE}/b/villa-aurora/proposta/${token}/pdf`);
if (pdf.ok()) {
  const arq = path.join(SAIDA, 'D', 'proposta-ana-souza.pdf');
  fs.writeFileSync(arq, await pdf.body());
  execFileSync('pdftoppm', [
    '-jpeg',
    '-jpegopt',
    'quality=92',
    '-r',
    '300',
    arq,
    path.join(SAIDA, 'D', 'proposta-pdf-pagina'),
  ]);
  console.log('PDF ok');
} else {
  console.log('AVISO: PDF respondeu', pdf.status());
}

fs.writeFileSync(
  path.join(SAIDA, 'indice.json'),
  JSON.stringify(
    {
      viewport: { painel: [1600, 900], celular: [430, 932] },
      escala: ESCALA,
      unidade: 'px CSS da janela',
      estados: indice,
    },
    null,
    2,
  ),
);
await browser.close();
console.log(`${indice.length} estados`);
