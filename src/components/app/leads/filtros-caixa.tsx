'use client';

import { Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Folha } from '@/components/app/agenda/folha';
import { classeCampo } from '@/components/app/form/estilos';
import { classeFiltro } from '@/components/app/segmentado';
import { CLASSE_SELO, TOM_SELO } from '@/components/app/selo';
import { Button } from '@/components/ui/button';
import {
  contarFiltros,
  filtrosParaUrl,
  ORIGENS_LEAD,
  ROTULO_ATALHO,
  type FiltrosCaixa,
} from '@/domain/leads/filtros';
import { ROTULO_TEMPERATURA } from '@/domain/leads/temperatura';
import { ROTULO_ORIGEM } from '@/domain/publico/origem';
import {
  ROTULO_STATUS_LEAD,
  STATUS_LEAD,
  TEMPERATURAS,
  type StatusLead,
} from '@/domain/publico/status-lead';
import { cn } from '@/lib/utils';

type Usuario = { id: string; nome: string };

function alternar<T>(lista: T[] | undefined, valor: T): T[] | undefined {
  const atual = lista ?? [];
  const nova = atual.includes(valor) ? atual.filter((x) => x !== valor) : [...atual, valor];
  return nova.length ? nova : undefined;
}

function Chip({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" aria-pressed={ativo} onClick={onClick} className={classeFiltro(ativo)}>
      {children}
    </button>
  );
}

