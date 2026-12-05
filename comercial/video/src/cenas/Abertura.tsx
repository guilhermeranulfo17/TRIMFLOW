import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { COR, FALA, FPS, TEXTO } from '../config';
import { entrada, lim, mix, mola, prog, saida, suave } from '../pecas/anim';
import { Frase } from '../pecas/Frase';
import { Simbolo } from '../pecas/Marca';

/*
 * Abertura e transição (0 a 6,75 s), fundo preto da landing. Os ícones são desenhos genéricos
 * originais (folha de orçamento, calendário, planilha, balão de conversa, bilhete), nunca logos.
 */

const PAPEL = '#F4F4EE';
const LINHA = '#C9C9BE';

const FolhaOrcamento = () => (
  <svg width="190" height="240" viewBox="0 0 190 240">
    <rect x="0" y="0" width="190" height="240" rx="18" fill={PAPEL} />
    <rect x="22" y="26" width="90" height="14" rx="7" fill="#0A0A0A" />
    {[64, 88, 112, 136].map((y) => (
      <g key={y}>
        <rect x="22" y={y} width="96" height="9" rx="4.5" fill={LINHA} />
        <rect x="136" y={y} width="32" height="9" rx="4.5" fill={LINHA} />
      </g>
    ))}
    <rect x="22" y="176" width="146" height="40" rx="12" fill={COR.limao} />
    <rect x="36" y="191" width="56" height="10" rx="5" fill="#0A0A0A" />
  </svg>
);

const Calendario = () => (
  <svg width="220" height="210" viewBox="0 0 220 210">
    <rect x="0" y="0" width="220" height="210" rx="20" fill={PAPEL} />
    <rect x="0" y="0" width="220" height="50" rx="20" fill={COR.verde} />
    <rect x="0" y="30" width="220" height="20" fill={COR.verde} />
    <rect x="52" y="-10" width="12" height="32" rx="6" fill="#0A0A0A" />
    <rect x="156" y="-10" width="12" height="32" rx="6" fill="#0A0A0A" />
    {Array.from({ length: 4 }).map((_, l) =>
      Array.from({ length: 5 }).map((__, c) => (
        <rect
          key={`${l}-${c}`}
          x={22 + c * 37}
          y={68 + l * 34}
          width="26"
          height="22"
          rx="6"
          fill={l === 2 && c === 3 ? '#0A0A0A' : LINHA}
        />
      )),
    )}
  </svg>
);

const Planilha = () => (
  <svg width="230" height="180" viewBox="0 0 230 180">
    <rect x="0" y="0" width="230" height="180" rx="16" fill={PAPEL} />
    <rect x="0" y="0" width="230" height="36" rx="16" fill="#D9D9CF" />
    <rect x="0" y="20" width="230" height="16" fill="#D9D9CF" />
    {[0, 1, 2, 3].map((l) => (
      <line
        key={`l${l}`}
        x1="0"
        x2="230"
        y1={72 + l * 36}
        y2={72 + l * 36}
        stroke={LINHA}
        strokeWidth="2"
      />
    ))}
    {[1, 2, 3].map((c) => (
      <line
        key={`c${c}`}
        x1={c * 57.5}
        x2={c * 57.5}
        y1="0"
        y2="180"
        stroke={LINHA}
        strokeWidth="2"
      />
    ))}
    <rect x="66" y="82" width="40" height="16" rx="4" fill={COR.limao} />
  </svg>
);

const Balao = () => (
  <svg width="210" height="170" viewBox="0 0 210 170">
    <path
      d="M24 0 H186 A24 24 0 0 1 210 24 V110 A24 24 0 0 1 186 134 H78 L40 168 L46 134 H24 A24 24 0 0 1 0 110 V24 A24 24 0 0 1 24 0 Z"
      fill={PAPEL}
    />
    <circle cx="64" cy="67" r="12" fill="#0A0A0A" />
    <circle cx="105" cy="67" r="12" fill="#0A0A0A" />
    <circle cx="146" cy="67" r="12" fill="#0A0A0A" />
  </svg>
);

const Bilhete = () => (
  <svg width="180" height="180" viewBox="0 0 180 180">
    <path
      d="M0 14 A14 14 0 0 1 14 0 H166 A14 14 0 0 1 180 14 V132 L132 180 H14 A14 14 0 0 1 0 166 Z"
      fill="#E6F7B7"
    />
    <path d="M132 180 V146 A14 14 0 0 1 146 132 H180 Z" fill="#C9E58A" />
    {[40, 66, 92].map((y) => (
      <rect key={y} x="22" y={y} width={y === 92 ? 80 : 130} height="9" rx="4.5" fill="#8FB04A" />
    ))}
  </svg>
);

