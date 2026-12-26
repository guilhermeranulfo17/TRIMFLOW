'use client';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { definirMenuRecolhido } from '@/server/actions/menu';
import { Logo } from './logo';
import { BadgePendencia } from './badge-pendencia';
import { PendenteLink } from './pendente-link';
import { itemAtivo, itensNav, type ItemNav } from './nav-items';

const ITEM =
  'rounded-control focus-visible:ring-ring/50 relative flex h-9 items-center text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none';

function ItemMenu({
  item: { href, rotulo, icone: Icone },
  ativo,
  recolhido,
  quantidade,
}: {
  item: ItemNav;
  ativo: boolean;
  recolhido: boolean;
  quantidade: number;
}) {
  const link = (
    <Link
      href={href}
      aria-current={ativo ? 'page' : undefined}
      aria-label={recolhido ? rotulo : undefined}
      className={cn(
        ITEM,
        recolhido ? 'w-9 justify-center' : 'gap-2.5 px-2.5',
        ativo
          ? 'bg-accent text-foreground'
          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
      )}
    >
      <Icone
        className={cn('size-[1.125rem] shrink-0', ativo && 'text-primary-texto')}
        strokeWidth={1.75}
        aria-hidden
      />
      {!recolhido && rotulo}
      <PendenteLink className={recolhido ? 'absolute -bottom-0.5' : undefined} />
      <BadgePendencia
        quantidade={quantidade}
        className={
          recolhido
            ? 'bg-alerta text-background absolute -top-1 -right-1 min-w-4 text-[10px] leading-4'
            : 'ml-auto'
        }
      />
    </Link>
  );
  if (!recolhido) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{rotulo}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Navegação lateral (desktop, ≥ md), colada na borda: o dia a dia em cima, a configuração no pé.
 * Recolhida, só os ícones (o nome aparece ao passar o mouse e para o leitor de tela). A escolha
 * vale para o aparelho (cookie orkestra_menu, lido no servidor para o painel não piscar).
 */
export function Sidebar({
  badges = {},
  dono = false,
  recolhido: recolhidoInicial = false,
}: {
  badges?: Record<string, number>;
  dono?: boolean;
  recolhido?: boolean;
}) {
  const pathname = usePathname();
  const itens = itensNav(dono);
  const [recolhido, setRecolhido] = useState(recolhidoInicial);
  const [, iniciar] = useTransition();

  function alternar() {
    const novo = !recolhido;
    setRecolhido(novo);
    iniciar(() => definirMenuRecolhido(novo));
  }

  const RotuloBotao = recolhido ? 'Abrir o menu' : 'Recolher o menu';
  const IconeBotao = recolhido ? PanelLeftOpen : PanelLeftClose;
  const desenhar = (lista: readonly ItemNav[]) =>
    lista.map((item) => (
      <ItemMenu
        key={item.href}
        item={item}
        ativo={itemAtivo(pathname, item.href)}
        recolhido={recolhido}
        quantidade={badges[item.href] ?? 0}
      />
    ));

  return (
    <aside
      className={cn(
        'bg-sidebar sticky top-0 hidden h-dvh shrink-0 flex-col border-r transition-[width] duration-200 motion-reduce:transition-none md:flex',
        recolhido ? 'w-15 items-center' : 'w-58',
      )}
      data-testid="menu-lateral"
      data-recolhido={recolhido}
    >
      <Link
        href="/app/leads"
        className={cn(
          'focus-visible:ring-ring/50 rounded-control flex h-14 shrink-0 items-center focus-visible:ring-2 focus-visible:outline-none',
          recolhido ? 'justify-center' : 'px-5',
        )}
        aria-label="Orkestra, ir para Leads"
      >
        <Logo compacto={recolhido} className={recolhido ? '[&_svg]:size-7' : undefined} />
      </Link>
      <nav
        aria-label="Principal"
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pt-2 pb-2',
          recolhido ? 'items-center px-2' : 'px-3',
        )}
      >
        {desenhar(itens.filter((i) => !i.configuracao))}
        <span className="flex-1" aria-hidden />
        {desenhar(itens.filter((i) => i.configuracao))}
      </nav>
      <div className={cn('border-t py-2', recolhido ? 'px-2' : 'w-full px-3')}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={alternar}
              aria-label={RotuloBotao}
              aria-expanded={!recolhido}
              className={cn(
                ITEM,
                'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                recolhido ? 'w-9 justify-center' : 'w-full gap-2.5 px-2.5',
              )}
              data-testid="alternar-menu"
            >
              <IconeBotao className="size-[1.125rem] shrink-0" strokeWidth={1.75} aria-hidden />
              {!recolhido && 'Recolher menu'}
            </button>
          </TooltipTrigger>
          {recolhido && <TooltipContent side="right">Abrir o menu</TooltipContent>}
        </Tooltip>
      </div>
    </aside>
  );
}
