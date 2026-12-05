import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { ALTURA, CAIXA, COR, FPS, INTERFACE, LARGURA, TEXTO } from '../config';
import { entreChaves, lim, mix, saida, suave } from '../pecas/anim';
import { ChaveCursor, Cursor, estadoCursor, ondasDe } from '../pecas/Cursor';
import { Frase } from '../pecas/Frase';
import { Foco, mapear, Recorte, Tela } from '../pecas/Tela';

type ChaveCamera = { t: number; foco: Foco; zoom: number };

function camera(t: number) {
  return entreChaves<ChaveCamera>(t, INTERFACE.camera as readonly ChaveCamera[], (a, b, p) => ({
    foco: { x: mix(a.foco.x, b.foco.x, p), y: mix(a.foco.y, b.foco.y, p) },
    // zoom em escala logarítmica: a aproximação parece constante
    zoom: Math.exp(mix(Math.log(a.zoom), Math.log(b.zoom), p)),
  }));
}

function capturaEm(t: number) {
  let atual = INTERFACE.quadros[0][1];
  for (const [t0, c] of INTERFACE.quadros) if (t >= t0) atual = c;
  return atual;
}

const CursorNaTela: React.FC<{
  pessoa: 'carla' | 'rafa' | 'bruno';
  chaves: readonly ChaveCursor[];
  t: number;
  foco: Foco;
  zoom: number;
}> = ({ pessoa, chaves, t, foco, zoom }) => {
  if (t < chaves[0].t - 0.2 || t > chaves[chaves.length - 1].t + 0.3) return null;
  const c = estadoCursor(t, chaves);
  const p = mapear(c, LARGURA, ALTURA, foco, zoom);
  return (
    <Cursor
      pessoa={pessoa}
      x={p.x}
      y={p.y}
      aperto={c.aperto}
      visivel={c.visivel}
      ondas={ondasDe(t, chaves)}
    />
  );
};

/** Interface real: capturas da Fase 2 trocadas no tempo, câmera e cursores da equipe. */
export const Interface: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const [iniBatidas, fimBatidas] = INTERFACE.batidas;
  const cam = camera(t);
  const captura = capturaEm(t);
  const emBatidas = t >= iniBatidas + 0.16 && t < fimBatidas - 0.02;

  return (
    <AbsoluteFill style={{ background: COR.gelo }}>
      {!emBatidas ? (
        <>
          <Tela
            captura={captura}
            largura={LARGURA}
            altura={ALTURA}
            foco={cam.foco}
            zoom={cam.zoom}
          />
          <Arrasto t={t} foco={cam.foco} zoom={cam.zoom} />
          {t < iniBatidas ? (
            <>
              <CursorNaTela
                pessoa="carla"
                chaves={INTERFACE.cursores.carla}
                t={t}
                foco={cam.foco}
                zoom={cam.zoom}
              />
              <CursorNaTela
                pessoa="rafa"
                chaves={INTERFACE.cursores.rafa}
                t={t}
                foco={cam.foco}
                zoom={cam.zoom}
              />
              <CursorNaTela
                pessoa="bruno"
                chaves={INTERFACE.cursores.bruno}
                t={t}
                foco={cam.foco}
                zoom={cam.zoom}
              />
            </>
          ) : (
            <Equipe t={t} foco={cam.foco} zoom={cam.zoom} />
          )}
        </>
      ) : null}
      <Batidas t={t} />
    </AbsoluteFill>
  );
};

/** O cartão da Ana (recorte real da captura) segue o cursor do Rafa enquanto ele arrasta. */
const Arrasto: React.FC<{ t: number; foco: Foco; zoom: number }> = ({ t, foco, zoom }) => {
  const { inicio, fim, captura } = INTERFACE.arrasto;
  if (t < inicio || t > fim + 0.08) return null;
  const c = estadoCursor(t, INTERFACE.cursores.rafa);
  const pega = { x: 928, y: 298 }; // onde o Rafa pegou o cartão (px CSS)
  const card = CAIXA.cardAnaProposta;
  const p = mapear(
    { x: c.x - (pega.x - card.x), y: c.y - (pega.y - card.y) },
    LARGURA,
    ALTURA,
    foco,
    zoom,
  );
  const levanta = interpolate(t, [inicio, inicio + 0.12, fim, fim + 0.08], [0, 1, 1, 0], lim);
  return (
    <Recorte
      captura={captura}
      caixa={card}
      k={p.k}
      style={{
        left: p.x,
        top: p.y,
        borderRadius: 14 * p.k,
        transform: `rotate(${levanta * 3}deg) scale(${1 + levanta * 0.04})`,
        boxShadow: `0 ${24 * levanta}px ${48 * levanta}px rgba(10,10,10,${0.28 * levanta})`,
        opacity: 0.25 + 0.75 * levanta,
      }}
    />
  );
};

