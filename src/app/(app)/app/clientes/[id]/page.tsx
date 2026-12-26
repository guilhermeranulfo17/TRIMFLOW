import { CalendarPlus, History, UserX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SeloStatusContrato } from '@/components/app/contratos/selo-contrato';
import { EmptyState } from '@/components/app/empty-state';
import { SeloFinanceiro } from '@/components/app/financeiro/selo-financeiro';
import { FaixaIndicadores, Indicador } from '@/components/app/indicadores';
import { PendenteLink } from '@/components/app/pendente-link';
import { Selo } from '@/components/app/selo';
import { TituloPagina, TituloSecao, VoltarPara } from '@/components/app/titulo-pagina';
import { IconeWhatsApp } from '@/components/publico/icone-whatsapp';
import { Button } from '@/components/ui/button';
import { mensagemFestaDeNovo } from '@/domain/clientes';
import { podeEscrever } from '@/domain/cobranca/situacao';
import { formatData } from '@/domain/dates';
import { formatBRL } from '@/domain/money';
import { formatPhoneBR } from '@/domain/phone';
import { ROTULO_ORIGEM } from '@/domain/publico/origem';
import { linkWhatsApp } from '@/domain/publico/whatsapp';
import { cn } from '@/lib/utils';
import { exigirSessao } from '@/server/auth/sessao';
import { carregarFichaCliente } from '@/server/clientes/carregar';

export const metadata: Metadata = { title: 'Cliente' };

type Props = { params: Promise<{ id: string }> };

/** Ficha do cliente (Etapa 12): todas as festas, o total e "Nova festa". */
export default async function ClientePage({ params }: Props) {
  const { id } = await params;
  const usuario = await exigirSessao();
  const ficha = await carregarFichaCliente(usuario, id);
  const voltar = { href: '/app/clientes', rotulo: 'Clientes' };
  if (!ficha) {
    return (
      <div className="flex flex-col gap-3">
        <VoltarPara {...voltar} />
        <EmptyState icone={UserX} titulo="Cliente não encontrado">
          Só aparece aqui quem tem reserva confirmada na Agenda.
        </EmptyState>
      </div>
    );
  }
  const { cliente: c, festas, hoje, lead } = ficha;
  const dono = usuario.perfil === 'dono';
  const escrever = !usuario.empresa.demo && podeEscrever(usuario.empresa.situacao);
  const ultimaComTipo = festas.find((f) => f.data < hoje) ?? festas[0];
  const mensagem = mensagemFestaDeNovo({
    nome: c.nome,
    buffet: usuario.empresa.nome,
    vendedor: usuario.nome,
    tipoFesta: ultimaComTipo?.tipoEvento,
    ultimaFesta: c.ultimaFesta,
    hoje,
  });
  const novaFesta = c.leadId
    ? `/app/orcamentos/novo?lead=${c.leadId}`
    : c.whatsapp
      ? `/app/orcamentos/novo?reserva=${c.festas.find((f) => f.whatsapp)!.reservaId}`
      : '/app/orcamentos/novo';
  const n = festas.length;

  return (
    <div className="flex flex-col gap-5">
      <TituloPagina
        className="mb-0"
        voltar={voltar}
        descricao={
          <>
            {c.whatsapp ? formatPhoneBR(c.whatsapp) : 'Sem WhatsApp'}
            {lead?.email && ` · ${lead.email}`}
            {lead && ` · veio por ${ROTULO_ORIGEM[lead.origem]}`}
          </>
        }
        selo={
          c.horaDeChamar && (
            <Selo tom="primario" data-testid="selo-chamar">
              Chamar de novo
            </Selo>
          )
        }
        acoes={
          <>
            {c.leadId && (
              <Button asChild variant="ghost">
                <Link href={`/app/leads/${c.leadId}`} data-testid="abrir-lead">
                  <History aria-hidden />
                  Histórico e orçamentos
                  <PendenteLink />
                </Link>
              </Button>
            )}
            {escrever && (
              <Button asChild variant="outline">
                <Link href={novaFesta} data-testid="nova-festa">
                  <CalendarPlus aria-hidden />
                  Nova festa (orçamento)
                  <PendenteLink />
                </Link>
              </Button>
            )}
            {c.whatsapp && (
              <Button asChild>
                <a
                  href={linkWhatsApp(c.whatsapp, mensagem)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="chamar-whatsapp"
                >
                  <IconeWhatsApp />
                  {c.horaDeChamar ? 'Chamar para a próxima festa' : 'Chamar no WhatsApp'}
                </a>
              </Button>
            )}
          </>
        }
      >
        {c.nome}
      </TituloPagina>

      <FaixaIndicadores
        className={cn('grid-cols-2', dono ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}
        data-testid="resumo-cliente"
      >
        <Indicador rotulo="Festas">{n}</Indicador>
        <Indicador rotulo="Cliente desde">{formatData(c.primeiraFesta)}</Indicador>
        <Indicador rotulo={c.proximaFesta ? 'Próxima festa' : 'Faz um ano em'}>
          {c.proximaFesta
            ? formatData(c.proximaFesta)
            : c.aniversario
              ? formatData(c.aniversario)
              : '-'}
        </Indicador>
        {dono && (
          <Indicador rotulo="Total em festas" valorTestid="total-cliente">
            {formatBRL(c.totalCentavos)}
          </Indicador>
        )}
      </FaixaIndicadores>

      <section aria-labelledby="titulo-festas" className="flex flex-col gap-2">
        <TituloSecao id="titulo-festas">Festas</TituloSecao>
        <ul
          className="bg-card rounded-card divide-y overflow-hidden border"
          data-testid="festas-cliente"
        >
          {festas.map((f) => {
            const passou = f.data < hoje;
            return (
              <li
                key={f.reservaId}
                className="flex flex-col gap-2 px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6"
                data-testid="festa-cliente"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {formatData(f.data)}
                      {f.tipoEvento && ` · ${f.tipoEvento}`}
                    </span>
                    <Selo tom={passou ? 'neutro' : 'info'}>{passou ? 'Realizada' : 'Marcada'}</Selo>
                    {f.contrato && <SeloStatusContrato status={f.contrato} curto />}
                    {f.financeiro && <SeloFinanceiro status={f.financeiro.status} />}
                  </div>
                  <p className="text-muted-foreground mt-0.5 text-sm">
                    {[f.espaco, f.turno, f.convidados ? `${f.convidados} convidados` : null]
                      .filter(Boolean)
                      .join(' · ')}
                    {dono && f.valorTotalCentavos ? ` · ${formatBRL(f.valorTotalCentavos)}` : ''}
                  </p>
                </div>
                <div className="-ml-3 flex flex-wrap items-center lg:ml-0 lg:shrink-0">
                  <Button asChild variant="ghost">
                    <Link href={`/app/agenda?mes=${f.data.slice(0, 7)}`}>Ver na Agenda</Link>
                  </Button>
                  {dono && (
                    <Button asChild variant="ghost">
                      <Link href={`/app/financeiro/${f.reservaId}`} data-testid="pagamentos-festa">
                        Pagamentos
                        {f.financeiro && f.financeiro.saldoCentavos > 0
                          ? ` (falta ${formatBRL(f.financeiro.saldoCentavos)})`
                          : ''}
                      </Link>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
