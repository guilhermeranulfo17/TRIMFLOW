// Renderiza quadros soltos (segundos na linha do tempo) para conferência: node scripts/quadros.mjs saida/quadros 1.0 4.6 ...
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [destino, ...tempos] = process.argv.slice(2);
fs.mkdirSync(destino, { recursive: true });
const browserExecutable =
  process.env.REMOTION_CHROME ??
  '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const chromiumOptions = { gl: 'swangle' };
const inputProps = { comAudio: false };
const composition = await selectComposition({
  serveUrl,
  id: 'Comercial',
  inputProps,
  browserExecutable,
  chromiumOptions,
});
for (const s of tempos) {
  const frame = Math.round(Number(s) * 30);
  const output = path.join(destino, `${String(frame).padStart(3, '0')}-${s}s.jpg`);
  await renderStill({
    composition,
    serveUrl,
    output,
    frame,
    inputProps,
    browserExecutable,
    chromiumOptions,
    imageFormat: 'jpeg',
    jpegQuality: 88,
  });
  console.log(output);
}
