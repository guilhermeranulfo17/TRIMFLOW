// Exploração rápida (não é a captura final): entra na demo e na Villa Aurora e tira prints.
// node comercial/captura/explorar.mjs <pasta-de-saida>
import { chromium } from '@playwright/test';

const BASE = 'http://localhost:3000';
const SAIDA = process.argv[2] ?? '.';

const browser = await chromium.launch(
  process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
);

async function contexto() {
  const ctx = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });
  await ctx.addCookies([{ name: 'orkestra_tema', value: 'claro', url: BASE }]);
  return ctx;
}

// 1) Demo: POST /demo/entrar (o mesmo formulário da landing)
{
  const ctx = await contexto();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`);
  await page.evaluate(() => {
    const f = document.createElement('form');
    f.method = 'POST';
    f.action = '/demo/entrar';
    document.body.appendChild(f);
    f.submit();
  });
  await page.waitForURL('**/app/**', { timeout: 60000 });
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${SAIDA}/demo-inicio.png` });
  console.log('demo:', page.url());
  await ctx.close();
}

// 2) Villa Aurora: login do dono
{
  const ctx = await contexto();
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel('E-mail').fill('helena@villaaurora.local');
  await page.getByLabel('Senha', { exact: true }).fill(process.env.SENHA_VILLA ?? '');
  await page.getByRole('button', { name: /entrar/i }).click();
  await page.waitForURL('**/app/**', { timeout: 60000 });
  await page.goto(`${BASE}/app/leads`);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${SAIDA}/villa-inicio.png` });
  await page.goto(`${BASE}/app/orcamentos/novo`);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${SAIDA}/villa-novo.png`, fullPage: true });
  console.log('villa:', page.url());
  await ctx.close();
}

await browser.close();
