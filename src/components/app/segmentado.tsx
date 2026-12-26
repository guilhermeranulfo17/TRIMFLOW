import { cn } from '@/lib/utils';

/*
 * Controle segmentado do painel (visões, períodos, etapas): trilho discreto e a opção ativa em
 * relevo neutro. O limão fica para a ação; aqui só se escolhe o que ver.
 */
export const CLASSE_SEGMENTADO =
  'bg-muted rounded-control inline-flex w-fit max-w-full gap-0.5 overflow-x-auto border p-0.5 [scrollbar-width:none]';

export function classeSegmento(ativo: boolean, className?: string): string {
  return cn(
    'inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none denso:min-h-7.5',
    ativo
      ? 'bg-card text-foreground ring-border shadow-sm ring-1 dark:bg-secondary'
      : 'text-muted-foreground hover:text-foreground',
    className,
  );
}

/** Opção de filtro que liga e desliga (chip): neutra desligada, contorno forte ligada. */
export function classeFiltro(ativo: boolean, className?: string): string {
  return cn(
    'rounded-control inline-flex min-h-10 items-center gap-1.5 border px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none denso:min-h-8 denso:px-2.5',
    ativo
      ? 'border-foreground/60 bg-accent text-foreground'
      : 'bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
    className,
  );
}

/** Opção grande de escolha única (cartões de rádio): a escolhida ganha contorno limão. */
export function classeOpcao(ativo: boolean, className?: string): string {
  return cn(
    'rounded-control border p-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
    ativo ? 'border-primary-texto bg-primary/10' : 'bg-card hover:bg-accent',
    className,
  );
}
