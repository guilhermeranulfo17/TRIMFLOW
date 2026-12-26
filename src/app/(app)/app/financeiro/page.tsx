import { Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import { ChamadaModulo } from '@/components/app/solucoes/chamada-modulo';
import Link from 'next/link';
import { AbasUrl } from '@/components/app/abas-url';
import { SeloFinanceiro } from '@/components/app/financeiro/selo-financeiro';
import { EmptyState } from '@/components/app/empty-state';
import { FaixaIndicadores } from '@/components/app/indicadores';
import { CabecalhoLista, CLASSE_LINHA, CLASSE_LISTA } from '@/components/app/lista';
import { PendenteLink } from '@/components/app/pendente-link';
import { TituloPagina } from '@/components/app/titulo-pagina';
import { formatData } from '@/domain/dates';
import {
  FILTROS_FINANCEIRO,
  ROTULO_FILTRO_FINANCEIRO,
  filtroFinanceiroDaUrl,
} from '@/domain/financeiro';
import { formatBRL } from '@/domain/money';
import { cn } from '@/lib/utils';
import { exigirPerfil } from '@/server/auth/guards';
import { carregarFinanceiro } from '@/server/financeiro/carregar';

export const metadata: Metadata = { title: 'Financeiro' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const COLUNAS = 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_minmax(0,1.6fr)_8rem_8rem_6.5rem]';

/** Financeiro (só o dono): o que entrou no mês, o que vence em 30 dias, o atrasado e cada festa. */
export default async function FinanceiroPage({ searchParams }: Props) {
  const dono = await exigirPerfil('dono');
  const filtro = filtroFinanceiroDaUrl((await searchParams).status);
  const t = await carregarFinanceiro(dono, filtro);
  const cartoes: [string, number, string, string][] = [
    ['Recebido no mês', t.resumo.recebidoNoMesCentavos, 'text-sucesso', 'cartao-recebido'],
    ['Vence em 30 dias', t.resumo.aReceber30DiasCentavos, '', 'cartao-a-receber'],
    [
      'Atrasado',
      t.resumo.atrasadoCentavos,
      t.resumo.atrasadoCentavos > 0 ? 'text-erro' : '',
      'cartao-atrasado',
    ],
    ['Saldo das festas', t.resumo.saldoTotalCentavos, '', 'cartao-saldo'],
  ];

  return (
    <div className="flex flex-col gap-4">
      <TituloPagina
        className="mb-0"
        descricao="O que entrou, o que vence e o que falta em cada festa."
      >
        Financeiro
      </TituloPagina>
      <FaixaIndicadores className="grid-cols-2 lg:grid-cols-4" data-testid="resumo-financeiro">
        {cartoes.map(([rotulo, valor, cor, id]) => (
          <dl key={id} className="bg-card flex flex-col gap-1 px-4 py-3.5" data-testid={id}>
            <dt className="text-muted-foreground text-sm">{rotulo}</dt>
            <dd
              className={cn(
                'text-xl leading-tight font-semibold tracking-tight tabular-nums sm:text-2xl',
                cor,
              )}
            >
              {formatBRL(valor)}
            </dd>
          </dl>
        ))}
      </FaixaIndicadores>

      <AbasUrl
        rotulo="Filtrar festas"
        data-testid="filtros-financeiro"
        abas={FILTROS_FINANCEIRO.map((f) => ({
          chave: f,
          href: f === 'abertos' ? '/app/financeiro' : `/app/financeiro?status=${f}`,
          rotulo: ROTULO_FILTRO_FINANCEIRO[f],
          ativo: f === filtro,
          contagem: t.contagem[f],
          testid: `filtro-financeiro-${f}`,
        }))}
      />

      {t.festas.length === 0 ? (
        <EmptyState icone={Wallet} titulo="Nada neste filtro">
          As festas aparecem aqui quando a reserva é confirmada na Agenda. Em cada uma você monta o
          plano de pagamento e registra o que recebeu.
        </EmptyState>
      ) : (
        <div className={CLASSE_LISTA}>
          <CabecalhoLista
            className={COLUNAS}
            colunas={[
              { rotulo: 'Cliente' },
              { rotulo: 'Festa' },
              { rotulo: 'Próximo passo' },
              { rotulo: 'Recebido', direita: true },
              { rotulo: 'Falta', direita: true },
              { rotulo: 'Situação', direita: true },
            ]}
          />
          <ul className="divide-y" data-testid="lista-financeiro">
            {t.festas.map((f) => {
              const s = f.situacao;
              const p = s.proxima;
              return (
                <li key={f.reservaId}>
                  <Link
                    href={`/app/financeiro/${f.reservaId}`}
                    className={cn(CLASSE_LINHA, COLUNAS)}
                    data-testid="item-financeiro"
                  >
                    <span className="font-medium break-words">{f.cliente}</span>
                    <span className="text-muted-foreground order-3 text-sm lg:order-none">
                      {' '}
                      <span className="lg:hidden">Festa </span>
                      {formatData(f.data)}
                      {f.tipoEvento && ` · ${f.tipoEvento}`}
                    </span>
                    <span
                      className={cn(
                        'order-5 text-sm lg:order-none',
                        s.status === 'atrasado' ? 'text-erro font-medium' : 'text-muted-foreground',
                      )}
                    >
                      {s.status === 'atrasado'
                        ? `${formatBRL(s.atrasadoCentavos)} atrasado`
                        : p
                          ? `Próximo: ${formatBRL(p.faltaCentavos)} em ${formatData(p.venceEm)}`
                          : s.status === 'sem_plano'
                            ? 'Monte o plano de pagamento'
                            : 'Tudo pago'}
                    </span>
                    <span className="order-4 text-right text-sm tabular-nums lg:order-none">
                      <span className="font-medium">{formatBRL(s.recebidoCentavos)}</span>
                      <span className="text-muted-foreground lg:block lg:text-xs">
                        {' '}
                        de {formatBRL(s.totalCentavos)}
                      </span>
                    </span>
                    <span className="text-muted-foreground order-6 text-right text-sm tabular-nums lg:order-none">
                      <span className="lg:hidden">falta </span>
                      {formatBRL(s.saldoCentavos)}
                    </span>
                    <span className="order-2 flex items-center justify-end gap-2 lg:order-none">
                      <SeloFinanceiro status={s.status} />
                      <PendenteLink />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <ChamadaModulo
        codigo="orkpay"
        texto="a parcela vira cobrança no provedor de pagamento do buffet e o recebimento é registrado com a confirmação."
      />
    </div>
  );
}
