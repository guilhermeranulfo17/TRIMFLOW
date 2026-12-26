import { buttonVariants } from '@/components/ui/button';
import { Search, UsersRound } from 'lucide-react';
import type { Metadata } from 'next';
import { ChamadaModulo } from '@/components/app/solucoes/chamada-modulo';
import Form from 'next/form';
import Link from 'next/link';
import { AbasUrl } from '@/components/app/abas-url';
import { EmptyState } from '@/components/app/empty-state';
import { CabecalhoLista, CLASSE_LINHA, CLASSE_LISTA } from '@/components/app/lista';
import { PendenteLink } from '@/components/app/pendente-link';
import { Selo } from '@/components/app/selo';
import { TituloPagina } from '@/components/app/titulo-pagina';
import {
  FILTROS_CLIENTES,
  LIMITE_CLIENTES,
  ROTULO_FILTRO_CLIENTES,
  buscaClientesDaUrl,
  filtroClientesDaUrl,
  limiteDaUrl,
  telaClientes,
  type Cliente,
  type FiltroClientes,
} from '@/domain/clientes';
import { diasEntre, formatData, type DataCivil } from '@/domain/dates';
import { formatBRL } from '@/domain/money';
import { formatPhoneBR } from '@/domain/phone';
import { cn } from '@/lib/utils';
import { exigirSessao } from '@/server/auth/sessao';
import { carregarClientes } from '@/server/clientes/carregar';

export const metadata: Metadata = { title: 'Clientes' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function url(filtro: FiltroClientes, busca: string, limite?: number): string {
  const p = new URLSearchParams();
  if (filtro !== 'todos') p.set('filtro', filtro);
  if (busca) p.set('busca', busca);
  if (limite) p.set('limite', String(limite));
  const s = p.toString();
  return s ? `/app/clientes?${s}` : '/app/clientes';
}

function quandoAniversario(aniversario: DataCivil, hoje: DataCivil): string {
  const d = diasEntre(hoje, aniversario);
  if (d === 0) return 'Faz 1 ano hoje';
  if (d > 0) return `Faz aniversário da festa em ${formatData(aniversario)}`;
  return `Fez aniversário da festa em ${formatData(aniversario)}`;
}

const COLUNAS = 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.6fr)_9rem]';

function Linha({ c, hoje, dono }: { c: Cliente; hoje: DataCivil; dono: boolean }) {
  const n = c.festas.length;
  const festas = `${n} ${n === 1 ? 'festa' : 'festas'}`;
  return (
    <li>
      <Link
        href={`/app/clientes/${c.id}`}
        className={cn(CLASSE_LINHA, COLUNAS)}
        data-testid="item-cliente"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium break-words">
          {c.nome}
          {c.horaDeChamar && (
            <Selo tom="primario" data-testid="selo-chamar">
              Chamar de novo
            </Selo>
          )}
          <PendenteLink />
        </span>
        <span className="text-muted-foreground order-3 text-sm tabular-nums lg:order-none">
          {c.whatsapp ? formatPhoneBR(c.whatsapp) : 'Sem WhatsApp'}
        </span>
        <span className="order-5 col-span-2 text-sm lg:order-none lg:col-span-1">
          <span className={cn(c.horaDeChamar ? 'text-foreground' : 'text-muted-foreground')}>
            {c.proximaFesta
              ? `Próxima festa: ${formatData(c.proximaFesta)}`
              : c.emNegociacao
                ? 'Pediu orçamento de novo'
                : c.horaDeChamar && c.aniversario
                  ? quandoAniversario(c.aniversario, hoje)
                  : c.ultimaFesta
                    ? `Última festa: ${formatData(c.ultimaFesta)}`
                    : null}
          </span>
        </span>
        <span className="order-2 text-right text-sm font-medium tabular-nums lg:order-none">
          {dono && c.totalCentavos > 0 && formatBRL(c.totalCentavos)}
          <span className="text-muted-foreground hidden text-xs font-normal lg:block">
            {festas}
          </span>
        </span>
        <span className="text-muted-foreground order-4 text-right text-sm lg:hidden">{festas}</span>
      </Link>
    </li>
  );
}

