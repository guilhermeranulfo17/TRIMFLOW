import { Bloco } from '@/components/app/bloco';
import { Selo } from '@/components/app/selo';
import { TituloPagina, TituloSecao } from '@/components/app/titulo-pagina';
import { Button } from '@/components/ui/button';
import { SeloStatusContrato } from '@/components/app/contratos/selo-contrato';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ReservaDoLead } from '@/components/app/leads/reserva-do-lead';
import { AcoesLead } from '@/components/app/leads/acoes-lead';
import {
  ItemTarefa,
  ItemVisita,
  LinhaDoTempo,
  Responsavel,
  type ItemTempo,
} from '@/components/app/leads/blocos-lead';
import { SeloStatus, Temperatura } from '@/components/app/leads/indicadores';
import { PrivacidadeLead } from '@/components/app/leads/privacidade-lead';
import { OrcamentosDoLead } from '@/components/app/orcamento/orcamentos-do-lead';
import { formatData, formatDataHora, hojeNoFuso } from '@/domain/dates';
import { descreverAtividade } from '@/domain/leads';
import { ROTULO_ORIGEM } from '@/domain/publico/origem';
import { exigirSessao } from '@/server/auth/sessao';
import { carregarLead, prioridadeDoDetalhe } from '@/server/leads/carregar';

export const metadata: Metadata = { title: 'Lead' };

type Props = { params: Promise<{ id: string }> };

const PERIODO: Record<string, string> = { manha: 'manhã', tarde: 'tarde', noite: 'noite' };

