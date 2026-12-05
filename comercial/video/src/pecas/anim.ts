import { Easing, interpolate } from 'remotion';

export const suave = Easing.bezier(0.65, 0, 0.35, 1); // entra e sai
export const saida = Easing.bezier(0.16, 1, 0.3, 1); // desacelera
export const entrada = Easing.bezier(0.7, 0, 0.84, 0); // acelera

export const lim = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0..1 entre a e b (s), com curva. */
export const prog = (t: number, a: number, b: number, curva = saida) =>
  interpolate(t, [a, b], [0, 1], { ...lim, easing: curva });

/** Interpola uma lista de chaves {t, ...} pelo tempo, com curva entre cada par. */
export function entreChaves<K extends { t: number }>(
  t: number,
  chaves: readonly K[],
  mistura: (a: K, b: K, p: number) => Omit<K, 't'>,
  curva = suave,
): Omit<K, 't'> {
  if (t <= chaves[0].t) return mistura(chaves[0], chaves[0], 0);
  for (let i = 0; i < chaves.length - 1; i++) {
    const a = chaves[i];
    const b = chaves[i + 1];
    if (t <= b.t) return mistura(a, b, curva((t - a.t) / Math.max(b.t - a.t, 1e-6)));
  }
  const u = chaves[chaves.length - 1];
  return mistura(u, u, 0);
}

export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Mola simples sem estado (sobe passando um pouco e assenta). */
export function mola(t: number, inicio: number, dur = 0.55) {
  const x = Math.min(Math.max((t - inicio) / dur, 0), 1);
  if (x === 0) return 0;
  return 1 - Math.exp(-6 * x) * Math.cos(9 * x);
}
