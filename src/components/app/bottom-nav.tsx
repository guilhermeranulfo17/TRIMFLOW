'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { BadgePendencia } from './badge-pendencia';
import { PendenteLink } from './pendente-link';
import { itemAtivo, itensNav } from './nav-items';

/** Barra de navegação inferior (celular, < md). */
export function BottomNav({
  badges = {},
  dono = false,
}: {
  badges?: Record<string, number>;
  dono?: boolean;
}) {
  const pathname = usePathname();
  const itens = itensNav(dono, true);
  return (
    <nav
      aria-label="Principal"
      className="bg-sidebar/95 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className={cn('grid', itens.length > 4 ? 'grid-cols-5' : 'grid-cols-4')}>
        {itens.map(({ href, rotulo, curto, icone: Icone }) => {
          const ativo = itemAtivo(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={ativo ? 'page' : undefined}
                aria-label={rotulo}
                className={cn(
                  'flex h-15 flex-col items-center justify-center gap-1 px-1 text-[11px] leading-tight font-medium',
                  ativo ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'relative grid h-6 w-12 place-items-center transition-colors',
                    ativo && 'text-primary-texto',
                  )}
                >
                  <Icone className="size-5.5" strokeWidth={ativo ? 2 : 1.75} aria-hidden />
                  <BadgePendencia
                    quantidade={badges[href] ?? 0}
                    className="bg-alerta text-background absolute -top-1.5 right-0 min-w-4 text-[10px] leading-4"
                  />
                </span>
                <span className="flex max-w-full items-center gap-1 truncate">
                  {itens.length > 4 ? (curto ?? rotulo) : rotulo}
                  <PendenteLink className="size-3" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
