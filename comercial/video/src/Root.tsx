import React from 'react';
import { Composition } from 'remotion';
import { Comercial } from './Comercial';
import { ALTURA, DURACAO, FPS, LARGURA } from './config';

export const Root: React.FC = () => (
  <Composition
    id="Comercial"
    component={Comercial}
    durationInFrames={DURACAO}
    fps={FPS}
    width={LARGURA}
    height={ALTURA}
    defaultProps={{ comAudio: true }}
  />
);
