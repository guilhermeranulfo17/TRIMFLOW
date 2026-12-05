import React from 'react';
import { COR } from '../config';
import { LOGOTIPO, TRACADO_LOGOTIPO, TRACADO_O } from './tracados';

/** Símbolo oficial: o "O" do logotipo em grafite sobre o limão, quadrado arredondado. */
export const Simbolo: React.FC<{ tamanho: number; style?: React.CSSProperties }> = ({
  tamanho,
  style,
}) => (
  <svg viewBox="0 0 100 100" width={tamanho} height={tamanho} style={style}>
    <rect width="100" height="100" rx="24" fill={COR.limaoMarca} />
    <path
      transform="translate(21.5 21.8) scale(0.56)"
      fill={COR.grafite}
      fillRule="evenodd"
      d={TRACADO_O}
    />
  </svg>
);

/** Logotipo oficial (traçado de src/components/marca/logotipo.tsx). */
export const Logotipo: React.FC<{ largura: number; cor: string; style?: React.CSSProperties }> = ({
  largura,
  cor,
  style,
}) => (
  <svg
    viewBox={`0 0 ${LOGOTIPO.largura} ${LOGOTIPO.altura}`}
    width={largura}
    height={(largura * LOGOTIPO.altura) / LOGOTIPO.largura}
    style={style}
  >
    <path fill={cor} fillRule="evenodd" d={TRACADO_LOGOTIPO} />
  </svg>
);