/** "Toda a equipe na mesma tela.": os três cursores ao mesmo tempo sobre o funil. */
const Equipe: React.FC<{ t: number; foco: Foco; zoom: number }> = ({ t, foco, zoom }) => {
  const e = TEXTO.equipe;
  const caixa = interpolate(t, [e.inicio - 0.1, e.inicio + 0.25], [0, 1], {
    ...lim,
    easing: saida,
  });
  return (
    <>
      <CursorNaTela pessoa="carla" chaves={INTERFACE.equipe.carla} t={t} foco={foco} zoom={zoom} />
      <CursorNaTela pessoa="rafa" chaves={INTERFACE.equipe.rafa} t={t} foco={foco} zoom={zoom} />
      <CursorNaTela pessoa="bruno" chaves={INTERFACE.equipe.bruno} t={t} foco={foco} zoom={zoom} />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 70,
          transform: `translateX(-50%) translateY(${(1 - caixa) * 40}px)`,
          opacity: caixa,
          background: COR.preto,
          borderRadius: 40,
          padding: '30px 54px 34px',
          boxShadow: '0 30px 60px rgba(10,10,10,.25)',
          whiteSpace: 'nowrap',
        }}
      >
        <Frase
          t={t}
          inicio={e.inicio}
          antes={e.antes}
          destaque={e.destaque}
          tamanho={72}
          cor={COR.gelo}
          corDestaque={COR.limao}
        />
      </div>
    </>
  );
};

/** Três batidas em off-white: palavra grande à esquerda, a tela real numa janela à direita. */
const Batidas: React.FC<{ t: number }> = ({ t }) => {
  const [ini, fim] = INTERFACE.batidas;
  if (t < ini || t > fim) return null;
  // entra varrendo da direita, sai varrendo para a esquerda
  const entra = interpolate(t, [ini, ini + 0.2], [100, 0], { ...lim, easing: suave });
  const sai = interpolate(t, [fim - 0.2, fim], [0, 100], { ...lim, easing: suave });
  const batidas = TEXTO.batidas;
  const atual = batidas.reduce((acc, b, i) => (t >= b.inicio - 0.12 ? i : acc), 0);
  const janela = { x: 860, y: 130, w: 980, h: 820 };
  return (
    <AbsoluteFill style={{ clipPath: `inset(0 ${sai}% 0 ${entra}%)`, background: COR.gelo }}>
      {batidas.map((b, i) => {
        const proxima = batidas[i + 1];
        if (i < atual - 1 || i > atual) return null;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 150,
              top: 0,
              height: ALTURA,
              display: 'flex',
              alignItems: 'center',
              width: 700,
            }}
          >
            <Frase
              t={t}
              inicio={b.inicio}
              antes={b.antes}
              destaque={b.destaque}
              tamanho={150}
              cor={COR.preto}
              corDestaque={COR.preto}
              marcador
              alinhar="left"
              saidaEm={proxima ? proxima.inicio - 0.12 : undefined}
            />
          </div>
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: janela.x,
          top: janela.y,
          width: janela.w,
          height: janela.h,
          borderRadius: 32,
          overflow: 'hidden',
          background: COR.branco,
          boxShadow: '0 40px 90px rgba(10,10,10,.18), 0 0 0 1px rgba(10,10,10,.06)',
          transform: `translateX(${interpolate(t, [ini, ini + 0.4], [120, 0], { ...lim, easing: saida })}px)`,
        }}
      >
        {batidas.map((b, i) => {
          const chega = interpolate(t, [b.inicio - 0.14, b.inicio + 0.18], [1, 0], {
            ...lim,
            easing: saida,
          });
          if (i > atual || i < atual - 1) return null;
          const deriva = interpolate(t, [b.inicio, b.inicio + 1.2], [0, 1], lim);
          return (
            <Tela
              key={i}
              captura={b.captura}
              largura={janela.w}
              altura={janela.h}
              foco={{ x: b.foco.x + deriva * 20, y: b.foco.y }}
              zoom={b.zoom * (1 + deriva * 0.04)}
              style={{ transform: `translateY(${chega * 100}%)` }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
