import { cn } from '@/lib/utils';

/**
 * Faixa de indicadores: um painel só, dividido por linhas finas (no lugar de vários cartões
 * soltos). As colunas vêm por classe (ex.: "grid-cols-2 lg:grid-cols-4").
 */
export function FaixaIndicadores({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('bg-border rounded-card grid gap-px overflow-hidden border', className)}
      {...props}
    >
      {children}
    </div>
  );
}

/** Um número da faixa: rótulo em cima, valor grande e um apoio curto embaixo. */
export function Indicador({
  rotulo,
  apoio,
  valorTestid,
  classeValor,
  className,
  children,
  ...props
}: {
  rotulo: React.ReactNode;
  apoio?: React.ReactNode;
  valorTestid?: string;
  classeValor?: string;
} & React.ComponentProps<'div'>) {
  return (
    <div className={cn('bg-card flex min-w-0 flex-col gap-1 px-4 py-3.5', className)} {...props}>
      <p className="text-muted-foreground text-sm">{rotulo}</p>
      <p
        className={cn(
          'text-xl leading-tight font-semibold tracking-tight break-words tabular-nums sm:text-2xl',
          classeValor,
        )}
        data-testid={valorTestid}
      >
        {children}
      </p>
      {apoio && <div className="text-muted-foreground mt-auto text-xs">{apoio}</div>}
    </div>
  );
}
