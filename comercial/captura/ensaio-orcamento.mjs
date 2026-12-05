// Ensaio do "Novo orçamento" da Ana Souza (Villa Aurora). Não é a captura final.
// SENHA_VILLA=... node comercial/captura/ensaio-orcamento.mjs <pasta>
import { chromium } from '@playwright/test';

const BASE = 'http://localhost:3000';
const SAIDA = process.argv[2] ?? '.';
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1600, height: 900 },
  locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo',
});
await ctx.addCookies([{ name: 'orkestra_tema', value: 'claro', url: BASE }]);
const page = await ctx.newPage();
await page.goto(`${BASE}/login`);
await page.getByLabel('E-mail').fill('helena@villaaurora.local');
await page.getByLabel('Senha', { exact: true }).fill(process.env.SENHA_VILLA ?? '');
await page.getByRole('button', { name: /entrar/i }).click();
await page.waitForURL('**/app/**');

await page.goto(`${BASE}/app/orcamentos/novo`);
await page.waitForLoadState('networkidle');
await page.getByLabel('WhatsApp do cliente').fill('31900001919');
await page.getByLabel('Nome do cliente').fill('Ana Souza');
await page.getByRole('radio', { name: 'Casamento', exact: true }).click();
await page.getByTestId('data-2026-12-19').click();
await page.getByText('começa às 20:00').click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${SAIDA}/ensaio-1.png`, fullPage: true });
const mais = page.getByRole('button', { name: 'Aumentar adultos' });
for (let i = 0; i < 150; i++) await mais.click();
await page.getByRole('radio', { name: /^Clássico/ }).click();
await page.waitForTimeout(2000);
console.log(
  'rodape:',
  await page
    .locator('body')
    .innerText()
    .then((t) => t.split('Total').slice(-1)[0].slice(0, 200)),
);
await page.waitForTimeout(2000);
await page.screenshot({ path: `${SAIDA}/ensaio-2.png` });
await page.getByRole('button', { name: 'Salvar orçamento' }).click();
await page.waitForTimeout(2500);
await page.screenshot({ path: `${SAIDA}/ensaio-3.png` });
console.log('depois de salvar:', page.url());
await page.goto(`${BASE}/app/leads`);
await page.waitForLoadState('networkidle');
await page.screenshot({ path: `${SAIDA}/ensaio-4.png` });
await browser.close();
