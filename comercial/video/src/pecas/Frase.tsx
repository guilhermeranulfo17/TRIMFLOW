import React from 'react';
import { COR, FONTE } from '../config';
import { lim, saida } from './anim';
import { interpolate } from 'remotion';

/**
 * Frase com o destaque em serifa itálica (a .ld-serif da landing). As palavras sobem de uma máscara,
 * uma depois da outra, a partir de `inicio` (s). `marcador` pinta o limão atrás do destaque.
 */
export const Frase: React.FC<{
  t: number;
  inicio: number;
  antes: string;
  destaque: string;
  tamanho: number;
  cor: string;
  corDestaque: string;
  marcador?: boolean;
  alinhar?: 'left' | 'center';
  saidaEm?: number;
  style?: React.CSSProperties;
}> = ({
  t,
  inicio,
  antes,
  destaque,
  tamanho,
  cor,
  corDestaque,
  marcador,
  alinhar = 'center',
  saidaEm,
  style,
}) => {
  const palavras = antes ? antes.split(' ') : [];
  const passo = 0.06;
  const sai =
    saidaEm === undefined
      ? 0
      : interpolate(t, [saidaEm, saidaEm + 0.22], [0, 1], { ...lim, easing: saida });
  const peca = (conteudo: React.ReactNode, i: number, serif: boolean) => {
    const p = interpolate(t, [inicio + i * passo, inicio + i * passo + 0.42], [0, 1], {
      ...lim,
      easing: saida,
    });
    return (
      <span
        key={i}
        style={{
          display: 'inline-block',
          overflow: 'hidden',
          verticalAlign: 'top',
          paddingBottom: serif ? tamanho * 0.12 : tamanho * 0.06,
          paddingRight: serif ? tamanho * 0.08 : 0,
          marginRight: tamanho * 0.22,
          marginBottom: -(serif ? tamanho * 0.12 : tamanho * 0.06),
        }}
      >
        <span
          style={{
            display: 'inline-block',
            transform: `translateY(${(1 - p) * 105 - sai * 105}%)`,
            position: 'relative',
          }}
        >
          {serif && marcador ? (
            <span
              style={{
                position: 'absolute',
                left: -tamanho * 0.06,
                right: -tamanho * 0.02,
                top: tamanho * 0.2,
                bottom: tamanho * 0.02,
                background: COR.limao,
                borderRadius: tamanho * 0.08,
                transformOrigin: 'left center',
                transform: `scaleX(${interpolate(t, [inicio + i * passo + 0.18, inicio + i * passo + 0.5], [0, 1], { ...lim, easing: saida })})`,
                zIndex: 0,
              }}
            />
          ) : null}
          <span style={{ position: 'relative', zIndex: 1 }}>{conteudo}</span>
        </span>
      </span>
    );
  };
  return (
    <div
      style={{
        fontFamily: FONTE.titulo,
        fontWeight: 800,
        fontSize: tamanho,
        letterSpacing: '-0.035em',
        lineHeight: 0.98,
        color: cor,
        textAlign: alinhar,
        ...style,
      }}
    >
      {palavras.map((w, i) => peca(w, i, false))}
      {peca(
        <span
          style={{
            fontFamily: FONTE.serif,
            fontStyle: 'italic',
            fontWeight: 400,
            letterSpacing: '-0.015em',
            fontSize: tamanho * 1.12,
            color: corDestaque,
          }}
        >
          {destaque}
        </span>,
        palavras.length,
        true,
      )}
    </div>
  );
};
