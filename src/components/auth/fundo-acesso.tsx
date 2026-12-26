import { VideoFundo } from './video-fundo';

/**
 * Metade esquerda das telas de acesso no PC: o vídeo da recepção do Orkestra (arquivo nosso em
 * public/acesso; a CSP só aceita mídia do próprio site), parado enquanto a página do formulário rola.
 */
export function FundoAcesso() {
  return (
    <div aria-hidden className="bg-card sticky top-0 hidden h-dvh overflow-hidden lg:block">
      <VideoFundo className="size-full object-cover object-[38%_center]" />
    </div>
  );
}
