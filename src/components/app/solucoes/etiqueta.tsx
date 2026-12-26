import { cn } from '@/lib/utils';

const TOM: Record<string, string> = {
  neutro: 'bg-secondary text-secondary-foreground',
  alerta: 'bg-alerta/10 text-alerta',
  sucesso: 'bg-sucesso/10 text-sucesso',
  erro: 'bg-erro/10 text-erro',
  info: 'bg-info/10 text-info',
};

/** Etiqueta de situação da solução (tokens de estado do tema). */
export function EtiquetaSolucao({ texto, tom }: { texto: string; tom: string }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-5.5 shrink-0 items-center rounded-md px-1.5 text-xs font-medium',
        TOM[tom] ?? TOM.neutro,
      )}
      data-testid="situacao-solucao"
    >
      {texto}
    </span>
  );
}
