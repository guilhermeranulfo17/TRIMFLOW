import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { PendenteLink } from './pendente-link';

/**
 * Cabeçalho único das telas do painel: voltar (opcional), título, apoio e ações à direita. Todas
 * as telas começam no mesmo lugar e com o mesmo tamanho.
 */
export function TituloPagina({
  children,
  descricao,
  acoes,
  voltar,
  selo,
  className,
}: {
  children: React.ReactNode;
  /** selos de situação ao lado do título (fora do h1) */
  selo?: React.ReactNode;
  descricao?: React.ReactNode;
  acoes?: React.ReactNode;
  voltar?: { href: string; rotulo: string };
  className?: string;
}) {
  return (
    <header className={cn('mb-5 flex flex-col gap-1', className)}>
      {voltar && <VoltarPara {...voltar} />}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className="text-[1.375rem] leading-8 font-semibold tracking-[-0.02em] break-words">
              {children}
            </h1>
            {selo}
          </div>
          {descricao && (
            <p className="text-muted-foreground max-w-prose text-sm text-pretty">{descricao}</p>
          )}
        </div>
        {acoes && (
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:flex-wrap-reverse max-sm:*:flex-1">
            {acoes}
          </div>
        )}
      </div>
    </header>
  );
}

/** Link de volta à lista de onde a tela veio. */
export function VoltarPara({ href, rotulo }: { href: string; rotulo: string }) {
  return (
    <Link
      href={href}
      className="text-muted-foreground hover:text-foreground denso:min-h-7 denso:mt-0 -mt-3 -ml-0.5 inline-flex min-h-11 w-fit items-center gap-1.5 text-sm transition-colors"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {rotulo}
      <PendenteLink />
    </Link>
  );
}

/** Título de seção dentro de uma tela (h2), com ação opcional à direita. */
export function TituloSecao({
  id,
  children,
  descricao,
  acao,
}: {
  id?: string;
  children: React.ReactNode;
  descricao?: React.ReactNode;
  acao?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-semibold tracking-[-0.01em]">
          {children}
        </h2>
        {descricao && <p className="text-muted-foreground text-sm">{descricao}</p>}
      </div>
      {acao}
    </div>
  );
}
