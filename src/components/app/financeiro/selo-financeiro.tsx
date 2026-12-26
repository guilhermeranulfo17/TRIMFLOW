import { ROTULO_STATUS_FINANCEIRO, type StatusFinanceiro } from '@/domain/financeiro';
import { cn } from '@/lib/utils';

/** Selo da situação financeira da festa (só tokens de estado). */
const CLASSE: Record<StatusFinanceiro, string> = {
  quitado: 'bg-sucesso/10 text-sucesso',
  em_dia: 'bg-info/10 text-info',
  atrasado: 'bg-erro/10 text-erro',
  sem_plano: 'bg-secondary text-secondary-foreground',
};

export function SeloFinanceiro({ status }: { status: StatusFinanceiro }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-5.5 items-center rounded-md px-1.5 text-xs font-medium whitespace-nowrap',
        CLASSE[status],
      )}
      data-testid="selo-financeiro"
      data-status={status}
    >
      {ROTULO_STATUS_FINANCEIRO[status]}
    </span>
  );
}
