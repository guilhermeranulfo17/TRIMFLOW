'use client';

import { useEffect, useRef } from 'react';

/**
 * Vídeo das telas de acesso (arquivo nosso em public/acesso, sem som). Só é baixado onde aparece
 * (a partir de 1024 px). Com movimento reduzido ou economia de dados, fica na primeira imagem.
 */
export function VideoFundo({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const economia = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    if (economia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!matchMedia('(min-width: 1024px)').matches) return;
    video.play().catch(() => {});
  }, []);

  return (
    <video
      ref={ref}
      className={className}
      muted
      loop
      playsInline
      preload="none"
      poster="/acesso/fundo.webp"
      aria-hidden
      tabIndex={-1}
      disablePictureInPicture
    >
      <source src="/acesso/fundo.webm" type="video/webm" />
      <source src="/acesso/fundo.mp4" type="video/mp4" />
    </video>
  );
}
