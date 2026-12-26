import { cn } from '@/lib/utils';

/**
 * Bloco de conteúdo do painel (h2, ação opcional e corpo). `rente` tira o respiro lateral do
 * corpo, para listas com linhas de ponta a ponta.
 */
export function Bloco({
  id,
  titulo,
  acao,
  rente = false,
  className,
  children,
  ...props
}: {
  id: string;
  titulo: React.ReactNode;
  acao?: React.ReactNode;
  rente?: boolean;
} & Omit<React.ComponentProps<'section'>, 'id'>) {
  return (
    <section
      aria-labelledby={id}
      className={cn('bg-card rounded-card min-w-0 border', className)}
      {...props}
    >
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b py-1.5 pr-2 pl-4">
        <h2 id={id} className="text-sm font-semibold">
          {titulo}
        </h2>
        {acao}
      </div>
      <div className={rente ? undefined : 'p-4'}>{children}</div>
    </section>
  );
}