/**
 * Clientes (Etapa 12): quem já fechou festa. Busca por nome ou telefone, filtros e o "hora de
 * chamar de novo" (a festa faz um ano e não há outra marcada).
 */
export default async function ClientesPage({ searchParams }: Props) {
  const usuario = await exigirSessao();
  const busca = await searchParams;
  const filtro = filtroClientesDaUrl(busca.filtro);
  const termo = buscaClientesDaUrl(busca.busca);
  const limite = limiteDaUrl(busca.limite);
  const { hoje, clientes } = await carregarClientes(usuario);
  const t = telaClientes(clientes, filtro, termo, limite);
  const dono = usuario.perfil === 'dono';

  return (
    <div className="flex flex-col gap-4">
      <TituloPagina
        className="mb-0"
        descricao="Quem já fechou festa com você, e quem está na hora de chamar de novo."
      >
        Clientes
      </TituloPagina>

      {t.total === 0 ? (
        <EmptyState icone={UsersRound} titulo="Ainda não há clientes">
          Quem fecha festa aparece aqui quando a reserva é confirmada na Agenda. Daqui você vê todas
          as festas de cada cliente e chama de novo quando a festa fizer um ano.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Form action="/app/clientes" className="flex gap-2 lg:w-96" role="search">
              {filtro !== 'todos' && <input type="hidden" name="filtro" value={filtro} />}
              <label className="relative flex-1">
                <span className="sr-only">Buscar cliente</span>
                <Search
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                  aria-hidden
                />
                <input
                  type="search"
                  name="busca"
                  defaultValue={termo}
                  maxLength={80}
                  placeholder="Nome ou telefone"
                  className="rounded-control border-input bg-card focus-visible:border-ring focus-visible:ring-ring/25 denso:h-9 h-11 w-full border pr-3 pl-9 text-base focus-visible:ring-[3px] focus-visible:outline-none md:text-sm"
                  data-testid="busca-clientes"
                />
              </label>
              <button
                type="submit"
                className="rounded-control hover:bg-accent denso:min-h-9 min-h-11 border px-4 text-sm font-medium"
              >
                Buscar
              </button>
            </Form>

            <AbasUrl
              rotulo="Filtrar clientes"
              data-testid="filtros-clientes"
              className="lg:order-first"
              abas={FILTROS_CLIENTES.map((f) => ({
                chave: f,
                href: url(f, termo),
                rotulo: ROTULO_FILTRO_CLIENTES[f],
                ativo: f === filtro,
                contagem: t.contagem[f],
                testid: `filtro-clientes-${f}`,
              }))}
            />
          </div>

          {t.clientes.length === 0 ? (
            <EmptyState icone={UsersRound} titulo="Ninguém por aqui">
              {termo
                ? 'Nenhum cliente com esse nome ou telefone neste filtro.'
                : filtro === 'chamar'
                  ? 'Nenhuma festa fazendo um ano nos próximos 60 dias. Volte depois.'
                  : 'Nenhum cliente com festa marcada.'}
            </EmptyState>
          ) : (
            <div className={CLASSE_LISTA}>
              <CabecalhoLista
                className={COLUNAS}
                colunas={[
                  { rotulo: 'Cliente' },
                  { rotulo: 'WhatsApp' },
                  { rotulo: 'Situação' },
                  { rotulo: dono ? 'Total em festas' : 'Festas', direita: true },
                ]}
              />
              <ul className="divide-y" data-testid="lista-clientes">
                {t.clientes.map((c) => (
                  <Linha key={c.id} c={c} hoje={hoje} dono={dono} />
                ))}
              </ul>
            </div>
          )}
          {t.temMais && (
            <Link
              href={url(filtro, termo, limite + LIMITE_CLIENTES)}
              scroll={false}
              className={buttonVariants({ variant: 'outline', className: 'mx-auto' })}
              data-testid="mais-clientes"
            >
              Mostrar mais
              <PendenteLink />
            </Link>
          )}
        </>
      )}
      <ChamadaModulo
        codigo="orkbis"
        texto="oportunidades de recompra e indicações acompanhadas, com tarefa para o responsável."
      />
    </div>
  );
}
