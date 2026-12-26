import { Button } from '@/components/ui/button';
import { Selo } from '@/components/app/selo';
import { PendenteLink } from '@/components/app/pendente-link';
import { CLASSE_SEGMENTADO, classeSegmento } from '@/components/app/segmentado';
import { Columns3, Inbox, List, ListTodo, UsersRound } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState } from '@/components/app/empty-state';
import { LembretePush } from '@/components/app/avisos/lembrete-push';
import { ChecklistPainel } from '@/components/app/onboarding/checklist-painel';
import { FiltrosCaixa } from '@/components/app/leads/filtros-caixa';
import { FunilLeads } from '@/components/app/leads/funil-leads';
import { ListaCaixa } from '@/components/app/leads/lista-caixa';
import { TopoHoje } from '@/components/app/leads/topo-hoje';
import { podeEscrever } from '@/domain/cobranca/situacao';
import {
  contarFiltros,
  filtrosDaUrl,
  filtrosParaUrl,
  type FiltrosCaixa as Filtros,
} from '@/domain/leads/filtros';
import { cn } from '@/lib/utils';
import { exigirSessao } from '@/server/auth/sessao';
import { comUsuario } from '@/server/db/tenant';
import { listarCaixa, resumoHoje, usuariosDaEmpresa } from '@/server/leads/carregar';
import { carregarFunil } from '@/server/leads/funil';
import { carregarChecklist } from '@/server/onboarding/carregar';

export const metadata: Metadata = { title: 'Início' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Início (tela inicial do painel, §89): o funil em colunas (Kanban) por padrão; na "Lista", o
 * topo "Hoje" e a caixa priorizada (pré-reserva > visita > tarefa > quente > novo > em
 * andamento). Filtros e busca vivem na URL.
 */
export default async function LeadsPage({ searchParams }: Props) {
  const busca = await searchParams;
  // Links antigos (?lead=) abrem a página do lead.
  if (typeof busca.lead === 'string' && /^[0-9a-f-]{36}$/i.test(busca.lead)) {
    redirect(`/app/leads/${busca.lead}`);
  }
  const usuario = await exigirSessao();
  const filtros = filtrosDaUrl(busca);
  // Sem Suspense nem loading.tsx na página: depois de uma ação, o conteúdo dentro deles nem
  // sempre era trocado pelo novo (ARQUITETURA §60). O retorno imediato fica no link clicado
  // (PendenteLink) e nos filtros (transição).
  // Tudo numa transação só (uma leva em pipeline). A página não usa o contexto do painel: ele
  // fica no layout, atrás de Suspense.
  const funil = filtros.visao !== 'lista';
  const [resumo, pagina, colunas, usuarios, checklist] = await comUsuario(usuario.id, (tx) =>
    Promise.all([
      resumoHoje(usuario, tx),
      funil ? null : listarCaixa(usuario, filtros, null, 30, tx),
      funil ? carregarFunil(usuario, filtros, tx) : null,
      usuariosDaEmpresa(usuario, tx),
      carregarChecklist(usuario, tx),
    ]),
  );
  const semFiltro = contarFiltros(filtros) === 0 && !filtros.busca && !filtros.atalho;
  const vazioTotal = semFiltro && (pagina ? pagina.cartoes.length === 0 : false);
  const somenteLeitura = usuario.empresa.demo || !podeEscrever(usuario.empresa.situacao);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[1.375rem] leading-8 font-semibold tracking-[-0.02em]">Início</h1>
        <div className="flex gap-2">
          {/* no celular Clientes não cabe na barra de baixo: o atalho fica aqui */}
          <Button asChild variant="outline" className="md:hidden">
            <Link href="/app/clientes" data-testid="atalho-clientes">
              <UsersRound aria-hidden />
              Clientes
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/app/tarefas">
              <ListTodo aria-hidden />
              Tarefas
              {resumo.atrasadas + resumo.tarefasHoje > 0 && (
                <Selo tom={resumo.atrasadas > 0 ? 'erro' : 'alerta'} className="tabular-nums">
                  {resumo.atrasadas + resumo.tarefasHoje}
                </Selo>
              )}
            </Link>
          </Button>
        </div>
      </div>
      <ChecklistPainel usuario={usuario} checklist={checklist} />
      <LembretePush />
      {!funil && <TopoHoje resumo={resumo} filtros={filtros} />}
      <FiltrosCaixa
        filtros={filtros}
        usuarios={usuarios}
        visao={<AlternarVisao filtros={filtros} />}
      />
      {colunas ? (
        <FunilLeads colunas={colunas} somenteLeitura={somenteLeitura} />
      ) : vazioTotal || !pagina ? (
        <EmptyState icone={Inbox} titulo="Caixa em dia">
          Nenhum lead em negociação agora. Quando alguém montar um orçamento pelo seu link, ou você
          criar um pelo botão <strong>+ Orçamento</strong>, ele aparece aqui na ordem de quem
          atender primeiro. Divulgue seu link em{' '}
          <Link
            href="/app/empresa/link"
            className="text-primary-texto font-medium underline-offset-2 hover:underline"
          >
            Minha empresa
          </Link>
          .
        </EmptyState>
      ) : (
        // key: os filtros mudaram, a lista recomeça do topo
        <ListaCaixa key={filtrosParaUrl(filtros)} inicial={pagina} filtros={filtros} />
      )}
    </div>
  );
}

/** Funil (onde está cada negociação, o padrão) ou Lista (quem atender primeiro), mesmos filtros. */
function AlternarVisao({ filtros }: { filtros: Filtros }) {
  const opcoes = [
    { visao: undefined, rotulo: 'Funil', Icone: Columns3 },
    { visao: 'lista' as const, rotulo: 'Lista', Icone: List },
  ];
  return (
    <nav aria-label="Visão dos leads" className={cn(CLASSE_SEGMENTADO, 'max-sm:w-full')}>
      {opcoes.map(({ visao, rotulo, Icone }) => {
        const ativo = filtros.visao === visao;
        // o atalho do topo "Hoje" só existe na lista
        const qs = filtrosParaUrl({
          ...filtros,
          visao,
          atalho: visao ? filtros.atalho : undefined,
        });
        return (
          <Link
            key={rotulo}
            href={`/app/leads${qs ? `?${qs}` : ''}`}
            aria-current={ativo ? 'page' : undefined}
            className={classeSegmento(ativo, 'max-sm:flex-1')}
            data-testid={`visao-${visao ?? 'funil'}`}
          >
            <Icone className="size-4" aria-hidden /> {rotulo}
            <PendenteLink />
          </Link>
        );
      })}
    </nav>
  );
}
