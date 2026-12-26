import { cn } from '@/lib/utils';

/*
 * Listas do painel (Clientes, Contratos, Financeiro…): linhas com colunas alinhadas no
 * computador e em duas colunas no celular (a ordem de cada valor vem por `order-*`). A mesma classe de colunas vale no cabeçalho e nas linhas.
 */
export const CLASSE_LISTA = 'bg-card rounded-card divide-y overflow-hidden border';

export const CLASSE_LINHA =
  'hover:bg-accent/50 focus-visible:bg-accent grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 px-4 py-3 transition-colors focus-visible:outline-none lg:gap-4';

/** Nomes das colunas (só no computador; no celular cada valor já vem com o texto dele). */
export function CabecalhoLista({
  colunas,
  className,
}: {
  colunas: { rotulo: string; direita?: boolean }[];
  className: string;
}) {
  return (
    <div
      className={cn(
        'text-muted-foreground bg-muted/50 hidden gap-4 px-4 py-2 text-xs font-medium lg:grid',
        className,
      )}
      aria-hidden
    >
      {colunas.map((c, i) => (
        <span key={i} className={cn(c.direita && 'text-right')}>
          {c.rotulo}
        </span>
      ))}
    </div>
  );
}
