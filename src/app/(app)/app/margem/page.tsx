import type { Metadata } from 'next';
import Link from 'next/link';
import { AbasUrl } from '@/components/app/abas-url';
import { CustosPacote } from '@/components/app/margem/custos-pacote';
import { CLASSE_LISTA } from '@/components/app/lista';
import { ChamadaModulo } from '@/components/app/solucoes/chamada-modulo';
import { podeEscrever } from '@/domain/cobranca/situacao';
import { formatData } from '@/domain/dates';
import { TEXTO_PENDENCIA } from '@/domain/modulos';
import { formatBRL } from '@/domain/money';
import { formatBp } from '@/domain/percent';
import { AcessoRestrito } from '@/components/app/solucoes/acesso-restrito';
import { TituloPagina } from '@/components/app/titulo-pagina';
import { exigirSessao } from '@/server/auth/sessao';
import { carregarPainelMargem } from '@/server/modulos/margem';

export const metadata: Metadata = { title: 'OrkMargem' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const ABAS = [
  ['festas', 'Festas'],
  ['pacotes', 'Custos dos pacotes'],
  ['comparacao', 'Comparação'],
] as const;

const bp = (v: number | null) => (v === null ? '—' : formatBp(v));

/** OrkMargem (só o dono): festas com margem, previsão por pacote e comparação. */
export default async function MargemPage({ searchParams }: Props) {
  const dono = await exigirSessao();
  if (dono.perfil !== 'dono')
    return <AcessoRestrito texto="Custos e margens das festas: só o dono do buffet vê." />;
  const aba = (await searchParams).aba;
  const atual = ABAS.some(([k]) => k === aba) ? (aba as string) : 'festas';
  const p = await carregarPainelMargem(dono);
  const editavel = p.acesso && !dono.empresa.demo && podeEscrever(dono.empresa.situacao);
  const temHistorico = p.festas.some((f) => f.preparada) || p.pacotes.some((x) => x.custos.length);

  if (!p.acesso && !temHistorico) {
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <TituloPagina className="mb-0">OrkMargem</TituloPagina>
        <ChamadaModulo codigo="orkmargem" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <header>
        <TituloPagina
          className="mb-0"
          descricao="Margem de contribuição = receita contratada − custos variáveis. Não é lucro líquido: custos fixos e impostos sobre o faturamento não entram."
        >
          OrkMargem
        </TituloPagina>
        {!p.acesso && (
          <p className="bg-muted rounded-control mt-3 p-3 text-sm" data-testid="margem-so-leitura">
            O OrkMargem não está ativo: o histórico continua visível, mas nada novo é registrado.{' '}
            <Link
              href="/app/solucoes/orkmargem"
              className="text-primary-texto font-medium underline"
            >
              Ver a solução
            </Link>
          </p>
        )}
      </header>
      <AbasUrl
        rotulo="Seções do OrkMargem"
        abas={ABAS.map(([k, rotulo]) => ({
          chave: k,
          href: k === 'festas' ? '/app/margem' : `/app/margem?aba=${k}`,
          rotulo,
          ativo: k === atual,
        }))}
      />

      {atual === 'pacotes' && (
        <section className="flex flex-col gap-3" aria-label="Custos previstos dos pacotes">
          <p className="text-muted-foreground text-sm">
            Cadastre uma vez o custo de cada pacote. Ao preparar uma festa, o Orkestra multiplica
            pelo número de convidados da reserva.
          </p>
          {p.pacotes.length === 0 && <p className="text-sm">Nenhum pacote no catálogo.</p>}
          {p.pacotes.map((x) => (
            <CustosPacote
              key={x.id}
              pacoteId={x.id}
              nome={x.nome}
              custos={x.custos}
              editavel={editavel}
            />
          ))}
        </section>
      )}

      {atual === 'festas' && (
        <ul className={CLASSE_LISTA} data-testid="festas-margem">
          {p.festas.length === 0 && (
            <li className="text-muted-foreground p-4 text-sm">
              Nenhuma festa confirmada no último ano.
            </li>
          )}
          {p.festas.map((f) => (
            <li key={f.reservaId}>
              <Link
                href={`/app/margem/${f.reservaId}`}
                className="hover:bg-accent/50 flex flex-col gap-1.5 px-4 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words">{f.cliente}</span>
                  <span className="text-muted-foreground text-sm">
                    {formatData(f.data)}
                    {f.pacote && ` · ${f.pacote}`}
                    {f.fechada && ' · Fechada'}
                  </span>
                  {f.preparada && f.pendencias.length > 0 && (
                    <span className="text-alerta mt-1 block text-xs font-medium">
                      {f.pendencias.map((x) => TEXTO_PENDENCIA[x]).join(' · ')}
                    </span>
                  )}
                </span>
                <span className="text-sm tabular-nums sm:text-right">
                  <span className="block">Receita {formatBRL(f.receitaCentavos)}</span>
                  {f.preparada ? (
                    <span className="text-muted-foreground block">
                      Margem prevista {bp(f.resumo.margemPrevistaBp)}
                      {f.resumo.margemRealizadaBp !== null &&
                        ` · realizada ${bp(f.resumo.margemRealizadaBp)}`}
                    </span>
                  ) : (
                    <span className="text-muted-foreground block">Sem previsão</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {atual === 'comparacao' && (
        <section
          className="bg-card rounded-card overflow-x-auto border p-4"
          aria-label="Comparação por pacote"
        >
          {p.comparacao.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Prepare as festas para comparar os pacotes.
            </p>
          ) : (
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="text-muted-foreground text-left text-xs">
                  <th className="pb-2 font-medium">Pacote</th>
                  <th className="pb-2 font-medium">Festas</th>
                  <th className="pb-2 font-medium">Receita contratada</th>
                  <th className="pb-2 font-medium">Margem prevista</th>
                  <th className="pb-2 font-medium">Margem realizada</th>
                </tr>
              </thead>
              <tbody>
                {p.comparacao.map((c) => (
                  <tr key={c.pacote} className="border-t">
                    <th scope="row" className="py-2 text-left font-medium">
                      {c.pacote}
                    </th>
                    <td className="py-2 tabular-nums">{c.festas}</td>
                    <td className="py-2 tabular-nums">{formatBRL(c.receitaCentavos)}</td>
                    <td className="py-2 tabular-nums">{bp(c.margemPrevistaBp)}</td>
                    <td className="py-2 tabular-nums">
                      {bp(c.margemRealizadaBp)}
                      {c.festasRealizadas > 0 && (
                        <span className="text-muted-foreground text-xs">
                          {' '}
                          ({c.festasRealizadas} com realizado)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
