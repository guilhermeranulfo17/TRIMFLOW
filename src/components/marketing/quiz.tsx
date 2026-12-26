'use client';

import { ArrowLeft, Check, RotateCcw } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  avaliarQuiz,
  PERGUNTAS_QUIZ,
  quizCompleto,
  type AvaliacaoQuiz,
  type NivelEncaixe,
  type RespostasQuiz,
} from '@/domain/marketing/quiz';
import { cn } from '@/lib/utils';
import { BOTAO_LANDING_CONTORNO, BotaoTeste } from './ctas';

const TOTAL = PERGUNTAS_QUIZ.length;
const BARRAS: Record<NivelEncaixe, number> = { parcial: 1, bom: 2, alto: 3 };

/**
 * Quiz da landing, logo abaixo do topo (§100): cinco perguntas, uma por vez, e o diagnóstico no
 * fim (estado do atendimento, encaixe com o Orkestra e por quê). A regra é `avaliarQuiz` do
 * domínio; tudo fica no navegador, nenhuma resposta é enviada.
 */
export function Quiz({ diasTeste }: { diasTeste: number }) {
  const id = useId();
  const [respostas, setRespostas] = useState<RespostasQuiz>({});
  const [passo, setPasso] = useState(0);
  const cartao = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const mexeu = useRef(false);

  const pronto = passo >= TOTAL && quizCompleto(respostas);
  const avaliacao = useMemo(() => (pronto ? avaliarQuiz(respostas) : null), [pronto, respostas]);
  const pergunta = PERGUNTAS_QUIZ[Math.min(passo, TOTAL - 1)]!;

  // a cada passo, o foco vai para o título novo e o cartão volta para a tela (não na 1ª pintura)
  useEffect(() => {
    if (!mexeu.current) return;
    titulo.current?.focus({ preventScroll: true });
    const topo = cartao.current?.getBoundingClientRect().top ?? 0;
    if (topo < 64 || pronto) cartao.current?.scrollIntoView({ block: 'start' });
  }, [passo, pronto]);

  function escolher(opcao: string) {
    mexeu.current = true;
    setRespostas((r) => ({ ...r, [pergunta.id]: opcao }));
    setPasso((p) => p + 1);
  }

  function voltar() {
    mexeu.current = true;
    setPasso((p) => Math.max(0, p - 1));
  }

  function refazer() {
    mexeu.current = true;
    setRespostas({});
    setPasso(0);
  }

  return (
    <section
      id="diagnostico"
      aria-labelledby={`${id}-titulo`}
      className="scroll-mt-16 px-5 py-20 md:px-8 md:py-32"
      data-testid="quiz"
    >
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-16">
        <div className="lg:sticky lg:top-28">
          <h2 id={`${id}-titulo`} className="ld-titulo text-[2.25rem] md:text-[3.5rem]">
            Onde o seu buffet está perdendo festas?
          </h2>
          <p className="mt-5 max-w-md text-lg text-white/70">
            Responda {TOTAL} perguntas sobre a sua rotina e veja como está o seu atendimento, o
            quanto o Orkestra combina com você e por quê.
          </p>
          <p className="mt-3 max-w-md text-sm text-white/60">
            Suas respostas não saem desta página.
          </p>
        </div>

        <div ref={cartao} className="bg-card scroll-mt-20 rounded-2xl border p-5 sm:p-8">
          {avaliacao ? (
            <Resultado
              key="resultado"
              avaliacao={avaliacao}
              diasTeste={diasTeste}
              refazer={refazer}
              titulo={titulo}
            />
          ) : (
            <div key={pergunta.id} className="ld-chegar" data-testid="quiz-pergunta">
              <div className="flex items-center justify-between gap-3 text-sm font-semibold text-white/60">
                <span aria-live="polite">
                  Pergunta {passo + 1} de {TOTAL}
                </span>
                {passo > 0 && (
                  <button
                    type="button"
                    onClick={voltar}
                    className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
                    data-testid="quiz-voltar"
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                    Voltar
                  </button>
                )}
              </div>
              <div
                className="mt-3 h-1 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-label="Progresso do diagnóstico"
                aria-valuemin={0}
                aria-valuemax={TOTAL}
                aria-valuenow={passo}
              >
                <div
                  className="h-full rounded-full bg-[var(--ld-limao)] transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${(passo / TOTAL) * 100}%` }}
                />
              </div>
              <h3
                ref={titulo}
                id={`${id}-pergunta`}
                tabIndex={-1}
                className="mt-6 text-2xl leading-tight font-semibold tracking-[-0.02em] text-balance focus:outline-none md:text-[1.75rem]"
              >
                {pergunta.titulo}
              </h3>
              <div
                role="radiogroup"
                aria-labelledby={`${id}-pergunta`}
                className="mt-5 flex flex-col gap-2"
              >
                {pergunta.opcoes.map((o) => {
                  const marcada = respostas[pergunta.id] === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={marcada}
                      onClick={() => escolher(o.id)}
                      className={cn(
                        'group rounded-control flex min-h-14 w-full items-center gap-3 border px-4 py-3 text-left text-base font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ld-limao)] focus-visible:outline-none',
                        marcada
                          ? 'border-[var(--ld-limao)] bg-[var(--ld-limao)]/10'
                          : 'border-white/15 hover:border-white/40 hover:bg-white/[0.04]',
                      )}
                      data-testid="quiz-opcao"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'grid size-6 shrink-0 place-items-center rounded-full border',
                          marcada
                            ? 'border-[var(--ld-limao)] bg-[var(--ld-limao)] text-[#0a0a0a]'
                            : 'border-white/30 group-hover:border-white/60',
                        )}
                      >
                        {marcada && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      {o.texto}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Resultado({
  avaliacao,
  diasTeste,
  refazer,
  titulo,
}: {
  avaliacao: AvaliacaoQuiz;
  diasTeste: number;
  refazer: () => void;
  titulo: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { estado, encaixe, motivos } = avaliacao;
  const barras = BARRAS[encaixe.nivel];
  return (
    <div className="ld-chegar" data-testid="quiz-resultado" data-estado={estado.nivel}>
      <p className="font-medium text-white/60">Seu diagnóstico</p>
      <h3
        ref={titulo}
        tabIndex={-1}
        className="ld-titulo mt-2 text-[2.2rem] focus:outline-none md:text-5xl"
      >
        {estado.titulo}
      </h3>
      <p className="mt-4 text-white/80">{estado.texto}</p>
      <p className="mt-3 text-sm text-white/60">{estado.volume}</p>

      <div
        className="mt-6 flex items-start gap-4 rounded-xl border border-[var(--ld-limao)]/30 bg-[var(--ld-limao)]/[0.07] p-4"
        data-testid="quiz-encaixe"
        data-encaixe={encaixe.nivel}
      >
        <div className="flex shrink-0 items-end gap-1 pt-1" aria-hidden>
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={cn(
                'w-2 rounded-full',
                n === 1 ? 'h-3' : n === 2 ? 'h-5' : 'h-7',
                n <= barras ? 'bg-[var(--ld-limao)]' : 'bg-white/15',
              )}
            />
          ))}
        </div>
        <div>
          <p className="font-semibold">{encaixe.titulo} com o Orkestra</p>
          <p className="mt-1 text-sm text-white/70">{encaixe.texto}</p>
        </div>
      </div>

      <h4 className="mt-8 text-lg font-semibold">Por que o Orkestra faz sentido para você</h4>
      <ol className="mt-3 divide-y border-y" data-testid="quiz-motivos">
        {motivos.map((m) => (
          <li key={m.area} className="py-5">
            <p className="font-semibold">{m.titulo}</p>
            <p className="mt-1.5 text-sm text-white/60">{m.sinal}</p>
            <p className="mt-2.5 flex gap-2 text-sm text-white/85">
              <Check className="mt-0.5 size-4 shrink-0 text-[var(--ld-limao)]" aria-hidden />
              <span>{m.solucao}</span>
            </p>
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-col gap-3">
        <BotaoTeste className="w-full">Testar grátis por {diasTeste} dias</BotaoTeste>
        <a href="#demonstracao" className={BOTAO_LANDING_CONTORNO}>
          Ver o link de orçamento funcionando
        </a>
        <button
          type="button"
          onClick={refazer}
          className="inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-md px-4 text-sm font-semibold text-white/60 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
          data-testid="quiz-refazer"
        >
          <RotateCcw className="size-4" aria-hidden />
          Refazer o diagnóstico
        </button>
      </div>
    </div>
  );
}
