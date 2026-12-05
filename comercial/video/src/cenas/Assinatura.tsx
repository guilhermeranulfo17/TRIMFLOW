import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { CENA, COR, FALA, FONTE, FPS, INTERFACE, TEXTO } from '../config';
import { lim, mola, prog, suave } from '../pecas/anim';
import { Cursor, estadoCursor, ondasDe } from '../pecas/Cursor';
import { Logotipo, Simbolo } from '../pecas/Marca';

/** Assinatura em off-white: marca oficial, o botão da landing e "14 dias grátis, sem cartão." */
export const Assinatura: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const ini = CENA.assinatura[0];
  const raio = interpolate(t, [ini, ini + 0.3], [0, 1300], { ...lim, easing: suave });
  const marca = prog(t, FALA.orquestra - 0.1, FALA.orquestra + 0.45);
  const simbolo = mola(t, FALA.orquestra - 0.15, 0.6);
  const botao = mola(t, FALA.comece, 0.55);
  const nota = prog(t, FALA.comece + 0.55, FALA.comece + 1.0);
  const site = prog(t, FALA.gratisFim + 0.4, FALA.gratisFim + 0.9);
  const cursor = estadoCursor(t, INTERFACE.cliqueFinal);
  const aperto = cursor.aperto;
  const sobre = interpolate(t, [22.75, 22.95], [0, 1], lim);

  return (
    <AbsoluteFill style={{ background: COR.gelo, clipPath: `circle(${raio}px at 50% 50%)` }}>
      <div
        style={{
          position: 'absolute',
          top: 300,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 40,
        }}
      >
        <div
          style={{ transform: `scale(${simbolo}) rotate(${(1 - Math.min(simbolo, 1)) * -12}deg)` }}
        >
          <Simbolo tamanho={132} style={{ display: 'block' }} />
        </div>
        <div style={{ overflow: 'hidden', paddingTop: 6, paddingBottom: 6 }}>
          <div style={{ transform: `translateY(${(1 - marca) * 110}%)` }}>
            <Logotipo largura={700} cor={COR.preto} style={{ display: 'block' }} />
          </div>
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          top: 590,
          left: '50%',
          transform: `translate(-50%, -50%) scale(${(0.6 + 0.4 * botao) * (1 - aperto * 0.04) * (1 + sobre * 0.02)})`,
          opacity: Math.min(1, botao * 2),
          background:
            sobre > 0 ? `rgb(${10 + 18 * sobre},${10 + 18 * sobre},${10 + 18 * sobre})` : COR.preto,
          color: COR.limao,
          borderRadius: 42,
          height: 104,
          padding: '0 56px',
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          fontFamily: FONTE.titulo,
          fontWeight: 800,
          fontSize: 40,
          letterSpacing: '-0.01em',
          whiteSpace: 'nowrap',
          boxShadow: '0 30px 60px rgba(10,10,10,.18)',
        }}
      >
        {TEXTO.assinatura.botao}
        {/* seta da landing: ArrowDown girada -90° */}
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke={COR.limao}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transform: `rotate(-90deg) translateY(${sobre * 4}px)` }}
        >
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </svg>
      </div>

      <div
        style={{
          position: 'absolute',
          top: 700,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONTE.titulo,
          fontWeight: 600,
          fontSize: 38,
          color: COR.preto,
          opacity: nota * 0.85,
          transform: `translateY(${(1 - nota) * 24}px)`,
        }}
      >
        {TEXTO.assinatura.nota}
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: 70,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONTE.titulo,
          fontWeight: 600,
          fontSize: 30,
          color: COR.verdeEscuro,
          opacity: site,
          letterSpacing: '0.01em',
        }}
      >
        {TEXTO.assinatura.site}
      </div>

      <Cursor
        pessoa="carla"
        x={cursor.x}
        y={cursor.y}
        aperto={aperto}
        visivel={cursor.visivel}
        ondas={ondasDe(t, INTERFACE.cliqueFinal)}
      />
    </AbsoluteFill>
  );
};
