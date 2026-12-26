'use client';

import { Check, Clock, Pencil, Sparkles, Trash2, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Folha } from '@/components/app/agenda/folha';
import { classeCampo } from '@/components/app/form/estilos';
import { Selo } from '@/components/app/selo';
import { useToast } from '@/components/app/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { OPCOES_ADIAR, type OpcaoAdiar } from '@/domain/leads/adiar';
import type { SituacaoMensagem } from '@/domain/leads/mensagens';
import { cn } from '@/lib/utils';
import {
  adiarTarefa,
  apagarNota,
  atribuirResponsavel,
  cancelarVisita,
  concluirTarefa,
  confirmarVisita,
  editarNota,
  marcarVisitaRealizada,
  reabrirTarefa,
} from '@/server/actions/leads';
import { useAcao } from './acoes-lead';
import { CampoQuando } from './campo-quando';
import { BotaoWhatsApp } from './mensagem-pronta';

// ---------------------------------------------------------------------------
// Responsável: vendedor "Assumir"; dono atribui a qualquer usuário ativo
// ---------------------------------------------------------------------------
export function Responsavel({
  leadId,
  responsavel,
  usuarios,
  eu,
  ehDono,
}: {
  leadId: string;
  responsavel: { id: string; nome: string } | null;
  usuarios: { id: string; nome: string }[];
  eu: string;
  ehDono: boolean;
}) {
  const { executar, executando } = useAcao();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="responsavel">
      <span className="text-muted-foreground">Responsável:</span>
      <span className={cn('font-medium', ehDono && 'sr-only')}>
        {responsavel?.nome ?? 'Ninguém ainda'}
      </span>
      {ehDono ? (
        <select
          aria-label="Atribuir responsável"
          className={cn(classeCampo, 'h-9 w-auto')}
          value={responsavel?.id ?? ''}
          disabled={executando}
          onChange={(e) =>
            e.target.value && executar(() => atribuirResponsavel(leadId, e.target.value))
          }
        >
          <option value="" disabled>
            Atribuir…
          </option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </select>
      ) : (
        responsavel?.id !== eu && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={executando}
            onClick={() => executar(() => atribuirResponsavel(leadId, null))}
          >
            <UserCheck aria-hidden />
            Assumir
          </Button>
        )
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tarefas (concluir com um toque, otimista; adiar)
// ---------------------------------------------------------------------------
export type TarefaVista = {
  id: string;
  titulo: string;
  quando: string;
  atrasada: boolean;
  feita: boolean;
  mensagemSugerida: string | null;
  responsavelNome: string | null;
  lead?: { id: string; nome: string; telefone: string };
  /** criada pelo follow-up automático (Etapa 7) */
  automatica?: { situacao: SituacaoMensagem; motivo: string } | null;
};

export function AdiarTarefa({
  tarefaId,
  aberto,
  onAbertoChange,
}: {
  tarefaId: string;
  aberto: boolean;
  onAbertoChange: (v: boolean) => void;
}) {
  const { executar, executando, campos } = useAcao();
  const [quando, setQuando] = useState('');
  return (
    <Folha aberto={aberto} onAbertoChange={onAbertoChange} titulo="Adiar tarefa">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {OPCOES_ADIAR.map((o) => (
            <button
              key={o.chave}
              type="button"
              disabled={executando}
              onClick={() =>
                executar(
                  () => adiarTarefa(tarefaId, { opcao: o.chave as OpcaoAdiar }),
                  () => onAbertoChange(false),
                )
              }
              className="rounded-card hover:bg-accent denso:min-h-10 min-h-12 border text-sm font-medium"
            >
              {o.rotulo}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground text-sm">Ou escolha o dia e a hora:</p>
        <CampoQuando
          id={`adiar-${tarefaId}`}
          valor={quando}
          onChange={setQuando}
          erro={campos.quando}
          atalhos={[]}
        />
        <Button
          type="button"
          disabled={executando || !quando}
          onClick={() =>
            executar(
              () => adiarTarefa(tarefaId, { quando }),
              () => onAbertoChange(false),
            )
          }
        >
          Adiar para esse horário
        </Button>
      </div>
    </Folha>
  );
}

export function ItemTarefa({ tarefa, leadId }: { tarefa: TarefaVista; leadId: string }) {
  const toast = useToast();
  const [feita, setFeita] = useState(tarefa.feita);
  const [adiando, setAdiando] = useState(false);
  const [, iniciar] = useTransition();

  function concluir() {
    setFeita(true); // otimista
    iniciar(async () => {
      const r = await concluirTarefa(tarefa.id);
      if (r.ok) toast.sucesso(r.mensagem, { desfazer: reabrir });
      else {
        setFeita(false);
        toast.erro(r.erro);
      }
    });
  }

  function reabrir() {
    setFeita(false); // otimista
    iniciar(async () => {
      const r = await reabrirTarefa(tarefa.id);
      if (!r.ok) {
        setFeita(true);
        toast.erro(r.erro);
      }
    });
  }

  return (
    <li className="flex items-start gap-1 py-2.5 pr-4 pl-1.5" data-testid="tarefa">
      <button
        type="button"
        onClick={concluir}
        disabled={feita}
        aria-label={feita ? `Concluída: ${tarefa.titulo}` : `Concluir: ${tarefa.titulo}`}
        className="group/feita denso:-mt-1.5 denso:size-9 -mt-2 grid size-11 shrink-0 place-items-center focus-visible:outline-none"
      >
        <span
          className={cn(
            'group-focus-visible/feita:ring-ring/50 grid size-5 place-items-center rounded-full border-[1.5px] transition-colors group-focus-visible/feita:ring-[3px]',
            feita
              ? 'border-primary-texto bg-primary text-primary-foreground'
              : 'border-muted-foreground group-hover/feita:border-primary-texto group-hover/feita:bg-primary/15',
          )}
        >
          {feita && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:justify-between md:gap-4">
        <div className="min-w-0">
          {tarefa.automatica && (
            <Selo tom="neutro" className="mb-1" data-testid="selo-automatica">
              <Sparkles className="text-primary-texto size-3" aria-hidden />
              Automática · {tarefa.automatica.motivo}
            </Selo>
          )}
          <p
            className={cn(
              'text-sm font-medium break-words',
              feita && 'text-muted-foreground line-through',
            )}
          >
            {tarefa.titulo}
          </p>
          <p
            className={cn(
              'text-sm',
              tarefa.atrasada && !feita ? 'text-erro font-medium' : 'text-muted-foreground',
            )}
          >
            {tarefa.atrasada && !feita ? 'Atrasada · ' : ''}
            {tarefa.quando}
            {tarefa.responsavelNome ? ` · ${tarefa.responsavelNome}` : ''}
          </p>
          {tarefa.lead && (
            <Link
              href={`/app/leads/${tarefa.lead.id}`}
              className="text-muted-foreground hover:text-foreground text-sm font-medium underline-offset-2 hover:underline"
            >
              {tarefa.lead.nome}
              {tarefa.lead.telefone ? ` · ${tarefa.lead.telefone}` : ''}
            </Link>
          )}
        </div>
        {!feita && (
          <div className="flex shrink-0 flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="max-md:-ml-2.5"
              onClick={() => setAdiando(true)}
            >
              <Clock aria-hidden />
              Adiar
            </Button>
            {(tarefa.mensagemSugerida || tarefa.automatica) && (
              <BotaoWhatsApp
                leadId={leadId}
                tarefaId={tarefa.id}
                textoInicial={tarefa.mensagemSugerida}
                situacaoInicial={tarefa.automatica?.situacao}
                rotulo="Enviar no WhatsApp"
                className="denso:h-8 h-9 px-2.5"
              />
            )}
          </div>
        )}
      </div>
      <AdiarTarefa tarefaId={tarefa.id} aberto={adiando} onAbertoChange={setAdiando} />
    </li>
  );
}

// ---------------------------------------------------------------------------
// Visitas
// ---------------------------------------------------------------------------
export type VisitaVista = {
  id: string;
  status: string;
  titulo: string;
  observacoes: string | null;
};

export function ItemVisita({ visita, leadId }: { visita: VisitaVista; leadId: string }) {
  const { executar, executando, campos } = useAcao();
  const [modo, setModo] = useState<'confirmar' | 'remarcar' | 'cancelar' | null>(null);
  const [quando, setQuando] = useState('');
  const [motivo, setMotivo] = useState('');
  const fechar = () => setModo(null);
  return (
    <li className="px-4 py-3" data-testid="visita">
      <p className="text-sm font-medium">{visita.titulo}</p>
      {visita.observacoes && <p className="text-muted-foreground text-sm">{visita.observacoes}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {visita.status === 'solicitada' && (
          <Button type="button" size="sm" onClick={() => setModo('confirmar')}>
            Confirmar dia e hora
          </Button>
        )}
        {visita.status === 'confirmada' && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={executando}
              onClick={() => executar(() => marcarVisitaRealizada(visita.id, leadId))}
            >
              Realizada
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setModo('remarcar')}>
              Remarcar
            </Button>
          </>
        )}
        {(visita.status === 'solicitada' || visita.status === 'confirmada') && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setModo('cancelar')}>
            Cancelar
          </Button>
        )}
      </div>
      <Folha
        aberto={modo !== null}
        onAbertoChange={(v) => !v && fechar()}
        titulo={
          modo === 'cancelar'
            ? 'Cancelar visita'
            : modo === 'remarcar'
              ? 'Remarcar visita'
              : 'Confirmar visita'
        }
      >
        {modo === 'cancelar' ? (
          <div className="flex flex-col gap-3">
            <Input
              aria-label="Motivo (opcional)"
              placeholder="Motivo (opcional)"
              value={motivo}
              maxLength={300}
              onChange={(e) => setMotivo(e.target.value)}
            />
            <Button
              type="button"
              variant="destructive"
              disabled={executando}
              onClick={() => executar(() => cancelarVisita(visita.id, leadId, motivo), fechar)}
            >
              Cancelar visita
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <CampoQuando
              id={`visita-${visita.id}`}
              valor={quando}
              onChange={setQuando}
              erro={campos.quando}
              atalhos={['amanhã 10h', 'amanhã 15h', 'em 2 dias 10h', 'em 2 dias 15h']}
            />
            <Button
              type="button"
              disabled={executando || !quando}
              onClick={() =>
                executar(
                  () => confirmarVisita(visita.id, leadId, { quando }, modo === 'remarcar'),
                  fechar,
                )
              }
            >
              {modo === 'remarcar' ? 'Remarcar' : 'Confirmar visita'}
            </Button>
          </div>
        )}
      </Folha>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Linha do tempo unificada (com o filtro "só notas")
// ---------------------------------------------------------------------------
export type ItemTempo = {
  id: string;
  texto: string;
  quando: string;
  nota?: { id: string; texto: string; podeEditar: boolean; podeApagar: boolean; editada: boolean };
};

function Nota({ nota, leadId }: { nota: NonNullable<ItemTempo['nota']>; leadId: string }) {
  const { executar, executando } = useAcao();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(nota.texto);
  if (editando) {
    return (
      <div className="mt-1 flex flex-col gap-2">
        <Textarea
          aria-label="Editar nota"
          rows={3}
          maxLength={2000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            disabled={executando || !texto.trim()}
            onClick={() =>
              executar(
                () => editarNota(nota.id, leadId, { texto }),
                () => setEditando(false),
              )
            }
          >
            Salvar
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditando(false)}>
            Desistir
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="bg-muted mt-1.5 rounded-md px-3 py-2">
      <p className="text-sm whitespace-pre-wrap">{nota.texto}</p>
      {(nota.podeEditar || nota.podeApagar || nota.editada) && (
        <div className="mt-1 flex items-center gap-1">
          {nota.editada && <span className="text-muted-foreground mr-auto text-xs">editada</span>}
          {nota.podeEditar && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Editar nota"
              onClick={() => setEditando(true)}
            >
              <Pencil aria-hidden />
            </Button>
          )}
          {nota.podeApagar && (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="Apagar nota"
              disabled={executando}
              onClick={() => executar(() => apagarNota(nota.id, leadId))}
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function LinhaDoTempo({ itens, leadId }: { itens: ItemTempo[]; leadId: string }) {
  const [soNotas, setSoNotas] = useState(false);
  const visiveis = soNotas ? itens.filter((i) => i.nota) : itens;
  return (
    <section aria-labelledby="titulo-tempo" className="bg-card rounded-card border">
      <div className="flex min-h-12 items-center justify-between gap-2 border-b py-1.5 pr-4 pl-4">
        <h2 id="titulo-tempo" className="text-sm font-semibold">
          Linha do tempo
        </h2>
        <label className="text-muted-foreground denso:min-h-8 flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="shrink-0"
            checked={soNotas}
            onChange={(e) => setSoNotas(e.target.checked)}
          />
          Só notas
        </label>
      </div>
      {visiveis.length === 0 ? (
        <p className="text-muted-foreground p-4 text-sm">
          {soNotas
            ? 'Nenhuma nota ainda. Use ⋯ → Nota para anotar algo do cliente.'
            : 'Nada por aqui ainda.'}
        </p>
      ) : (
        <ol
          className="before:bg-border relative flex flex-col gap-4 p-4 before:absolute before:top-6 before:bottom-8 before:left-[1.21875rem] before:w-px"
          data-testid="linha-do-tempo"
        >
          {visiveis.map((i) => (
            <li key={i.id} className="relative pl-5 text-sm">
              <span
                className={cn(
                  'ring-card absolute top-1.5 left-0 size-2 rounded-full ring-4',
                  i.nota ? 'bg-primary-texto' : 'bg-muted-foreground',
                )}
                aria-hidden
              />
              <span className="block">{i.texto}</span>
              <span className="text-muted-foreground text-xs">{i.quando}</span>
              {i.nota && <Nota nota={i.nota} leadId={leadId} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
