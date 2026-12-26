import { cn } from '@/lib/utils';

/** Bolinha com o número de pendências (ex.: falta turno ou pacote com preço). */
export function BadgePendencia({
  quantidade,
  className,
}: {
  quantidade: number;
  className?: string;
}) {
  if (quantidade <= 0) return null;
  return (
    <span
      className={cn(
        'bg-alerta/15 text-alerta inline-grid min-w-5 place-items-center rounded-md px-1 text-[11px] leading-5 font-semibold tabular-nums',
        className,
      )}
      aria-label={`${quantidade} ${quantidade === 1 ? 'pendência' : 'pendências'}`}
    >
      {quantidade}
    </span>
  );
}
