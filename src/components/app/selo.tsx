import { cn } from '@/lib/utils';

export type TomSelo = 'neutro' | 'primario' | 'alerta' | 'erro' | 'sucesso' | 'info' | 'quente';

/** Tons dos selos do painel (fundo suave + texto; pares conferidos no teste de contraste). */
export const TOM_SELO: Record<TomSelo, string> = {
  neutro: 'bg-secondary text-secondary-foreground',
  primario: 'bg-primary/10 text-primary-texto',
  alerta: 'bg-alerta/10 text-alerta',
  erro: 'bg-erro/10 text-erro',
  sucesso: 'bg-sucesso/10 text-sucesso',
  info: 'bg-info/10 text-info',
  quente: 'bg-quente/10 text-quente',
};

/** Forma única dos selos: baixa, de canto curto, sem borda. */
export const CLASSE_SELO =
  'inline-flex min-h-5.5 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium whitespace-nowrap';

/** Selo de estado do painel (status, situação, etiqueta curta). */
export function Selo({
  tom = 'neutro',
  className,
  ...props
}: { tom?: TomSelo } & React.ComponentProps<'span'>) {
  return <span className={cn(CLASSE_SELO, TOM_SELO[tom], className)} {...props} />;
}
