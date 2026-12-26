import {
  BarChart3,
  CalendarDays,
  Check,
  FileSignature,
  Flame,
  House,
  Minus,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { Logo } from '@/components/app/logo';
import { IconeWhatsApp } from '@/components/publico/icone-whatsapp';
import { ROTULO_ETAPA } from '@/domain/leads/funil';
import { cn } from '@/lib/utils';

/*
 * Maquetes da landing (§95 e §101): desenho em HTML e CSS das telas do produto, não captura.
 * Seguem o desenho atual do painel e do link público; mudou lá, mude aqui. Só dados fictícios
 * (primeiro nome, sem telefone), marcados com `data-exemplo` e a etiqueta "Exemplo ilustrativo".
 * Os valores são os mesmos do Buffet Exemplo da demonstração.
 */

export function EtiquetaExemplo({ className }: { className?: string }) {
  return (
    <span className={cn('text-muted-foreground text-xs whitespace-nowrap', className)}>
      Exemplo ilustrativo
    </span>
  );
}

const MENU = [
  { icone: House, rotulo: 'Início', ativo: true },
  { icone: Users, rotulo: 'Clientes' },
  { icone: CalendarDays, rotulo: 'Agenda' },
  { icone: FileSignature, rotulo: 'Contratos' },
  { icone: Wallet, rotulo: 'Financeiro' },
  { icone: BarChart3, rotulo: 'Números' },
];

const COLUNAS = [
  {
    etapa: 'novo' as const,
    leads: [
      { nome: 'Rafaela', festa: 'Aniversário infantil', quando: 'Sáb, 16/01', valor: 'R$ 4.950' },
      { nome: 'Bruno', festa: '15 anos', quando: 'Sex, 05/02', valor: 'R$ 6.160' },
      { nome: 'Patrícia', festa: 'Batizado', quando: 'Dom, 07/02', valor: 'R$ 4.290' },
    ],
  },
  {
    etapa: 'conversa' as const,
    leads: [
      { nome: 'Camila', festa: 'Aniversário infantil', quando: 'Dom, 24/01', valor: 'R$ 4.290' },
      { nome: 'Diego', festa: 'Aniversário infantil', quando: 'Sáb, 13/02', valor: 'R$ 4.950' },
    ],
  },
  {
    etapa: 'proposta' as const,
    leads: [
      {
        nome: 'Juliana',
        festa: 'Aniversário infantil',
        quando: 'Sáb, 30/01',
        valor: 'R$ 4.950',
        quente: true,
      },
      { nome: 'Renata', festa: 'Chá revelação', quando: 'Sáb, 20/02', valor: 'R$ 4.290' },
    ],
  },
  {
    etapa: 'pre_reserva' as const,
    leads: [
      { nome: 'Mariana', festa: 'Aniversário infantil', quando: 'Sáb, 30/01', valor: 'R$ 4.950' },
    ],
  },
];

/** O Início do painel em funil, dentro da janela do sistema (topo da landing, no computador). */
export function PainelDeExemplo({ className }: { className?: string }) {
  return (
    <div
      className={cn('bg-background flex overflow-hidden border text-left', className)}
      data-exemplo
      aria-hidden
    >
      <div className="bg-sidebar hidden w-44 shrink-0 flex-col border-r px-3 py-4 lg:flex">
        <Logo className="px-2 [&_svg]:h-3" />
        <ul className="mt-6 space-y-0.5 text-[0.8125rem] font-medium">
          {MENU.map(({ icone: Icone, rotulo, ativo }) => (
            <li
              key={rotulo}
              className={cn(
                'flex h-8 items-center gap-2.5 rounded-md px-2',
                ativo ? 'bg-secondary text-foreground' : 'text-muted-foreground',
              )}
            >
              <Icone className={cn('size-4', ativo && 'text-primary-texto')} />
              {rotulo}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0 flex-1 px-5 pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-base font-semibold tracking-[-0.01em]">Início</p>
          <EtiquetaExemplo />
        </div>
        <dl className="bg-card mt-4 grid grid-cols-3 divide-x rounded-lg border">
          {[
            ['Para responder', '3'],
            ['Tarefas de hoje', '4'],
            ['Pré-reservas', '1'],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="px-4 py-3">
              <dt className="text-muted-foreground truncate text-xs">{rotulo}</dt>
              <dd className="mt-0.5 text-xl font-semibold tracking-[-0.02em] tabular-nums">
                {valor}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 grid grid-cols-4 gap-3">
          {COLUNAS.map((c) => (
            <div key={c.etapa} className="min-w-0">
              <p className="flex items-center gap-2 pb-2 text-xs font-medium">
                <span className="truncate">{ROTULO_ETAPA[c.etapa]}</span>
                <span className="text-muted-foreground tabular-nums">{c.leads.length}</span>
              </p>
              <div className="space-y-2">
                {c.leads.map((l) => (
                  <div key={l.nome} className="bg-card rounded-lg border px-3 py-2.5">
                    <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold">
                      {l.nome}
                      {'quente' in l && l.quente && <Flame className="text-quente size-3.5" />}
                    </p>
                    <p className="text-muted-foreground mt-0.5 truncate text-xs">{l.festa}</p>
                    <p className="mt-2 flex justify-between gap-2 text-xs tabular-nums">
                      <span className="text-muted-foreground truncate">{l.quando}</span>
                      <span className="shrink-0 font-medium">{l.valor}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const PACOTES = [
  { nome: 'Alegria', valor: 'R$ 4.290,00' },
  { nome: 'Super', valor: 'R$ 4.950,00', escolhido: true },
  { nome: 'Encanto', valor: 'R$ 6.160,00' },
];

/** O link público no celular do cliente: escolhendo o pacote e vendo o preço. */
export function CelularDeExemplo({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'w-[17rem] rounded-[2.25rem] border border-white/15 bg-[#1a1c1a] p-2 text-left',
        className,
      )}
      data-exemplo
      aria-hidden
    >
      <div className="overflow-hidden rounded-[1.75rem] bg-white text-[#161616]">
        <div className="border-b border-[#e3e5e3] px-4 pt-5 pb-3">
          <p className="text-xs text-[#575b57]">Buffet Exemplo</p>
          <p className="text-sm font-semibold">Escolha o pacote</p>
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-[#eceeec]">
            <div className="h-full w-3/5 rounded-full bg-[#1e7a3f]" />
          </div>
        </div>
        <div className="px-4 pt-3 pb-4">
          <div className="flex items-center justify-between text-[0.8125rem] font-medium">
            Convidados
            <span className="flex items-center gap-3 tabular-nums">
              <span className="grid size-7 place-items-center rounded-lg border border-[#d3d6d3]">
                <Minus className="size-3.5" />
              </span>
              50
              <span className="grid size-7 place-items-center rounded-lg border border-[#d3d6d3]">
                <Plus className="size-3.5" />
              </span>
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {PACOTES.map((p) => (
              <div
                key={p.nome}
                className={cn(
                  'flex items-center justify-between rounded-xl border px-3 py-2.5',
                  p.escolhido
                    ? 'border-[#1e7a3f] bg-[#1e7a3f]/[0.06] ring-1 ring-[#1e7a3f]'
                    : 'border-[#e3e5e3]',
                )}
              >
                <span>
                  <span className="block text-[0.8125rem] font-semibold">{p.nome}</span>
                  <span className="block text-xs text-[#575b57] tabular-nums">{p.valor}</span>
                </span>
                {p.escolhido && (
                  <span className="grid size-5 place-items-center rounded-full bg-[#1e7a3f] text-white">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-xs text-[#575b57]">Total da festa</span>
            <span className="text-lg font-semibold tracking-[-0.02em] tabular-nums">
              R$ 4.950,00
            </span>
          </div>
          <div className="mt-3 rounded-xl bg-[#1e7a3f] py-2.5 text-center text-[0.8125rem] font-semibold text-white">
            Continuar
          </div>
        </div>
      </div>
    </div>
  );
}

const HOJE = [
  {
    nome: 'Juliana',
    motivo: 'Abriu a proposta 3 vezes',
    quando: '10:20',
    quente: true,
    ativo: true,
  },
  { nome: 'Rafaela', motivo: 'Pedido novo pelo link', quando: '09:48' },
  { nome: 'Mariana', motivo: 'Pré-reserva vence amanhã', quando: '09:15' },
  { nome: 'Camila', motivo: 'Confirmar a visita de sábado', quando: 'Ontem' },
];

/** O dia do dono: quem precisa de retorno e a mensagem pronta para o WhatsApp dele. */
export function HojeDeExemplo() {
  return (
    <div className="bg-card overflow-hidden rounded-xl border" data-exemplo aria-hidden>
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <p className="text-sm font-semibold">Hoje</p>
        <EtiquetaExemplo />
      </div>
      <div className="grid sm:grid-cols-[0.9fr_1.1fr]">
        <ul className="divide-y border-b sm:border-r sm:border-b-0">
          {HOJE.map((l) => (
            <li
              key={l.nome}
              className={cn(
                'flex items-start justify-between gap-3 px-4 py-3.5',
                l.ativo && 'bg-secondary',
              )}
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  {l.nome}
                  {l.quente && <Flame className="text-quente size-3.5" />}
                </p>
                <p className="text-muted-foreground mt-0.5 text-xs">{l.motivo}</p>
              </div>
              <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                {l.quando}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col p-5">
          <p className="text-base font-semibold">Juliana</p>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Aniversário infantil · Sáb, 30/01 · 50 convidados
          </p>
          <p className="mt-5 text-xs font-medium">Mensagem pronta</p>
          <p className="bg-background text-foreground/90 mt-2 rounded-lg border p-3.5 text-sm">
            Oi, Juliana! Vi que você está olhando a proposta da festa de 30/01. A data ainda está
            livre. Quer que eu segure para você?
          </p>
          <span className="bg-primary text-primary-foreground mt-3 flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold">
            <IconeWhatsApp className="size-4" />
            Abrir no WhatsApp
          </span>
        </div>
      </div>
    </div>
  );
}
