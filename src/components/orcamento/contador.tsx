'use client';

import { Minus, Plus } from 'lucide-react';

/** Campo numérico com botões grandes de − e + (toque ≥ 48 px). `passo`: quanto cada toque soma. */
export function Contador({
  id,
  rotulo,
  dica,
  valor,
  min = 0,
  max = 10_000,
  passo = 1,
  aoMudar,
}: {
  id: string;
  rotulo: string;
  dica?: string;
  valor: number;
  min?: number;
  max?: number;
  passo?: number;
  aoMudar: (v: number) => void;
}) {
  const ajustar = (v: number) =>
    aoMudar(Math.min(max, Math.max(min, Number.isFinite(v) ? v : min)));
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <label htmlFor={id} className="min-w-0">
        <span className="denso:text-sm block text-[0.9375rem] font-medium">{rotulo}</span>
        {dica && <span className="text-muted-foreground block text-sm">{dica}</span>}
      </label>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => ajustar(valor - passo)}
          disabled={valor <= min}
          className="hover:bg-accent denso:size-9 rounded-control focus-visible:ring-ring/50 grid size-12 place-items-center border transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-40"
          aria-label={`Diminuir ${rotulo.toLowerCase()}`}
        >
          <Minus className="size-4" aria-hidden />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={valor}
          onChange={(e) => ajustar(parseInt(e.target.value || '0', 10))}
          className="focus-visible:ring-ring/50 rounded-control denso:h-9 denso:w-14 denso:text-sm h-12 w-16 [appearance:textfield] border text-center text-base font-semibold tabular-nums focus-visible:ring-[3px] focus-visible:outline-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={() => ajustar(valor + passo)}
          disabled={valor >= max}
          className="hover:bg-accent denso:size-9 rounded-control focus-visible:ring-ring/50 grid size-12 place-items-center border transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-40"
          aria-label={`Aumentar ${rotulo.toLowerCase()}`}
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** Classes de um cartão de opção (radio/checkbox grande). */
export function classeOpcao(selecionado: boolean, desabilitado = false): string {
  return [
    'flex w-full min-h-14 items-center gap-3 rounded-card border p-4 text-left transition-[color,background-color,border-color,box-shadow] denso:min-h-12 denso:py-3',
    'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
    selecionado
      ? 'border-primary-texto bg-accent/60 ring-1 ring-primary-texto'
      : 'border-border bg-card hover:border-foreground/30',
    desabilitado ? 'cursor-not-allowed opacity-60 hover:border-border' : '',
  ].join(' ');
}
