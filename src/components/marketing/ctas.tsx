import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const BASE =
  'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-control px-5 py-3 text-center text-base leading-tight font-semibold transition-colors focus-visible:ring-[3px] focus-visible:outline-none';

/** Botão limão da landing (a mesma forma para o topo e para a chamada final). */
export const BOTAO_LANDING = cn(
  BASE,
  'bg-[var(--ld-limao)] text-[#0a0a0a] hover:bg-[#cdf57a] focus-visible:ring-white/70',
);

/** Segunda opção, em contorno (fundo escuro). */
export const BOTAO_LANDING_CONTORNO = cn(
  BASE,
  'border border-white/20 text-white hover:border-white/40 hover:bg-white/5 focus-visible:ring-white/70',
);

/** Vai ao cadastro e conta o clique (data-cta-teste, ver RastreioLanding). */
export function BotaoTeste({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href="/cadastro" data-cta-teste className={cn(BOTAO_LANDING, className)}>
      <span>{children}</span>
      <ArrowRight className="size-4 shrink-0" aria-hidden />
    </Link>
  );
}
