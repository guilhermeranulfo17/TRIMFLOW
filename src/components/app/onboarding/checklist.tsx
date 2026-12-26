'use client';

import { Check, ChevronDown, Circle, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useToast } from '@/components/app/toast';
import type { ItemChecklist } from '@/domain/onboarding/checklist';
import { cn } from '@/lib/utils';
import { dispensarChecklist } from '@/server/actions/onboarding';
import { BotaoLinkNaBio } from './botao-link-na-bio';

/**
 * "Seu link está X% pronto": itens calculados no servidor, cada um levando à tela que resolve.
 * Recolhível (lembra no navegador) e dispensável (por usuário, reativável em Minha conta).
 */
export function ChecklistLink({
  percentual,
  itens,
  dono,
  inicialAberto = false,
}: {
  percentual: number;
  itens: ItemChecklist[];
  dono: boolean;
  inicialAberto?: boolean;
}) {
  const toast = useToast();
  const router = useRouter();
  const [aberto, setAberto] = useState(inicialAberto);
  const [salvando, iniciar] = useTransition();
  const grupos = [
    { titulo: 'Para o link funcionar', itens: itens.filter((i) => i.obrigatorio) },
    { titulo: 'Para vender melhor', itens: itens.filter((i) => !i.obrigatorio) },
  ];
  return (
    <section
      className="bg-card rounded-card border"
      data-testid="checklist"
      data-percentual={percentual}
    >
      <div className="flex items-center gap-1 py-1.5 pr-1.5 pl-4">
        <button
          type="button"
          onClick={() => setAberto((a) => !a)}
          aria-expanded={aberto}
          className="denso:min-h-9 flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-medium" data-testid="checklist-titulo">
              Seu link está {percentual}% pronto
            </span>
            <span className="text-muted-foreground">
              {itens.filter((i) => !i.feito).length} itens para vender melhor
            </span>
          </span>
          <span
            className="bg-secondary ml-auto h-1.5 w-32 shrink-0 overflow-hidden rounded-full max-sm:hidden"
            aria-hidden
          >
            <span
              className="bg-primary block h-full rounded-full"
              style={{ width: `${percentual}%` }}
            />
          </span>
          <ChevronDown
            className={cn(
              'text-muted-foreground size-4 shrink-0 transition-transform max-sm:ml-auto',
              aberto && 'rotate-180',
            )}
            aria-hidden
          />
        </button>
        <button
          type="button"
          disabled={salvando}
          onClick={() =>
            iniciar(async () => {
              const r = await dispensarChecklist(true);
              if (r.ok) {
                toast.sucesso(r.mensagem);
                router.refresh();
              } else toast.erro(r.erro);
            })
          }
          className="text-muted-foreground hover:bg-accent hover:text-foreground denso:size-9 rounded-control grid size-11 shrink-0 place-items-center"
          aria-label="Dispensar checklist"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {aberto && (
        <div className="grid gap-x-8 gap-y-4 border-t px-4 py-3 md:grid-cols-2">
          {grupos.map((g) => (
            <div key={g.titulo}>
              <p className="text-muted-foreground mb-1 text-xs font-medium">{g.titulo}</p>
              <ul className="divide-y">
                {g.itens.map((i) => (
                  <li
                    key={i.chave}
                    className="flex items-center gap-3 py-1"
                    data-testid={`item-${i.chave}`}
                    data-feito={i.feito}
                  >
                    {i.feito ? (
                      <Check className="text-sucesso size-4 shrink-0" aria-label="Feito" />
                    ) : (
                      <Circle
                        className="text-muted-foreground size-4 shrink-0"
                        aria-label="Falta"
                      />
                    )}
                    <Link
                      href={i.href}
                      className={cn(
                        'denso:min-h-9 min-h-11 flex-1 content-center text-sm',
                        i.feito ? 'text-muted-foreground' : 'underline-offset-2 hover:underline',
                      )}
                    >
                      {i.titulo}
                    </Link>
                    {i.manual && dono && <BotaoLinkNaBio feito={i.feito} compacto />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
