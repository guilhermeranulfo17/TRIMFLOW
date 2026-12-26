import { AlarmClock, CalendarCheck, CalendarClock, ListTodo, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { filtrosParaUrl, type AtalhoCaixa, type FiltrosCaixa } from '@/domain/leads/filtros';
import { cn } from '@/lib/utils';
import { PendenteLink } from '../pendente-link';
import type { ResumoHoje } from '@/server/leads/carregar';

const ITENS: {
  atalho: AtalhoCaixa;
  rotulo: string;
  chave: keyof ResumoHoje;
  Icone: typeof ListTodo;
}[] = [
  { atalho: 'pre_reservas', rotulo: 'Pré-reservas', chave: 'preReservas', Icone: CalendarClock },
  { atalho: 'visitas', rotulo: 'Visitas', chave: 'visitas', Icone: CalendarCheck },
  { atalho: 'tarefas_hoje', rotulo: 'Tarefas de hoje', chave: 'tarefasHoje', Icone: ListTodo },
  { atalho: 'atrasadas', rotulo: 'Atrasadas', chave: 'atrasadas', Icone: AlarmClock },
  { atalho: 'novos', rotulo: 'Novos sem contato', chave: 'novos', Icone: UserPlus },
];

/** Topo "Hoje": contadores tocáveis que filtram a lista (tocar de novo tira o filtro). */
export function TopoHoje({ resumo, filtros }: { resumo: ResumoHoje; filtros: FiltrosCaixa }) {
  return (
    <nav
      aria-label="Hoje"
      className="rounded-card [scrollbar-width:none] overflow-x-auto border"
      data-testid="topo-hoje"
    >
      <ul className="bg-border grid w-max min-w-full auto-cols-fr grid-flow-col gap-px">
        {ITENS.map(({ atalho, rotulo, chave, Icone }) => {
          const ativo = filtros.atalho === atalho;
          const qs = filtrosParaUrl({ ...filtros, atalho: ativo ? undefined : atalho });
          const n = resumo[chave];
          return (
            <li key={atalho}>
              <Link
                href={`/app/leads${qs ? `?${qs}` : ''}`}
                aria-current={ativo ? 'true' : undefined}
                className={cn(
                  'focus-visible:ring-ring/50 flex h-full min-w-36 flex-col gap-1.5 px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
                  ativo
                    ? 'bg-accent ring-foreground/50 ring-1 ring-inset'
                    : 'bg-card hover:bg-accent',
                )}
                data-testid={`hoje-${atalho}`}
              >
                <span className="text-muted-foreground flex items-center gap-1.5 text-sm whitespace-nowrap">
                  <Icone className="size-3.5" aria-hidden />
                  {rotulo}
                  <PendenteLink className="ml-auto" />
                </span>
                <span
                  className={cn(
                    'text-2xl leading-none font-semibold tracking-tight tabular-nums',
                    n === 0 && 'text-muted-foreground',
                    atalho === 'atrasadas' && n > 0 && 'text-erro',
                  )}
                >
                  {n}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