const ICONES = [
  { el: <FolhaOrcamento />, em: FALA.orcamentos + 0.05, x: 420, y: 330, r: -9 },
  { el: <Calendario />, em: FALA.agenda + 0.05, x: 1500, y: 320, r: 8 },
  { el: <Planilha />, em: FALA.tudo + 0.02, x: 380, y: 780, r: 7 },
  { el: <Balao />, em: FALA.tudo + 0.12, x: 1540, y: 780, r: -7 },
  { el: <Bilhete />, em: FALA.tudo + 0.22, x: 960, y: 150, r: -5 },
];

const CENTRO = { x: 960, y: 760 };

export const Abertura: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const frases = TEXTO.abertura;
  const pergunta = TEXTO.pergunta;

  // ícones: espalham em "espalhado", juntam em "junto?" e viram o símbolo
  const espalha = prog(t, FALA.espalhado, FALA.espalhadoFim + 0.4, suave);
  const junta = prog(t, FALA.junto - 0.05, FALA.juntoFim + 0.3, Easing3);
  const simbolo = mola(t, FALA.juntoFim + 0.22, 0.6);
  const sobe = prog(t, 5.95, 6.25, suave); // símbolo vai ao centro
  const mergulho = prog(t, 6.2, 6.62, entrada); // atravessa o "O"
  const escalaSimbolo = mix(1, 1.5, sobe) * Math.exp(mergulho * Math.log(70));
  const ySimbolo = mix(CENTRO.y, 540, sobe);

  return (
    <AbsoluteFill
      style={{
        background: COR.preto,
        overflow: 'hidden',
        opacity: interpolate(t, [6.56, 6.75], [1, 0], lim),
      }}
    >
      {/* brilho do limão bem discreto no fundo */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 60% at 50% ${mix(60, 70, junta)}%, rgba(192,240,90,${0.07 + junta * 0.08}), transparent 70%)`,
        }}
      />
      {ICONES.map((ic, i) => {
        const pop = mola(t, ic.em, 0.5);
        if (pop <= 0) return null;
        const flutua = Math.sin(t * 1.6 + i * 1.7) * 8;
        const fora = {
          x: ic.x + (ic.x - 960) * 0.16 * espalha,
          y: ic.y + (ic.y - 540) * 0.2 * espalha,
        };
        const x = mix(fora.x, CENTRO.x, junta);
        const y = mix(fora.y + flutua, CENTRO.y, junta);
        const r =
          ic.r * (1 + espalha * 0.9) * (1 - junta) + Math.sin(t * 1.2 + i) * 2 * (1 - junta);
        const s = Math.min(pop, 1.08) * mix(1, 0.32, junta);
        const some = interpolate(t, [FALA.juntoFim + 0.18, FALA.juntoFim + 0.32], [1, 0], lim);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              transform: `translate(-50%, -50%) rotate(${r}deg) scale(${s})`,
              opacity: some,
              filter: 'drop-shadow(0 30px 40px rgba(0,0,0,.45))',
            }}
          >
            {ic.el}
          </div>
        );
      })}

      {/* frases da abertura, uma de cada vez */}
      {frases.map((f, i) => {
        const proxima = i < frases.length - 1 ? frases[i + 1].inicio - 0.08 : FALA.eSe - 0.1;
        if (t < f.inicio - 0.05 || t > proxima + 0.3) return null;
        return (
          <AbsoluteFill key={i} style={{ alignItems: 'center', justifyContent: 'center' }}>
            <Frase
              t={t}
              inicio={f.inicio}
              antes={f.antes}
              destaque={f.destaque}
              tamanho={150}
              cor={COR.gelo}
              corDestaque={COR.limao}
              saidaEm={proxima}
            />
          </AbsoluteFill>
        );
      })}

      {/* a pergunta */}
      {t >= FALA.eSe - 0.05 && t < 6.3 ? (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            transform: `translateY(${-90 * junta}px)`,
          }}
        >
          <Frase
            t={t}
            inicio={FALA.eSe}
            antes={pergunta.antes}
            destaque={pergunta.destaque}
            tamanho={132}
            cor={COR.gelo}
            corDestaque={COR.limao}
            saidaEm={5.9}
          />
        </AbsoluteFill>
      ) : null}

      {/* o símbolo nasce dos ícones e a câmera atravessa o "O" */}
      {simbolo > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: 960,
            top: ySimbolo,
            transform: `translate(-50%, -50%) scale(${Math.max(simbolo, 0) * escalaSimbolo})`,
          }}
        >
          <Simbolo
            tamanho={170}
            style={{
              display: 'block',
              filter: mergulho > 0 ? undefined : 'drop-shadow(0 24px 50px rgba(192,240,90,.25))',
            }}
          />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const Easing3 = saida;
