import { FileSignature } from 'lucide-react';
import { ROTULO_STATUS, type StatusContrato } from '@/domain/contratos/estados';
import { cn } from '@/lib/utils';

/*
 * Selo do status do contrato (lista, detalhe, lead e Agenda). Só tokens de estado (alerta,
 * sucesso, info, erro): nada de cor fixa.
 */

const CLASSE: Record<StatusContrato, string> = {
  rascunho: 'bg-secondary text-secondary-foreground',
  enviado: 'bg-info/10 text-info',
  assinado_cliente: 'bg-info/10 text-info',
  concluido: 'bg-sucesso/10 text-sucesso',
  recusado: 'bg-alerta/10 text-alerta',
  expirado: 'bg-alerta/10 text-alerta',
  cancelado: 'bg-secondary text-secondary-foreground',
};

/** Texto curto para a Agenda (ao lado de "Reservado"). */
const CURTO: Record<StatusContrato, string> = {
  rascunho: 'Contrato em rascunho',
  enviado: 'Contrato enviado',
  assinado_cliente: 'Contrato assinado',
  concluido: 'Contrato assinado',
  recusado: 'Contrato: pediu ajuste',
  expirado: 'Contrato: link vencido',
  cancelado: 'Contrato cancelado',
};

export function SeloStatusContrato({
  status,
  curto = false,
  className,
}: {
  status: StatusContrato;
  /** texto com "Contrato" (Agenda e reserva) */
  curto?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-5.5 items-center gap-1 rounded-md px-1.5 text-xs font-medium whitespace-nowrap',
        CLASSE[status],
        className,
      )}
      data-testid="selo-contrato"
      data-status={status}
    >
      {curto && <FileSignature className="size-3.5" aria-hidden />}
      {curto ? CURTO[status] : ROTULO_STATUS[status]}
    </span>
  );
}
