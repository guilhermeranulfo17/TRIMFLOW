import { FileSignature, FileText, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SeloStatusContrato } from '@/components/app/contratos/selo-contrato';
import { AbasUrl } from '@/components/app/abas-url';
import { EmptyState } from '@/components/app/empty-state';
import { CabecalhoLista, CLASSE_LINHA, CLASSE_LISTA } from '@/components/app/lista';
import { PendenteLink } from '@/components/app/pendente-link';
import { Selo } from '@/components/app/selo';
import { TituloPagina } from '@/components/app/titulo-pagina';
import { Button } from '@/components/ui/button';
import { formatData, formatDataHora } from '@/domain/dates';
import {
  FILTROS_CONTRATO,
  ROTULO_FILTRO_CONTRATO,
  filtroContratoDaUrl,
} from '@/domain/contratos/painel';
import { formatBRL } from '@/domain/money';
import { cn } from '@/lib/utils';
import { exigirPerfil } from '@/server/auth/guards';
import { carregarListaContratos, type LinhaContrato } from '@/server/contratos/painel';

export const metadata: Metadata = { title: 'Contratos' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** O que mostrar embaixo do nome: o momento mais importante do status. */
function quando(c: LinhaContrato, fuso: string): string {
  switch (c.status) {
    case 'concluido':
      return c.concluidoEm ? `Assinado em ${formatDataHora(c.concluidoEm, fuso)}` : 'Assinado';
    case 'enviado':
      return c.expiraEm
        ? `${c.visualizadoEm ? 'Aberto pelo cliente' : 'Ainda não aberto'} · link até ${formatData(c.expiraEm, fuso)}`
        : 'Aguardando assinatura';
    case 'expirado':
      return 'O link venceu sem assinatura';
    case 'recusado':
      return 'O cliente pediu ajuste';
    default:
      return c.enviadoEm ? `Enviado em ${formatDataHora(c.enviadoEm, fuso)}` : '';
  }
}

const COLUNAS = 'lg:grid-cols-[minmax(0,1.4fr)_7rem_7rem_8rem_minmax(0,1.8fr)_9rem]';

/** Contratos do buffet (só o dono): filtros por status, mais recentes primeiro. */
export default async function ContratosPage({ searchParams }: Props) {
  const dono = await exigirPerfil('dono');
  const filtro = filtroContratoDaUrl((await searchParams).status);
  const { contratos, contagem } = await carregarListaContratos(dono, filtro);
  const fuso = dono.empresa.fuso;

  return (
    <div className="flex flex-col gap-4">
      <TituloPagina
        className="mb-0"
        descricao="Envie, acompanhe a assinatura e guarde o PDF de cada festa."
        acoes={
          <Button asChild variant="outline">
            <Link href="/app/contratos/modelos">
              <FileText aria-hidden />
              Modelos
              <PendenteLink />
            </Link>
          </Button>
        }
      >
        Contratos
      </TituloPagina>

      <AbasUrl
        rotulo="Filtrar contratos"
        data-testid="filtros-contratos"
        abas={FILTROS_CONTRATO.map((f) => ({
          chave: f,
          href: f === 'todos' ? '/app/contratos' : `/app/contratos?status=${f}`,
          rotulo: ROTULO_FILTRO_CONTRATO[f],
          ativo: f === filtro,
          contagem: contagem[f],
          testid: `filtro-contrato-${f}`,
        }))}
      />

      {contratos.length === 0 ? (
        <EmptyState
          icone={FileSignature}
          titulo={filtro === 'todos' ? 'Nenhum contrato ainda' : 'Nada neste filtro'}
        >
          {filtro === 'todos' ? (
            <>
              Abra um lead com orçamento pré-reservado e toque em <strong>Gerar contrato</strong>. O
              cliente assina pelo celular e o PDF fica guardado aqui.
            </>
          ) : (
            'Escolha outro filtro para ver os demais contratos.'
          )}
        </EmptyState>
      ) : (
        <div className={CLASSE_LISTA}>
          <CabecalhoLista
            className={COLUNAS}
            colunas={[
              { rotulo: 'Cliente' },
              { rotulo: 'Número' },
              { rotulo: 'Festa' },
              { rotulo: 'Valor', direita: true },
              { rotulo: 'Andamento' },
              { rotulo: 'Situação', direita: true },
            ]}
          />
          <ul className="divide-y" data-testid="lista-contratos">
            {contratos.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/app/contratos/${c.id}`}
                  className={cn(CLASSE_LINHA, COLUNAS)}
                  data-testid="item-contrato"
                >
                  <span className="flex flex-wrap items-center gap-2 font-medium break-words">
                    {c.clienteNome ?? 'Titular removido'}
                    {c.ehTeste && <Selo>Teste</Selo>}
                  </span>
                  <span className="text-muted-foreground order-5 text-sm tabular-nums lg:order-none">
                    {' '}
                    {c.codigo}
                    {c.versao > 1 && ` · v${c.versao}`}
                  </span>
                  <span className="text-muted-foreground order-3 text-sm tabular-nums lg:order-none">
                    {' '}
                    {c.resumo.data && (
                      <>
                        <span className="lg:hidden">Festa </span>
                        {formatData(c.resumo.data)}
                      </>
                    )}
                  </span>
                  <span className="order-4 text-right text-sm font-medium tabular-nums lg:order-none">
                    {c.resumo.totalCentavos !== null && formatBRL(c.resumo.totalCentavos)}
                  </span>
                  <span
                    className={cn(
                      'order-6 col-span-2 text-sm lg:order-none lg:col-span-1',
                      c.status === 'recusado' || c.status === 'expirado'
                        ? 'text-alerta font-medium'
                        : 'text-muted-foreground',
                    )}
                  >
                    {(c.status === 'recusado' || c.status === 'expirado') && (
                      <TriangleAlert className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
                    )}
                    {quando(c, fuso)}
                  </span>
                  <span className="order-2 flex items-center justify-end gap-2 lg:order-none">
                    <SeloStatusContrato status={c.status} />
                    <PendenteLink />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
