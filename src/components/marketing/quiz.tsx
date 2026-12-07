'use client';

import { ArrowDown, ArrowLeft, ArrowRight, Check, LoaderCircle, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { mascaraTelefoneBR, pareceCelularBR } from '@/domain/mascara';
import {
  avaliarQuiz,
  PERGUNTAS_QUIZ,
  quizCompleto,
  type AvaliacaoQuiz,
  type NivelEncaixe,
  type RespostasQuiz,
} from '@/domain/marketing/quiz';
import { cn } from '@/lib/utils';
import { BOTAO_LANDING, BotaoTeste } from './ctas';
import { lerR } from './prospeccao';

const TOTAL = PERGUNTAS_QUIZ.length;
const BARRAS: Record<NivelEncaixe, number> = { parcial: 1, bom: 2, alto: 3 };
const ROTA = '/api/landing/diagnostico';

/** pendente: falta o contato; enviado: chegou; liberado: falhou do nosso lado e abrimos assim mesmo */
type Situacao = 'pendente' | 'enviado' | 'liberado';
type Contato = { nome: string; whatsapp: string };
type ErrosContato = Partial<Record<keyof Contato | 'geral', string>>;

function enviarDiagnostico(contato: Contato, respostas: RespostasQuiz, keepalive = false) {
  return fetch(ROTA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...contato, respostas, r: lerR() }),
    keepalive,
  });
}

/**
 * Quiz da landing, logo abaixo do topo (§100): cinco perguntas, uma por vez, e o diagnóstico no
 * fim (estado do atendimento, encaixe com o Orkestra e por quê). A regra é `avaliarQuiz` do
 * domínio. O diagnóstico abre depois do nome e do WhatsApp (isca, §101), que vão ao servidor com
 * as respostas; se o envio falhar do nosso lado, o resultado abre mesmo assim.
 */
export function Quiz({ diasTeste }: { diasTeste: number }) {
  const id = useId();
  const [respostas, setRespostas] = useState<RespostasQuiz>({});
  const [passo, setPasso] = useState(0);
  const [contato, setContato] = useState<Contato>({ nome: '', whatsapp: '' });
  const [situacao, setSituacao] = useState<Situacao>('pendente');
  const [enviando, setEnviando] = useState(false);
  const [erros, setErros] = useState<ErrosContato>({});
  const cartao = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const mexeu = useRef(false);

  const completo = passo >= TOTAL && quizCompleto(respostas);
  const pronto = completo && situacao !== 'pendente';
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
    const novas = { ...respostas, [pergunta.id]: opcao };
    setRespostas(novas);
    setPasso((p) => p + 1);
    // refez o quiz depois de já ter deixado o contato: manda as respostas novas sem perguntar de novo
    if (situacao === 'enviado' && passo + 1 >= TOTAL && quizCompleto(novas)) {
      void enviarDiagnostico(contato, novas, true).catch(() => undefined);
    }
  }

  function voltar() {
    mexeu.current = true;
    setErros({});
    setPasso((p) => Math.max(0, p - 1));
  }

  function refazer() {
    mexeu.current = true;
    setRespostas({});
    setPasso(0);
    // quem não conseguiu enviar tenta de novo no fim; quem enviou não precisa
    if (situacao === 'liberado') setSituacao('pendente');
  }

  async function enviarContato(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const nome = contato.nome.trim();
    const novos: ErrosContato = {};
    if (nome.length < 2) novos.nome = 'Informe seu nome.';
    if (!pareceCelularBR(contato.whatsapp)) novos.whatsapp = 'Informe um celular com DDD.';
    setErros(novos);
    if (novos.nome || novos.whatsapp) {
      document.getElementById(`${id}-${novos.nome ? 'nome' : 'whatsapp'}`)?.focus();
      return;
    }
    setEnviando(true);
    const resposta = await enviarDiagnostico({ ...contato, nome }, respostas).catch(() => null);
    setEnviando(false);
    mexeu.current = true;
    if (resposta?.ok) {
      setSituacao('enviado');
    } else if (resposta?.status === 400) {
      setErros({ whatsapp: 'Confira o WhatsApp: precisa ser um celular com DDD.' });
      document.getElementById(`${id}-whatsapp`)?.focus();
    } else {
      // falha nossa (fora do ar, limite): não segura o diagnóstico de quem respondeu tudo
      setSituacao('liberado');
    }
  }

  return (
    <section
      id="diagnostico"
      aria-labelledby={`${id}-titulo`}
      className="scroll-mt-16 px-5 py-16 md:py-24"
      data-testid="quiz"
    >
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-16">
        <div className="lg:sticky lg:top-28">
          <p className="text-sm font-bold tracking-[0.14em] text-[var(--ld-limao)] uppercase">
            Diagnóstico em 1 minuto
          </p>
          <h2 id={`${id}-titulo`} className="ld-titulo mt-3 text-[2.4rem] md:text-6xl">
            Onde o seu buffet está perdendo{' '}
            <span className="ld-serif text-[1.1em] text-[var(--ld-limao)]">festas</span>?
          </h2>
          <p className="mt-5 max-w-md text-lg text-white/70">
            Responda {TOTAL} perguntas sobre a sua rotina e veja como está o seu atendimento, o
            quanto o Orkestra combina com você e por quê.
          </p>
          <p className="mt-3 max-w-md text-sm text-white/50">
            No fim, deixe seu nome e WhatsApp para ver o resultado.
          </p>
        </div>

        <div
          ref={cartao}
          className="scroll-mt-20 rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-5 sm:p-7"
        >
          {avaliacao ? (
            <Resultado
              key="resultado"
              avaliacao={avaliacao}
              diasTeste={diasTeste}
              recebido={situacao === 'enviado'}
              refazer={refazer}
              titulo={titulo}
            />
          ) : completo ? (
            <FormularioContato
              key="contato"
              id={id}
              contato={contato}
              setContato={setContato}
              erros={erros}
              enviando={enviando}
              enviar={enviarContato}
              voltar={voltar}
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
                    className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
                    data-testid="quiz-voltar"
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                    Voltar
                  </button>
                )}
              </div>
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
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
                className="mt-6 text-2xl leading-tight font-bold text-balance focus:outline-none md:text-[1.75rem]"
              >
                {pergunta.titulo}
              </h3>
              <div
                role="radiogroup"
                aria-labelledby={`${id}-pergunta`}
                className="mt-5 flex flex-col gap-2.5"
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
                        'group flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-base font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ld-limao)] focus-visible:outline-none',
                        marcada
                          ? 'border-[var(--ld-limao)] bg-[var(--ld-limao)]/10'
                          : 'border-white/15 hover:border-[var(--ld-limao)]/60 hover:bg-white/[0.04]',
                      )}
                      data-testid="quiz-opcao"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'grid size-6 shrink-0 place-items-center rounded-full border',
                          marcada
                            ? 'border-[var(--ld-limao)] bg-[var(--ld-limao)] text-[#0a0a0a]'
                            : 'border-white/30 group-hover:border-[var(--ld-limao)]/70',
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

