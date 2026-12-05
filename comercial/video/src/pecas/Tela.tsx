import React from 'react';
import { Img, staticFile } from 'remotion';
import { ARQUIVOS, CAPTURA_CSS } from '../config';

export type Foco = { x: number; y: number };

/** Escala (px do quadro por px CSS) e foco já preso às bordas da captura. */
export function enquadrar(largura: number, altura: number, foco: Foco, zoom: number) {
  const k = (largura / CAPTURA_CSS.largura) * zoom;
  const mx = largura / (2 * k);
  const my = altura / (2 * k);
  const x = Math.min(Math.max(foco.x, mx), CAPTURA_CSS.largura - mx);
  const y = Math.min(Math.max(foco.y, my), CAPTURA_CSS.altura - my);
  return { k, foco: { x, y } };
}

/** Ponto da captura (px CSS) para o quadro (px), com a mesma câmera da Tela. */
export function mapear(p: Foco, largura: number, altura: number, foco: Foco, zoom: number) {
  const e = enquadrar(largura, altura, foco, zoom);
  return {
    x: (p.x - e.foco.x) * e.k + largura / 2,
    y: (p.y - e.foco.y) * e.k + altura / 2,
    k: e.k,
  };
}

/** Uma captura real da interface, enquadrada por foco e zoom numa caixa largura x altura. */
export const Tela: React.FC<{
  captura: string;
  largura: number;
  altura: number;
  foco: Foco;
  zoom: number;
  style?: React.CSSProperties;
}> = ({ captura, largura, altura, foco, zoom, style }) => {
  const e = enquadrar(largura, altura, foco, zoom);
  return (
    <div
      style={{ position: 'absolute', width: largura, height: altura, overflow: 'hidden', ...style }}
    >
      <Img
        src={staticFile(`capturas/${ARQUIVOS[captura]}`)}
        style={{
          position: 'absolute',
          left: largura / 2 - e.foco.x * e.k,
          top: altura / 2 - e.foco.y * e.k,
          width: CAPTURA_CSS.largura * e.k,
          height: CAPTURA_CSS.altura * e.k,
          maxWidth: 'none',
        }}
      />
    </div>
  );
};

/** Recorte de uma captura (caixa em px CSS) desenhado em escala k. */
export const Recorte: React.FC<{
  captura: string;
  caixa: { x: number; y: number; w: number; h: number };
  k: number;
  style?: React.CSSProperties;
}> = ({ captura, caixa, k, style }) => (
  <div
    style={{
      position: 'absolute',
      width: caixa.w * k,
      height: caixa.h * k,
      overflow: 'hidden',
      ...style,
    }}
  >
    <Img
      src={staticFile(`capturas/${ARQUIVOS[captura]}`)}
      style={{
        position: 'absolute',
        left: -caixa.x * k,
        top: -caixa.y * k,
        width: CAPTURA_CSS.largura * k,
        height: CAPTURA_CSS.altura * k,
        maxWidth: 'none',
      }}
    />
  </div>
);
