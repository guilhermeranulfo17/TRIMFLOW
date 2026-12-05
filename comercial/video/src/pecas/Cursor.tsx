import React from 'react';
import { EQUIPE, FONTE } from '../config';
import { entreChaves, lim, mix } from './anim';
import { interpolate } from 'remotion';

export type ChaveCursor = { t: number; x: number; y: number; clique: boolean };
type Pessoa = keyof typeof EQUIPE;

/** Posição do cursor (no sistema das chaves) e força do clique (0..1) no tempo t. */
export function estadoCursor(t: number, chaves: readonly ChaveCursor[]) {
  const pos = entreChaves(t, chaves, (a, b, p) => ({
    x: mix(a.x, b.x, p),
    y: mix(a.y, b.y, p),
    clique: false,
  }));
  let aperto = 0;
  for (const c of chaves) {
    if (!c.clique) continue;
    const d = t - c.t;
    if (d > -0.05 && d < 0.3) aperto = Math.max(aperto, d < 0 ? (d + 0.05) / 0.05 : 1 - d / 0.3);
  }
  const ultimo = chaves[chaves.length - 1].t;
  const visivel = interpolate(
    t,
    [chaves[0].t, chaves[0].t + 0.12, ultimo + 0.05, ultimo + 0.22],
    [0, 1, 1, 0],
    lim,
  );
  return { x: pos.x, y: pos.y, aperto, visivel };
}

/**
 * Cursor nomeado (a única camada desenhada sobre as capturas): seta com contorno branco e a
 * etiqueta com o nome da pessoa, como num editor com várias pessoas ao mesmo tempo.
 */
export const Cursor: React.FC<{
  pessoa: Pessoa;
  x: number;
  y: number;
  aperto?: number;
  visivel?: number;
  escala?: number;
  ondas?: number[]; // idades (s) dos cliques recentes, para o anel
}> = ({ pessoa, x, y, aperto = 0, visivel = 1, escala = 1, ondas = [] }) => {
  const p = EQUIPE[pessoa];
  if (visivel <= 0) return null;
  const s = escala * (1 - aperto * 0.14);
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: visivel, pointerEvents: 'none' }}>
      {ondas.map((idade, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: -36 * escala,
            top: -36 * escala,
            width: 72 * escala,
            height: 72 * escala,
            borderRadius: '50%',
            border: `${4 * escala}px solid ${p.fundo === '#0A0A0A' ? '#1E7A3F' : p.fundo}`,
            transform: `scale(${0.3 + idade * 3})`,
            opacity: Math.max(0, 1 - idade / 0.35) * 0.8,
          }}
        />
      ))}
      <div style={{ transform: `scale(${s})`, transformOrigin: '0 0' }}>
        <svg
          width={40}
          height={46}
          viewBox="0 0 40 46"
          style={{
            position: 'absolute',
            left: -4,
            top: -3,
            filter: 'drop-shadow(0 6px 10px rgba(0,0,0,.28))',
          }}
        >
          <path
            d="M4 3 L4 37 L13.5 28.5 L20 43 L27 40 L20.5 26 L33 25 Z"
            fill={p.fundo}
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinejoin="round"
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            left: 26,
            top: 34,
            background: p.fundo,
            color: p.texto,
            fontFamily: FONTE.titulo,
            fontWeight: 800,
            fontSize: 24,
            letterSpacing: '-0.01em',
            padding: '7px 16px 8px',
            borderRadius: 999,
            border: '2.5px solid #FFFFFF',
            boxShadow: '0 8px 18px rgba(0,0,0,.22)',
            whiteSpace: 'nowrap',
          }}
        >
          {p.nome}
        </div>
      </div>
    </div>
  );
};

/** Idades (s) dos cliques que aconteceram nos últimos 0,35 s. */
export function ondasDe(t: number, chaves: readonly ChaveCursor[]) {
  return chaves.filter((c) => c.clique && t >= c.t && t - c.t < 0.35).map((c) => t - c.t);
}
