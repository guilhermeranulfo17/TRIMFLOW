import Link from 'next/link';
import { cn } from '@/lib/utils';
import { PendenteLink } from './pendente-link';
import { CLASSE_SEGMENTADO, classeSegmento } from './segmentado';

export type AbaUrl = {
  chave: string;
  href: string;
  rotulo: string;
  ativo: boolean;
  /** quantidade ao lado do nome */
  contagem?: number;
  testid?: string;
};

/**
 * Filtro ou visão que mora na URL (Clientes, Contratos, Financeiro, Números…): controle
 * segmentado, rolável no celular, com o retorno imediato no próprio link.
 */
export function AbasUrl({
  rotulo,
  abas,
  className,
  ...props
}: { rotulo: string; abas: AbaUrl[] } & Omit<React.ComponentProps<'nav'>, 'children'>) {
  return (
    <nav aria-label={rotulo} className={cn('min-w-0', className)} {...props}>
      <ul className={CLASSE_SEGMENTADO}>
        {abas.map((a) => (
          <li key={a.chave} className="shrink-0">
            <Link
              href={a.href}
              aria-current={a.ativo ? 'page' : undefined}
              className={classeSegmento(a.ativo)}
              data-testid={a.testid}
            >
              {a.rotulo}
              {a.contagem !== undefined && (
                <span className="text-muted-foreground text-xs tabular-nums">{a.contagem}</span>
              )}
              <PendenteLink />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
