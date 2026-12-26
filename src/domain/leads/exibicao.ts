import type { StatusLead } from '../publico/status-lead';

/** Cor do selo de status do lead (tokens de estado: valem nos temas claro e escuro). */
export const COR_STATUS_LEAD: Record<StatusLead, string> = {
  novo: 'bg-info/10 text-info',
  em_andamento: 'bg-secondary text-secondary-foreground',
  abandonou: 'bg-secondary text-muted-foreground',
  pre_reservado: 'bg-alerta/10 text-alerta',
  reservado: 'bg-sucesso/10 text-sucesso',
  frio: 'bg-secondary text-muted-foreground',
  perdido: 'bg-erro/10 text-erro',
  cancelado: 'bg-erro/10 text-erro',
  realizado: 'bg-secondary text-secondary-foreground',
};
