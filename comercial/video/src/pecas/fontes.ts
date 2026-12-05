import { continueRender, delayRender, staticFile } from 'remotion';

/** Fontes da marca, servidas de public/fontes (copiadas por scripts/preparar.sh). */
const FONTES: Array<[string, string, FontFaceDescriptors]> = [
  ['Manrope', 'fontes/Manrope-800.ttf', { weight: '800' }],
  ['Manrope', 'fontes/Manrope-600.ttf', { weight: '600' }],
  [
    'Instrument Serif',
    'fontes/instrument-serif-latin-400-italic.woff2',
    { weight: '400', style: 'italic' },
  ],
];

let carregou = false;
export function carregarFontes() {
  if (carregou || typeof document === 'undefined') return;
  carregou = true;
  const espera = delayRender('fontes');
  Promise.all(
    FONTES.map(async ([familia, arquivo, desc]) => {
      const f = new FontFace(familia, `url(${staticFile(arquivo)})`, desc);
      await f.load();
      document.fonts.add(f);
    }),
  )
    .then(() => continueRender(espera))
    .catch((e) => {
      console.error(e);
      continueRender(espera);
    });
}