function FormularioContato({
  id,
  contato,
  setContato,
  erros,
  enviando,
  enviar,
  voltar,
  titulo,
}: {
  id: string;
  contato: Contato;
  setContato: React.Dispatch<React.SetStateAction<Contato>>;
  erros: ErrosContato;
  enviando: boolean;
  enviar: (e: React.FormEvent<HTMLFormElement>) => void;
  voltar: () => void;
  titulo: React.RefObject<HTMLHeadingElement | null>;
}) {
  const campo =
    'mt-2 block min-h-14 w-full rounded-2xl border bg-white/[0.04] px-4 text-base text-white placeholder:text-white/35 focus-visible:ring-2 focus-visible:ring-[var(--ld-limao)] focus-visible:outline-none';
  return (
    <form className="ld-chegar" onSubmit={enviar} noValidate data-testid="quiz-contato">
      <div className="flex items-center justify-between gap-3 text-sm font-semibold text-white/60">
        <span aria-live="polite">Último passo</span>
        <button
          type="button"
          onClick={voltar}
          className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
          data-testid="quiz-voltar"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Voltar
        </button>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--ld-limao)]" aria-hidden />
      <h3
        ref={titulo}
        tabIndex={-1}
        className="mt-6 text-2xl leading-tight font-bold text-balance focus:outline-none md:text-[1.75rem]"
      >
        Seu diagnóstico está pronto
      </h3>
      <p className="mt-2 text-white/70">
        Deixe seu nome e WhatsApp para ver o resultado. A equipe do Orkestra pode te chamar para
        mostrar como resolver o que aparecer.
      </p>

      <div className="mt-6 flex flex-col gap-4">
        <div>
          <label htmlFor={`${id}-nome`} className="text-sm font-semibold text-white/80">
            Seu nome
          </label>
          <input
            id={`${id}-nome`}
            name="nome"
            type="text"
            autoComplete="name"
            maxLength={80}
            value={contato.nome}
            onChange={(e) => setContato((c) => ({ ...c, nome: e.target.value }))}
            aria-invalid={erros.nome ? true : undefined}
            aria-describedby={erros.nome ? `${id}-nome-erro` : undefined}
            className={cn(campo, erros.nome ? 'border-[var(--ld-erro)]' : 'border-white/15')}
            data-testid="quiz-nome"
          />
          {erros.nome && (
            <p id={`${id}-nome-erro`} className="mt-1.5 text-sm text-[var(--ld-erro)]">
              {erros.nome}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-whatsapp`} className="text-sm font-semibold text-white/80">
            WhatsApp (com DDD)
          </label>
          <input
            id={`${id}-whatsapp`}
            name="whatsapp"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(34) 99135-5450"
            value={contato.whatsapp}
            onChange={(e) =>
              setContato((c) => ({ ...c, whatsapp: mascaraTelefoneBR(e.target.value) }))
            }
            aria-invalid={erros.whatsapp ? true : undefined}
            aria-describedby={erros.whatsapp ? `${id}-whatsapp-erro` : undefined}
            className={cn(campo, erros.whatsapp ? 'border-[var(--ld-erro)]' : 'border-white/15')}
            data-testid="quiz-whatsapp"
          />
          {erros.whatsapp && (
            <p id={`${id}-whatsapp-erro`} className="mt-1.5 text-sm text-[var(--ld-erro)]">
              {erros.whatsapp}
            </p>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={enviando}
        className={cn(BOTAO_LANDING, 'mt-6 w-full disabled:opacity-70')}
        data-testid="quiz-ver-diagnostico"
      >
        <span>{enviando ? 'Enviando' : 'Ver meu diagnóstico'}</span>
        {enviando ? (
          <LoaderCircle className="size-5 shrink-0 animate-spin" aria-hidden />
        ) : (
          <ArrowRight className="size-5 shrink-0" aria-hidden />
        )}
      </button>
      <p className="mt-3 text-xs text-white/50">
        Ao enviar, você aceita que a equipe do Orkestra te chame no WhatsApp para falar do seu
        diagnóstico. Veja a{' '}
        <Link href="/privacidade" className="underline underline-offset-2 hover:text-white">
          Privacidade
        </Link>
        .
      </p>
    </form>
  );
}

function Resultado({
  avaliacao,
  diasTeste,
  recebido,
  refazer,
  titulo,
}: {
  avaliacao: AvaliacaoQuiz;
  diasTeste: number;
  recebido: boolean;
  refazer: () => void;
  titulo: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { estado, encaixe, motivos } = avaliacao;
  const barras = BARRAS[encaixe.nivel];
  return (
    <div className="ld-chegar" data-testid="quiz-resultado" data-estado={estado.nivel}>
      <p className="text-sm font-bold tracking-[0.14em] text-[var(--ld-limao)] uppercase">
        Seu diagnóstico
      </p>
      <h3
        ref={titulo}
        tabIndex={-1}
        className="ld-titulo mt-3 text-[2.2rem] focus:outline-none md:text-5xl"
      >
        {estado.titulo}
      </h3>
      <p className="mt-4 text-white/80">{estado.texto}</p>
      <p className="mt-3 text-sm text-white/60">{estado.volume}</p>
      {recebido && (
        <p
          className="mt-4 flex gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm text-white/80"
          data-testid="quiz-recebido"
        >
          <Check className="mt-0.5 size-4 shrink-0 text-[var(--ld-limao)]" aria-hidden />
          <span>Recebemos seu contato. A equipe do Orkestra vai te chamar no WhatsApp.</span>
        </p>
      )}

      <div
        className="mt-6 flex items-start gap-4 rounded-2xl border border-[var(--ld-limao)]/30 bg-[var(--ld-limao)]/[0.07] p-4"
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
          <p className="font-bold">{encaixe.titulo} com o Orkestra</p>
          <p className="mt-1 text-sm text-white/70">{encaixe.texto}</p>
        </div>
      </div>

      <h4 className="mt-8 text-lg font-bold">Por que o Orkestra faz sentido para você</h4>
      <ol className="mt-4 flex flex-col gap-3" data-testid="quiz-motivos">
        {motivos.map((m) => (
          <li key={m.area} className="rounded-2xl border border-white/10 bg-[#0a0a0a]/40 p-4">
            <p className="font-bold">{m.titulo}</p>
            <p className="mt-1.5 text-sm text-white/60">{m.sinal}</p>
            <p className="mt-3 flex gap-2 border-t border-white/10 pt-3 text-sm text-white/85">
              <Check className="mt-0.5 size-4 shrink-0 text-[var(--ld-limao)]" aria-hidden />
              <span>{m.solucao}</span>
            </p>
          </li>
        ))}
      </ol>

      <div className="mt-8 flex flex-col gap-3">
        <BotaoTeste className="w-full">Testar grátis por {diasTeste} dias</BotaoTeste>
        <a
          href="#demonstracao"
          className="inline-flex min-h-14 items-center justify-between gap-4 rounded-[1.75rem] border border-white/25 px-6 py-4 text-base font-bold transition-colors hover:bg-white/5"
        >
          <span>Ver o link de orçamento funcionando</span>
          <ArrowDown className="size-5 shrink-0" aria-hidden />
        </a>
        <button
          type="button"
          onClick={refazer}
          className="inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-full px-4 text-sm font-semibold text-white/60 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
          data-testid="quiz-refazer"
        >
          <RotateCcw className="size-4" aria-hidden />
          Refazer o diagnóstico
        </button>
      </div>
    </div>
  );
}
