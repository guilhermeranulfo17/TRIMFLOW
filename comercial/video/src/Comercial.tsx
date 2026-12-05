import React from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from 'remotion';
import { CameraMotionBlur } from '@remotion/motion-blur';
import { CENA, COR, FPS } from './config';
import { carregarFontes } from './pecas/fontes';
import { Abertura } from './cenas/Abertura';
import { Interface } from './cenas/Interface';
import { Notebook } from './cenas/Notebook';
import { Assinatura } from './cenas/Assinatura';

carregarFontes();

/** Monta a cena só dentro da janela [início, fim] (tempos absolutos do config). */
const Janela: React.FC<{ de: readonly [number, number]; children: React.ReactNode }> = ({
  de,
  children,
}) => {
  const t = useCurrentFrame() / FPS;
  if (t < de[0] || t >= de[1]) return null;
  return <>{children}</>;
};

export const Comercial: React.FC<{ comAudio?: boolean }> = ({ comAudio = true }) => (
  <AbsoluteFill style={{ background: COR.preto }}>
    <Janela de={CENA.interface}>
      <Interface />
    </Janela>
    <Janela de={[CENA.abertura[0], CENA.transicao[1]]}>
      <CameraMotionBlur samples={8} shutterAngle={180}>
        <Abertura />
      </CameraMotionBlur>
    </Janela>
    <Janela de={CENA.notebook}>
      <Notebook />
    </Janela>
    <Janela de={CENA.assinatura}>
      <Assinatura />
    </Janela>
    {/* trilha final (npm run audio); sem ela, só a locução */}
    {comAudio ? <Audio src={staticFile('audio/mixagem.wav')} /> : null}
  </AbsoluteFill>
);
