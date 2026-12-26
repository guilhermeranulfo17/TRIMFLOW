import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { classeCampo } from '@/components/app/form/estilos';
import { AbasUrl } from '@/components/app/abas-url';
import { PERIODOS, type Periodo } from '@/domain/numeros';

/** Seletor de período (na URL): atalhos e de/até. Funciona sem JavaScript. */
export function SeletorPeriodo({ periodo }: { periodo: Periodo }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <AbasUrl
        rotulo="Período"
        abas={PERIODOS.map((p) => ({
          chave: p.chave,
          href: `/app/numeros?periodo=${p.chave}`,
          rotulo: p.rotulo,
          ativo: periodo.chave === p.chave,
          testid: `periodo-${p.chave}`,
        }))}
      />
      <form action="/app/numeros" className="flex flex-wrap items-center gap-2 text-sm">
        <label className="text-muted-foreground flex items-center gap-2 max-sm:flex-1">
          De
          <input
            type="date"
            name="de"
            defaultValue={periodo.de}
            className={cn(classeCampo, 'text-foreground w-auto min-w-0 px-2 max-sm:flex-1')}
          />
        </label>
        <label className="text-muted-foreground flex items-center gap-2 max-sm:flex-1">
          Até
          <input
            type="date"
            name="ate"
            defaultValue={periodo.ate}
            className={cn(classeCampo, 'text-foreground w-auto min-w-0 px-2 max-sm:flex-1')}
          />
        </label>
        <Button type="submit" variant="outline">
          Ver
        </Button>
      </form>
    </div>
  );
}