function Controles({
  f,
  mudar,
  usuarios,
}: {
  f: FiltrosCaixa;
  mudar: (p: Partial<FiltrosCaixa>) => void;
  usuarios: Usuario[];
}) {
  return (
    <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Responsável</legend>
        <div className="flex flex-wrap gap-2">
          <Chip
            ativo={f.responsavel === 'meus'}
            onClick={() => mudar({ responsavel: f.responsavel === 'meus' ? undefined : 'meus' })}
          >
            Meus
          </Chip>
          <Chip
            ativo={f.responsavel === 'sem'}
            onClick={() => mudar({ responsavel: f.responsavel === 'sem' ? undefined : 'sem' })}
          >
            Sem responsável
          </Chip>
          {usuarios.length > 1 && (
            <select
              aria-label="Responsável específico"
              className={cn(classeCampo, 'denso:h-8 h-10 w-auto')}
              value={
                f.responsavel && f.responsavel !== 'meus' && f.responsavel !== 'sem'
                  ? f.responsavel
                  : ''
              }
              onChange={(e) => mudar({ responsavel: e.target.value || undefined })}
            >
              <option value="">Qualquer pessoa</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </select>
          )}
        </div>
      </fieldset>
      {/* no funil a coluna já é a etapa: o filtro de status não se aplica */}
      {f.visao === 'lista' && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Status</legend>
          <div className="flex flex-wrap gap-2">
            {STATUS_LEAD.map((s: StatusLead) => (
              <Chip
                key={s}
                ativo={!!f.status?.includes(s)}
                onClick={() => mudar({ status: alternar(f.status, s) })}
              >
                {ROTULO_STATUS_LEAD[s]}
              </Chip>
            ))}
          </div>
          <p className="text-muted-foreground mt-1 text-xs">
            Sem status marcado, a caixa mostra só os leads em negociação.
          </p>
        </fieldset>
      )}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Temperatura</legend>
        <div className="flex flex-wrap gap-2">
          {TEMPERATURAS.map((t) => (
            <Chip
              key={t}
              ativo={!!f.temperatura?.includes(t)}
              onClick={() => mudar({ temperatura: alternar(f.temperatura, t) })}
            >
              {ROTULO_TEMPERATURA[t]}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Origem</legend>
        <div className="flex flex-wrap gap-2">
          {ORIGENS_LEAD.map((o) => (
            <Chip
              key={o}
              ativo={!!f.origem?.includes(o)}
              onClick={() => mudar({ origem: alternar(f.origem, o) })}
            >
              {ROTULO_ORIGEM[o]}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Data da festa</legend>
        <div className="grid max-w-sm grid-cols-2 gap-2">
          <label className="text-muted-foreground text-xs">
            De
            <input
              type="date"
              className={classeCampo}
              value={f.eventoDe ?? ''}
              onChange={(e) => mudar({ eventoDe: e.target.value || undefined })}
            />
          </label>
          <label className="text-muted-foreground text-xs">
            Até
            <input
              type="date"
              className={classeCampo}
              value={f.eventoAte ?? ''}
              onChange={(e) => mudar({ eventoAte: e.target.value || undefined })}
            />
          </label>
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-2">
        <Chip
          ativo={!!f.atrasadas}
          onClick={() => mudar({ atrasadas: f.atrasadas ? undefined : true })}
        >
          Com tarefa atrasada
        </Chip>
        <Chip ativo={!!f.teste} onClick={() => mudar({ teste: f.teste ? undefined : true })}>
          Incluir leads de teste
        </Chip>
      </div>
    </div>
  );
}

/**
 * Busca e filtros da caixa. Tudo vai para a URL (compartilhável; voltar do navegador mantém).
 * Celular: sheet com "Aplicar". Desktop: painel aberto que aplica na hora.
 */
export function FiltrosCaixa({
  filtros,
  usuarios,
  visao,
}: {
  filtros: FiltrosCaixa;
  usuarios: Usuario[];
  /** alternador Funil/Lista, na mesma linha da busca */
  visao?: React.ReactNode;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [rascunho, setRascunho] = useState<FiltrosCaixa>(filtros);
  const [busca, setBusca] = useState(filtros.busca ?? '');
  const [desktopAberto, setDesktopAberto] = useState(contarFiltros(filtros) > 0);
  // a página não tem esqueleto (ARQUITETURA §60): enquanto a lista nova não chega, o ícone da
  // busca vira o indicador de carregando
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    setRascunho(filtros);
    setBusca(filtros.busca ?? '');
  }, [filtros]);

  const ir = (f: FiltrosCaixa) => {
    const qs = filtrosParaUrl(f);
    iniciar(() => router.push(`/app/leads${qs ? `?${qs}` : ''}`, { scroll: false }));
  };
  const total = contarFiltros(filtros);

  return (
    <div className="flex flex-col gap-2" aria-busy={pendente || undefined}>
      {' '}
      <div className="flex flex-wrap gap-2">
        {visao}
        <form
          role="search"
          className="relative min-w-48 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            ir({ ...filtros, busca: busca.trim() || undefined });
          }}
        >
          {pendente ? (
            <Loader2
              className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin"
              aria-hidden
              data-testid="filtros-pendente"
            />
          ) : (
            <Search
              className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden
            />
          )}
          <input
            type="search"
            name="q"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou telefone"
            aria-label="Buscar lead"
            className="bg-card border-input focus-visible:border-ring focus-visible:ring-ring/25 rounded-control denso:h-9 h-11 w-full border pr-3 pl-9 text-base focus-visible:ring-[3px] focus-visible:outline-none md:text-sm"
          />
        </form>
        <Button
          type="button"
          variant="outline"
          className="h-11 md:hidden"
          onClick={() => setAberto(true)}
          aria-label={`Filtros${total ? ` (${total} ligados)` : ''}`}
        >
          <SlidersHorizontal aria-hidden />
          {total > 0 && <span className="tabular-nums">{total}</span>}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="denso:h-9 hidden h-11 md:inline-flex"
          aria-expanded={desktopAberto}
          onClick={() => setDesktopAberto((v) => !v)}
        >
          <SlidersHorizontal aria-hidden />
          Filtros{total > 0 ? ` (${total})` : ''}
        </Button>
      </div>
      {(filtros.atalho || total > 0 || filtros.busca) && (
        <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="filtros-ativos">
          {filtros.atalho && (
            <span className={cn(CLASSE_SELO, TOM_SELO.neutro)}>
              {ROTULO_ATALHO[filtros.atalho]}
            </span>
          )}
          {filtros.busca && (
            <span className={cn(CLASSE_SELO, TOM_SELO.neutro)}>“{filtros.busca}”</span>
          )}
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground denso:min-h-8 inline-flex min-h-10 items-center gap-1 text-sm transition-colors"
            onClick={() => ir({ visao: filtros.visao })}
          >
            <X className="size-4" aria-hidden />
            Limpar
          </button>
        </div>
      )}
      {desktopAberto && (
        <div
          className="bg-card rounded-card hidden border p-4 md:block"
          data-testid="barra-filtros"
        >
          <Controles f={filtros} mudar={(p) => ir({ ...filtros, ...p })} usuarios={usuarios} />
        </div>
      )}
      <Folha aberto={aberto} onAbertoChange={setAberto} titulo="Filtros">
        <Controles
          f={rascunho}
          mudar={(p) => setRascunho((r) => ({ ...r, ...p }))}
          usuarios={usuarios}
        />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setRascunho({ busca: filtros.busca, atalho: filtros.atalho, visao: filtros.visao })
            }
          >
            Limpar
          </Button>
          <Button
            type="button"
            onClick={() => {
              setAberto(false);
              ir(rascunho);
            }}
          >
            Aplicar
          </Button>
        </div>
      </Folha>
    </div>
  );
}
