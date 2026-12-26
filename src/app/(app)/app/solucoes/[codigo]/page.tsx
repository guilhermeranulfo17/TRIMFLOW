import { buttonVariants } from '@/components/ui/button';
import { TituloPagina } from '@/components/app/titulo-pagina';
import { Check, Minus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DemonstracaoMargem } from '@/components/app/margem/demonstracao';
import { CancelarSolucao, VerificarPagamento } from '@/components/app/solucoes/acoes-assinatura';
import { hrefDaAcao, precoComPeriodo } from '@/components/app/solucoes/cartao';
import { EtiquetaSolucao } from '@/components/app/solucoes/etiqueta';
import { acaoPrincipal, dataBR, etiquetaDoCartao, regraDeCobranca } from '@/domain/modulos';
import { exigirPerfil } from '@/server/auth/guards';
import { carregarSolucao } from '@/server/modulos/carregar';

type Props = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  return { title: codigo.charAt(0).toUpperCase() + codigo.slice(1) };
}

function Lista({
  titulo,
  itens,
  marca = 'check',
}: {
  titulo: string;
  itens: string[];
  marca?: 'check' | 'menos';
}) {
  if (itens.length === 0) return null;
  const Icone = marca === 'check' ? Check : Minus;
  return (
    <section className="py-5 first:pt-0">
      <h2 className="text-sm font-semibold">{titulo}</h2>
      <ul className="text-muted-foreground mt-3 space-y-2 text-sm">
        {itens.map((i) => (
          <li key={i} className="flex items-start gap-2">
            <Icone
              className={
                marca === 'check'
                  ? 'text-primary-texto mt-0.5 size-4 shrink-0'
                  : 'text-muted-foreground mt-0.5 size-4 shrink-0'
              }
              aria-hidden
            />
            {i}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Detalhes de uma solução: problema, funcionamento, inclusos, limites, preço e a ação. */
export default async function SolucaoPage({ params }: Props) {
  const { codigo } = await params;
  const usuario = await exigirPerfil('dono', 'vendedor');
  const t = await carregarSolucao(usuario, codigo);
  if (!t) notFound();
  const s = t.solucao;
  const etiqueta = etiquetaDoCartao({ situacao: s.situacao, vendaLiberada: s.contratavel });
  const acao = acaoPrincipal({
    situacao: s.situacao,
    acesso: s.acesso,
    vendaLiberada: s.contratavel,
    podeContratar: t.podeContratar,
    configuracaoPendente: s.configuracaoPendente,
    podeUsar: !s.soDono || usuario.perfil === 'dono',
  });
  const comAssinatura =
    s.cobranca === 'mensal' &&
    ['pagamento_pendente', 'ativo', 'falha_pagamento'].includes(s.situacao);

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <TituloPagina
        className="mb-0"
        voltar={{ href: '/app/solucoes', rotulo: 'Nossas soluções' }}
        selo={<EtiquetaSolucao texto={etiqueta.texto} tom={etiqueta.tom} />}
        descricao={
          <>
            <strong className="text-foreground font-medium">{s.beneficio}.</strong> {s.explicacao}
          </>
        }
      >
        {s.nome}
      </TituloPagina>

      <div className="grid items-start gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          className="bg-card rounded-card flex flex-col gap-3 border p-5 lg:order-2"
          aria-labelledby="titulo-preco"
        >
          <h2 id="titulo-preco" className="text-sm font-semibold">
            Preço e cobrança
          </h2>
          <p className="text-xl font-semibold tracking-tight tabular-nums">{precoComPeriodo(s)}</p>
          <p className="text-muted-foreground text-sm">
            {regraDeCobranca({ ...s, precoCentavos: s.precoCentavos })}
          </p>
          {s.situacao === 'ativo' && s.pagoAte && (
            <p className="text-sm">Pago até {dataBR(s.pagoAte)}.</p>
          )}
          {s.situacao === 'cancelamento_agendado' && s.pagoAte && (
            <p className="text-sm">
              Assinatura cancelada: nada mais será cobrado e o acesso vai até {dataBR(s.pagoAte)}.
            </p>
          )}
          {s.situacao === 'falha_pagamento' && (
            <p className="text-erro text-sm font-medium">
              A mensalidade venceu sem pagamento. As operações do {s.nome} ficam paradas até o
              pagamento; o que você registrou continua visível.
            </p>
          )}
          {s.situacao === 'estornado' && (
            <p className="text-erro text-sm font-medium">
              O pagamento foi estornado e o acesso foi suspenso. O histórico continua visível.
            </p>
          )}
          {s.situacao === 'expirado' && (
            <p className="text-sm">A assinatura foi encerrada. O histórico continua visível.</p>
          )}
          {!s.contratavel && s.situacao === 'nao_contratado' && (
            <p className="border-t pt-3 text-sm" data-testid="indisponivel">
              Esta solução ainda não pode ser contratada pelo painel. Estamos finalizando o que ela
              precisa para funcionar do jeito descrito aqui; nada é cobrado antes disso.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {s.situacao === 'pagamento_pendente' && t.podeContratar && s.linkFatura && (
              <a
                href={s.linkFatura}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants()}
                data-testid="continuar-pagamento"
              >
                Continuar pagamento
              </a>
            )}
            {(s.situacao === 'falha_pagamento' || s.situacao === 'pagamento_pendente') &&
              t.podeContratar && (
                <>
                  {s.situacao === 'falha_pagamento' && s.linkFatura && (
                    <a
                      href={s.linkFatura}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants()}
                    >
                      Pagar a mensalidade
                    </a>
                  )}
                  <VerificarPagamento codigo={s.codigo} />
                </>
              )}
            {acao.tipo !== 'conhecer' && acao.tipo !== 'pagar' && (
              <Link
                href={hrefDaAcao(s, acao.tipo)}
                className={buttonVariants()}
                data-testid="acao-detalhe"
              >
                {acao.rotulo}
              </Link>
            )}
          </div>
          {comAssinatura && t.podeContratar && (
            <div className="border-t pt-3">
              <h3 className="mb-2 text-sm font-semibold">Gerenciar assinatura</h3>
              <CancelarSolucao codigo={s.codigo} nome={s.nome} />
            </div>
          )}
        </section>

        <div className="divide-y lg:order-1">
          <section className="pb-5">
            <h2 className="text-sm font-semibold">O problema</h2>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{s.problema}</p>
          </section>
          <Lista titulo="Como funciona no Orkestra" itens={s.comoFunciona} />
          <Lista titulo="O que está incluído" itens={s.incluso} />
          <Lista titulo="Limites e cuidados" itens={s.limites} marca="menos" />
          <Lista titulo="Custos fora do Orkestra" itens={s.custosExternos} marca="menos" />
          <Lista titulo="Já faz parte do seu plano (sem custo extra)" itens={s.jaNoPlano} />
          <Lista titulo="Fora desta versão" itens={s.foraDoEscopo} marca="menos" />
        </div>
      </div>

      {s.temDemonstracao && s.codigo === 'orkmargem' && <DemonstracaoMargem />}
    </div>
  );
}