/** Detalhe do lead com todas as ações do vendedor (URL própria para os avisos abrirem direto). */
export default async function LeadPage({ params }: Props) {
  const { id } = await params;
  const usuario = await exigirSessao();
  const lead = await carregarLead(usuario, id);
  if (!lead) notFound();
  const fuso = usuario.empresa.fuso;
  const { motivo } = prioridadeDoDetalhe(lead, usuario);
  const tarefasAbertas = lead.tarefas.filter((t) => !t.feitaEm);
  const visitasAtivas = lead.visitas.filter(
    (v) => v.status === 'solicitada' || v.status === 'confirmada',
  );
  const notasPorId = new Map(lead.notas.map((n) => [n.id, n]));

  const tempo: ItemTempo[] = lead.atividades.map((a) => {
    const nota = a.tipo === 'nota' ? notasPorId.get(String(a.dados.nota_id)) : undefined;
    return {
      id: a.id,
      texto: nota ? `${a.quem ?? 'A equipe'} anotou` : descreverAtividade(a.tipo, a.dados, a.quem),
      quando: formatDataHora(a.criadoEm, fuso),
      ...(nota
        ? {
            nota: {
              id: nota.id,
              texto: nota.texto,
              podeEditar: nota.podeEditar,
              podeApagar: nota.podeApagar,
              editada: !!nota.editadoEm,
            },
          }
        : {}),
    };
  });

  return (
    <div className="flex flex-col gap-5 pb-24 md:pb-0" data-testid="detalhe-lead">
      <TituloPagina
        className="mb-0"
        voltar={{ href: '/app/leads', rotulo: 'Caixa de leads' }}
        selo={
          <>
            <SeloStatus status={lead.status} />
            <Temperatura temperatura={lead.temperatura} />
            {lead.ehTeste && <Selo tom="alerta">Teste</Selo>}
          </>
        }
        descricao={
          <span className="flex flex-wrap gap-x-3 gap-y-0.5">
            {lead.whatsappE164 && (
              <a
                href={`https://wa.me/${lead.whatsappE164.replace('+', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground font-medium tabular-nums underline-offset-2 hover:underline"
              >
                {lead.telefone}
              </a>
            )}
            {lead.email && <span>{lead.email}</span>}
            <span>Veio de {ROTULO_ORIGEM[lead.origem]}</span>
          </span>
        }
        // anonimizado (LGPD): sem contato possível, as ações somem
        acoes={
          !lead.anonimizadoEm && (
            <AcoesLead
              lead={{
                id: lead.id,
                nome: lead.nome,
                email: lead.email,
                status: lead.status,
                temPreReserva: lead.reservas.some((r) => r.tipo === 'pre_reserva'),
              }}
            />
          )
        }
      >
        {lead.nome}
      </TituloPagina>

      <div className="rounded-card flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border px-4 py-2.5 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="font-medium" data-testid="motivo-detalhe">
            {motivo}
          </p>
          {lead.proximoContatoEm && (
            <span className="text-muted-foreground" data-testid="proximo-contato">
              Próximo contato: {formatDataHora(lead.proximoContatoEm, fuso)}
            </span>
          )}
        </div>
        <Responsavel
          leadId={lead.id}
          responsavel={lead.responsavel}
          usuarios={lead.usuarios}
          eu={usuario.id}
          ehDono={usuario.perfil === 'dono'}
        />
      </div>
      {lead.anonimizadoEm && (
        <p
          className="rounded-control border-info/30 bg-info/10 text-info border p-3 text-sm"
          data-testid="lead-anonimizado"
        >
          Dados pessoais apagados em {formatData(lead.anonimizadoEm, fuso)} (LGPD). Ficaram só
          datas, valores e o histórico, sem nada que identifique a pessoa.
        </p>
      )}
      {lead.perda && (
        <p
          className="rounded-control border-erro/30 bg-erro/10 text-erro border p-3 text-sm"
          data-testid="perda"
        >
          Perdido{lead.perda.em ? ` em ${formatData(lead.perda.em, fuso)}` : ''}:{' '}
          <strong>{lead.perda.rotulo}</strong>
          {lead.perda.detalhe ? ` (${lead.perda.detalhe})` : ''}. Use ⋯ → Reabrir se o cliente
          voltar.
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-5">
          {lead.reservas.length > 0 && (
            <section aria-labelledby="titulo-reserva" className="flex flex-col gap-2">
              <TituloSecao
                id="titulo-reserva"
                acao={
                  usuario.perfil === 'dono' &&
                  lead.reservas
                    .filter((r) => r.tipo === 'confirmada')
                    .map((r) => (
                      <Button key={r.id} asChild variant="ghost" size="sm">
                        <Link href={`/app/financeiro/${r.id}`} data-testid="pagamentos-da-festa">
                          Pagamentos da festa
                        </Link>
                      </Button>
                    ))
                }
              >
                {lead.reservas.some((r) => r.tipo === 'confirmada') ? 'Reserva' : 'Pré-reserva'}
              </TituloSecao>
              <ReservaDoLead reservas={lead.reservas} hoje={hojeNoFuso(fuso)} />
            </section>
          )}

          <Bloco id="titulo-tarefas" titulo="Tarefas" rente>
            {tarefasAbertas.length === 0 ? (
              <p className="text-muted-foreground p-4 text-sm">
                Nenhuma tarefa aberta. Toque em <strong>+ Tarefa</strong> para lembrar do próximo
                passo.
              </p>
            ) : (
              <ul className="divide-y" data-testid="tarefas-lead">
                {tarefasAbertas.map((t) => (
                  <ItemTarefa
                    key={t.id}
                    leadId={lead.id}
                    tarefa={{
                      id: t.id,
                      titulo: t.titulo,
                      quando: formatDataHora(t.venceEm, fuso),
                      atrasada: t.atrasada,
                      feita: false,
                      mensagemSugerida: t.mensagemSugerida,
                      responsavelNome: t.responsavelNome,
                      automatica: t.automatica,
                    }}
                  />
                ))}
              </ul>
            )}
          </Bloco>

          {visitasAtivas.length > 0 && (
            <Bloco id="titulo-visitas" titulo="Visitas" rente>
              <ul className="divide-y" data-testid="visitas-lead">
                {visitasAtivas.map((v) => (
                  <ItemVisita
                    key={v.id}
                    leadId={lead.id}
                    visita={{
                      id: v.id,
                      status: v.status,
                      titulo:
                        v.status === 'confirmada' && v.dataHora
                          ? `Visita confirmada: ${formatDataHora(v.dataHora, fuso)}`
                          : `Pediu visita: ${formatData(v.dataPreferida)} (${PERIODO[v.periodo] ?? v.periodo})`,
                      observacoes: v.observacoes,
                    }}
                  />
                ))}
              </ul>
            </Bloco>
          )}

          <Bloco
            id="titulo-orcamentos"
            titulo="Orçamentos"
            rente
            acao={
              !lead.ehTeste && (
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/app/orcamentos/novo?lead=${lead.id}`}>+ Orçamento</Link>
                </Button>
              )
            }
          >
            {lead.orcamentos.length > 0 ? (
              <OrcamentosDoLead
                grupos={lead.orcamentos}
                podeGerarContrato={usuario.perfil === 'dono'}
              />
            ) : (
              <p className="text-muted-foreground p-4 text-sm">Nenhum orçamento concluído ainda.</p>
            )}
          </Bloco>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {lead.contratos.length > 0 && (
            <Bloco id="titulo-contratos" titulo="Contratos" rente>
              <ul className="divide-y" data-testid="contratos-lead">
                {lead.contratos.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/app/contratos/${c.id}`}
                      className="hover:bg-accent/50 flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-2 transition-colors"
                    >
                      <span className="text-sm font-medium tabular-nums">
                        Contrato {c.codigo}
                        {c.versao > 1 && (
                          <span className="text-muted-foreground"> · v{c.versao}</span>
                        )}
                      </span>
                      <SeloStatusContrato status={c.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Bloco>
          )}

          <LinhaDoTempo itens={tempo} leadId={lead.id} />

          {usuario.perfil === 'dono' && !lead.ehTeste && (
            <PrivacidadeLead leadId={lead.id} anonimizado={!!lead.anonimizadoEm} />
          )}
        </div>
      </div>
    </div>
  );
}
