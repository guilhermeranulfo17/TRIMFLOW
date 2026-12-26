import { Button } from '@/components/ui/button';
import { Bell, Settings2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MarcarTodosLidos } from '@/components/app/avisos/marcar-todos';
import { EmptyState } from '@/components/app/empty-state';
import { TituloPagina } from '@/components/app/titulo-pagina';
import { cn } from '@/lib/utils';
import { exigirSessao } from '@/server/auth/sessao';
import { listarAvisos } from '@/server/avisos/carregar';

export const metadata: Metadata = { title: 'Avisos' };

/** Histórico de avisos dos últimos 30 dias (não lidos primeiro). */
export default async function AvisosPage() {
  const usuario = await exigirSessao();
  const avisos = await listarAvisos(usuario, { dias: 30 });
  const naoLidos = avisos.filter((a) => !a.lido).length;
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <TituloPagina
        className="mb-0"
        acoes={
          <>
            <MarcarTodosLidos desabilitado={naoLidos === 0} />
            <Button asChild variant="outline">
              <Link href="/app/conta/avisos">
                <Settings2 aria-hidden />
                Preferências
              </Link>
            </Button>
          </>
        }
      >
        Avisos
      </TituloPagina>
      {avisos.length === 0 ? (
        <EmptyState icone={Bell} titulo="Nenhum aviso nos últimos 30 dias">
          Você é avisado quando houver ação a tomar: pré-reserva pedida, visita pedida, pré-reserva
          vencendo e o resumo do dia.
        </EmptyState>
      ) : (
        <ul
          className="bg-card rounded-card divide-y overflow-hidden border"
          data-testid="historico-avisos"
        >
          {avisos.map((a) => (
            <li key={a.id} data-testid="item-aviso">
              <Link
                href={a.caminho}
                className={cn(
                  'hover:bg-accent/50 flex gap-3 px-4 py-3 transition-colors',
                  a.lido && 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'mt-1.5 size-1.5 shrink-0 rounded-full',
                    a.lido ? 'bg-transparent' : 'bg-primary-texto',
                  )}
                  aria-label={a.lido ? undefined : 'Não lido'}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{a.titulo}</span>
                  <span className="text-muted-foreground block text-sm">{a.corpo}</span>
                  <span className="text-muted-foreground block text-xs">{a.quando}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
