import {
  BarChart3,
  BellRing,
  CalendarCheck,
  Check,
  ChevronDown,
  FileSignature,
  FileText,
  KanbanSquare,
  Link2,
  Store,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/app/logo';
import { IconeWhatsApp } from '@/components/publico/icone-whatsapp';
import type { Duvida } from '@/domain/marketing';
import { algumPixel } from '@/domain/marketing/pixels';
import { PAGINAS_SEGMENTO } from '@/domain/marketing/segmentos';
import { idsPixels } from '@/server/env';
import { cn } from '@/lib/utils';
import { BOTAO_LANDING_CONTORNO, BotaoTeste } from './ctas';
import { LinkEntrar } from './entrar';
import { CelularDeExemplo, HojeDeExemplo, PainelDeExemplo } from './maquetes';
import { PreferenciasCookies } from './pixels';

/*
 * Landing completa (§95), toda do servidor: cabeçalho fixo, topo, para quem é, a rotina sem e com
 * o Orkestra, demonstração (ilha do cliente em demonstracao.tsx), como funciona, recursos, painel
 * por dentro, preço, dúvidas, chamada final e rodapé. Feita para o celular, sem depoimento e sem
 * número inventado. O produto é o protagonista (§101): maquetes fiéis no topo e no painel, uma foto
 * só (na chamada final) e a mesma tipografia do sistema.
 */

const NAV = [
  ['#como-funciona', 'Como funciona'],
  ['#recursos', 'Recursos'],
  ['#preco', 'Preço'],
  ['#duvidas', 'Dúvidas'],
] as const;

/** Botão limão compacto do cabeçalho: vai ao cadastro e conta como "Testar grátis". */
function TestarGratisCompacto() {
  return (
    <Link
      href="/cadastro"
      data-cta-teste
      className="rounded-control inline-flex min-h-11 items-center bg-[var(--ld-limao)] px-4 text-sm font-semibold text-[#0a0a0a] transition-colors hover:bg-[#cdf57a] focus-visible:ring-[3px] focus-visible:ring-white/70 focus-visible:outline-none md:min-h-9"
      data-testid="cabecalho-testar"
    >
      Testar grátis
    </Link>
  );
}

/** Cabeçalho fixo: logo, seções (no computador), Entrar e Testar grátis. */
export function Cabecalho() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0a0a0a]/90 px-5 backdrop-blur-md md:px-8">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4">
        <Link href="/" aria-label="Orkestra, início" className="inline-flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Seções" className="hidden lg:block">
          <ul className="flex gap-1">
            {NAV.map(([href, rotulo]) => (
              <li key={href}>
                <a
                  href={href}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-white/70 transition-colors hover:text-white"
                >
                  {rotulo}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <LinkEntrar />
          <TestarGratisCompacto />
        </div>
      </div>
    </header>
  );
}

/**
 * 1. Topo: a frase, os dois caminhos e o produto. No computador, o painel do buffet com o celular
 * do cliente por cima; no celular, só o aparelho, com o pedido chegando.
 */
export function Topo({ diasTeste }: { diasTeste: number }) {
  return (
    <section className="relative overflow-hidden" aria-labelledby="titulo-topo">
      <div className="px-5 pt-14 md:px-8 md:pt-24">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <h1 id="titulo-topo" className="ld-titulo text-[clamp(2.75rem,11.5vw,4.75rem)]">
              Seu cliente monta o orçamento sozinho.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/70 md:text-xl">
              No link do seu buffet, com o seu preço. E o pedido chega pronto no seu WhatsApp, com
              data, convidados e valor.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <BotaoTeste>Testar grátis por {diasTeste} dias</BotaoTeste>
              <a
                href="#demonstracao"
                className={BOTAO_LANDING_CONTORNO}
                data-testid="ir-para-demonstracao"
              >
                Montar um orçamento de exemplo
              </a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-white/60">
              {['Sem cartão', 'Implantação assistida grátis', 'Cancele quando quiser'].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-[var(--ld-limao)]" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-14 md:mt-20">
            <PainelDeExemplo className="hidden h-[35rem] rounded-t-xl border-b-0 md:flex" />
            <CelularDeExemplo className="mx-auto shadow-[0_24px_60px_-12px_rgb(0_0_0/0.8)] max-md:mb-14 md:absolute md:right-6 md:bottom-10 lg:-right-4 xl:-right-8" />
          </div>
        </div>
      </div>
      <div className="relative border-t border-white/10 bg-[#0a0a0a] px-5 md:px-8">
        <a
          href="#como-funciona"
          className="mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-4 py-4 text-base font-medium text-white/80 transition-colors hover:text-white"
          data-testid="ver-como-funciona"
        >
          Feche mais eventos, aumente seu faturamento e trabalhe menos
          <ChevronDown className="size-5 shrink-0 text-[var(--ld-limao)]" aria-hidden />
        </a>
      </div>
    </section>
  );
}

/** 2. Para quem é: os tipos de buffet que já nascem com modelo pronto. */
export function ParaQuem() {
  return (
    <section
      className="border-y border-white/10 px-5 py-6 md:px-8"
      aria-labelledby="titulo-para-quem"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h2 id="titulo-para-quem" className="text-base font-medium text-white/60">
          Já vem com modelo pronto para
        </h2>
        <ul className="flex flex-wrap gap-x-6">
          {/* cada tipo leva à página dele (§98): links internos para o Google */}
          {PAGINAS_SEGMENTO.map((s) => (
            <li key={s.chave}>
              <Link
                href={s.caminho}
                className="inline-flex min-h-11 items-center font-medium underline decoration-white/25 underline-offset-[6px] transition-colors hover:decoration-[var(--ld-limao)]"
              >
                {s.rotulo}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const ROTINA = [
  {
    titulo: '"Me passa o valor?"',
    sem: 'O cliente pergunta no WhatsApp, você responde horas depois e ele já fechou com outro buffet.',
    com: 'Ele vê o preço na hora, no seu link, e você recebe o pedido pronto.',
  },
  {
    titulo: 'Caderno, planilha e conversa',
    sem: 'Data anotada em três lugares, pré-reserva esquecida e o risco de vender o mesmo sábado duas vezes.',
    com: 'Uma agenda só, com pré-reserva com prazo e o link que não vende data ocupada.',
  },
  {
    titulo: 'Proposta e contrato na mão',
    sem: 'Orçamento no editor de texto, contrato impresso e parcelas anotadas no caderno.',
    com: 'Proposta com a sua marca, contrato assinado no celular e os pagamentos da festa no lugar.',
  },
];

/** 3. A rotina de hoje e a mesma rotina com o Orkestra, lado a lado. */
export function Rotina() {
  return (
    <section className="px-5 py-20 md:px-8 md:py-32" aria-labelledby="titulo-rotina">
      <div className="mx-auto max-w-6xl">
        <h2 id="titulo-rotina" className="ld-titulo max-w-2xl text-[2.25rem] md:text-[3.5rem]">
          Você conhece essa rotina.
        </h2>
        <div className="mt-10 md:mt-16">
          <div
            className="hidden grid-cols-[1fr_1.2fr_1.2fr] gap-10 pb-4 text-sm font-medium md:grid"
            aria-hidden
          >
            <span />
            <span className="text-white/50">Hoje</span>
            <span className="text-[var(--ld-limao)]">Com o Orkestra</span>
          </div>
          <ul className="divide-y divide-white/10 border-y border-white/10">
            {ROTINA.map(({ titulo, sem, com }) => (
              <li
                key={titulo}
                className="grid gap-4 py-8 md:grid-cols-[1fr_1.2fr_1.2fr] md:gap-10 md:py-10"
              >
                <h3 className="text-xl font-semibold tracking-[-0.015em] text-balance">{titulo}</h3>
                <p className="text-white/60">
                  <span className="mb-1 block text-sm font-medium text-white/50 md:sr-only">
                    Hoje
                  </span>
                  {sem}
                </p>
                <p className="font-medium">
                  <span className="mb-1 block text-sm font-medium text-[var(--ld-limao)] md:sr-only">
                    Com o Orkestra
                  </span>
                  {com}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const PASSOS = [
  {
    titulo: 'Cadastre seus pacotes',
    texto:
      'A conta já nasce com o modelo do seu tipo de buffet. Você troca pelos seus preços, com a nossa ajuda na implantação.',
  },
  {
    titulo: 'Divulgue o seu link',
    texto:
      'Na bio do Instagram, no WhatsApp Business e no QR code da recepção. Os textos já vêm prontos.',
  },
  {
    titulo: 'Receba e feche',
    texto:
      'O pedido chega com data, convidados e valor. Daí em diante: proposta, contrato e pagamentos.',
  },
];

/** 5. Como funciona, em três passos. */
export function ComoFunciona() {
  return (
    <section
      id="como-funciona"
      className="ld-gelo scroll-mt-16 px-5 py-20 md:px-8 md:py-32"
      aria-labelledby="titulo-como-funciona"
    >
      <div className="mx-auto max-w-6xl">
        <h2
          id="titulo-como-funciona"
          className="ld-titulo max-w-2xl text-[2.25rem] md:text-[3.5rem]"
        >
          Do cadastro ao primeiro pedido.
        </h2>
        <ol className="mt-10 grid gap-8 md:mt-16 md:grid-cols-3 md:gap-10">
          {PASSOS.map((p, i) => (
            <li key={p.titulo} className="border-foreground border-t pt-5">
              <span className="text-primary-texto text-base font-semibold tabular-nums">
                {i + 1}
              </span>
              <h3 className="mt-6 text-xl font-semibold tracking-[-0.015em] md:mt-12">
                {p.titulo}
              </h3>
              <p className="text-muted-foreground mt-2">{p.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const RECURSOS = [
  {
    fase: 'Vender',
    itens: [
      {
        icone: Link2,
        titulo: 'Link de orçamento',
        texto:
          'Pacotes, convidados por idade, extras, dia da semana e feriados. O preço sai certo.',
      },
      {
        icone: Store,
        titulo: 'Página do seu buffet',
        texto: 'Fotos, diferenciais, perguntas frequentes e a sua cor, prontas para divulgar.',
      },
      {
        icone: KanbanSquare,
        titulo: 'Leads em funil',
        texto: 'Quem é novo, quem está em conversa, quem esfriou. E tarefas para cada retorno.',
      },
    ],
  },
  {
    fase: 'Fechar',
    itens: [
      {
        icone: FileText,
        titulo: 'Proposta com a sua marca',
        texto: 'Na web e em PDF, com versões. Você vê quando o cliente abre.',
      },
      {
        icone: FileSignature,
        titulo: 'Contrato digital',
        texto: 'Montado a partir da reserva e assinado pelo cliente no celular.',
      },
      {
        icone: BellRing,
        titulo: 'Avisos no celular',
        texto: 'Pedido novo, cliente esquentando e pré-reserva perto de vencer avisam a equipe.',
      },
    ],
  },
  {
    fase: 'Realizar',
    itens: [
      {
        icone: CalendarCheck,
        titulo: 'Agenda sem conflito',
        texto: 'Turnos, espaços, bloqueios e pré-reserva com prazo. O link não vende data ocupada.',
      },
      {
        icone: Wallet,
        titulo: 'Pagamentos da festa',
        texto: 'Plano de parcelas, recebimentos e atrasos de cada festa em um lugar.',
      },
      {
        icone: BarChart3,
        titulo: 'Números do buffet',
        texto: 'De onde vêm os pedidos, por que você perde e quais datas ainda estão livres.',
      },
    ],
  },
];

/** 6. Recursos: o caminho inteiro, do primeiro contato à festa, em três fases. */
export function Recursos() {
  return (
    <section
      id="recursos"
      className="ld-gelo scroll-mt-16 px-5 pb-20 md:px-8 md:pb-32"
      aria-labelledby="titulo-recursos"
    >
      <div className="mx-auto max-w-6xl">
        <h2 id="titulo-recursos" className="ld-titulo max-w-3xl text-[2.25rem] md:text-[3.5rem]">
          Do primeiro contato à festa.
        </h2>
        <div className="mt-10 divide-y border-y md:mt-16">
          {RECURSOS.map(({ fase, itens }) => (
            <div key={fase} className="grid gap-6 py-8 md:py-10 lg:grid-cols-[12rem_1fr] lg:gap-10">
              <h3 className="text-2xl font-semibold tracking-[-0.02em]">{fase}</h3>
              <ul className="grid gap-6 md:grid-cols-3 md:gap-8">
                {itens.map(({ icone: Icone, titulo, texto }) => (
                  <li key={titulo} className="flex gap-3.5 md:flex-col md:gap-4">
                    <Icone className="text-primary-texto mt-0.5 size-5 shrink-0" aria-hidden />
                    <div className="min-w-0">
                      <h4 className="font-semibold">{titulo}</h4>
                      <p className="text-muted-foreground mt-1">{texto}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 7. O painel por dentro (e a entrada na conta de demonstração, quando ligada). */
export function PainelPorDentro({ demoLigada }: { demoLigada: boolean }) {
  return (
    <section className="px-5 py-20 md:px-8 md:py-32" aria-labelledby="titulo-painel">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-5 md:grid-cols-2 md:gap-10">
          <h2 id="titulo-painel" className="ld-titulo text-[2.25rem] md:text-[3.5rem]">
            Seu dia em uma tela.
          </h2>
          <div className="max-w-lg">
            <p className="text-lg text-white/70">
              Cada pedido vira um card no funil. O Orkestra mostra quem precisa de retorno hoje e
              deixa a mensagem pronta para você enviar pelo seu WhatsApp.
            </p>
            {demoLigada && (
              <form action="/demo/entrar" method="post" className="mt-5">
                <button
                  type="submit"
                  className={BOTAO_LANDING_CONTORNO}
                  data-testid="ver-painel-demo"
                >
                  Ver o painel de demonstração
                </button>
              </form>
            )}
          </div>
        </div>
        <div className="mt-10 md:mt-16">
          <HojeDeExemplo />
        </div>
      </div>
    </section>
  );
}

/** 8. Preço: um só, com tudo o que inclui. `preco` já formatado ("R$ 247"). */
export function Preco({
  preco,
  diasTeste,
  itens,
}: {
  preco: string | null;
  diasTeste: number;
  itens: string[];
}) {
  return (
    <section
      id="preco"
      className="ld-gelo scroll-mt-16 px-5 py-20 md:px-8 md:py-32"
      aria-labelledby="titulo-preco"
    >
      <div className="mx-auto max-w-6xl">
        <h2 id="titulo-preco" className="ld-titulo max-w-2xl text-[2.25rem] md:text-[3.5rem]">
          Um preço só, tudo incluso.
        </h2>
        <div className="mt-10 grid overflow-hidden rounded-2xl border bg-white md:mt-16 lg:grid-cols-2">
          <div className="flex flex-col bg-[var(--ld-limao)] p-7 text-[#0a0a0a] md:p-10">
            {preco ? (
              <p className="flex flex-wrap items-baseline gap-x-3" data-testid="preco">
                <span className="ld-titulo text-[4.5rem] tabular-nums md:text-[6rem]">{preco}</span>
                <span className="text-xl font-medium">por mês</span>
              </p>
            ) : (
              <p className="ld-titulo text-5xl md:text-7xl" data-testid="preco-indisponivel">
                Comece grátis
              </p>
            )}
            <ul className="mt-6 space-y-2 font-medium">
              {[
                `${diasTeste} dias grátis, sem cartão`,
                'Implantação assistida grátis',
                'Cancele quando quiser',
              ].map((i) => (
                <li key={i} className="flex items-center gap-2.5">
                  <Check className="size-4 shrink-0" aria-hidden />
                  {i}
                </li>
              ))}
            </ul>
            <Link
              href="/cadastro"
              data-cta-teste
              className="rounded-control mt-10 inline-flex min-h-12 items-center justify-center bg-[#0a0a0a] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#262826] focus-visible:ring-[3px] focus-visible:ring-black/50 focus-visible:outline-none lg:mt-auto"
              data-testid="preco-testar"
            >
              Começar meu teste grátis
            </Link>
          </div>
          <div className="p-7 md:p-10">
            <h3 className="font-semibold">O que está incluso</h3>
            <ul className="mt-3 divide-y" data-testid="preco-inclui">
              {itens.map((i) => (
                <li key={i} className="flex items-start gap-3 py-2.5">
                  <Check className="text-primary-texto mt-1 size-4 shrink-0" aria-hidden />
                  {i}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 9. Dúvidas frequentes (sem JavaScript: details/summary). */
export function Duvidas({ duvidas }: { duvidas: Duvida[] }) {
  return (
    <section
      id="duvidas"
      className="ld-gelo scroll-mt-16 px-5 pb-20 md:px-8 md:pb-32"
      aria-labelledby="titulo-duvidas"
    >
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 id="titulo-duvidas" className="ld-titulo text-[2.25rem] md:text-[3rem]">
            Perguntas de quem está começando.
          </h2>
        </div>
        <ul className="divide-y border-y" data-testid="lista-duvidas">
          {duvidas.map((d) => (
            <li key={d.pergunta}>
              <details className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {d.pergunta}
                  <ChevronDown
                    className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden
                  />
                </summary>
                <p className="text-muted-foreground max-w-2xl pb-6">{d.resposta}</p>
              </details>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** 10. Chamada final: cadastro e, se configurado, o WhatsApp de vendas. */
export function ChamadaFinal({
  diasTeste,
  whatsappVendas,
}: {
  diasTeste: number;
  whatsappVendas: string | null;
}) {
  return (
    <section className="px-5 py-20 md:px-8 md:py-32" aria-labelledby="titulo-final">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-16">
        <div className="flex flex-col items-start">
          <h2 id="titulo-final" className="ld-titulo text-[2.5rem] md:text-[4rem]">
            Agora com a sua marca.
          </h2>
          <p className="mt-5 max-w-md text-lg text-white/70">
            Coloque o link do seu buffet no ar e receba o primeiro pedido organizado.
          </p>
          <BotaoTeste className="mt-8 w-full sm:w-auto">
            Quero isso com o nome do meu buffet
          </BotaoTeste>
          <p className="mt-3 text-sm text-white/60">{diasTeste} dias grátis, sem cartão.</p>
          {whatsappVendas && (
            <a
              href={`https://wa.me/${whatsappVendas}`}
              className="mt-6 inline-flex min-h-11 items-center gap-2 font-medium text-white/80 underline-offset-4 hover:text-white hover:underline"
              data-testid="whatsapp-vendas"
            >
              <IconeWhatsApp className="size-5 text-[var(--ld-verde)]" />
              Prefere conversar? Fale com a gente no WhatsApp
            </a>
          )}
        </div>
        {/* gerada em 640, 1024 e 1672 px (sem otimizador); fica no fim da página: baixa prioridade */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/landing/topo-1024.webp"
          srcSet="/landing/topo-640.webp 640w, /landing/topo-1024.webp 1024w, /landing/topo-1672.webp 1672w"
          sizes="(max-width: 1023px) 180vw, 60rem"
          width={1672}
          height={941}
          alt="Mulher de avental do Orkestra sorrindo enquanto confere um pedido no celular, no salão de um buffet"
          fetchPriority="low"
          decoding="async"
          className="aspect-[4/3] w-full rounded-2xl object-cover object-[78%_center]"
          data-testid="foto-buffet"
        />
      </div>
    </section>
  );
}

export function Rodape({ whatsappVendas }: { whatsappVendas: string | null }) {
  const email = process.env.NEXT_PUBLIC_EMAIL_CONTATO || null;
  const razao = process.env.NEXT_PUBLIC_RAZAO_SOCIAL || null;
  const link =
    'inline-flex min-h-11 items-center rounded-sm text-white/60 transition-colors hover:text-white';
  const colunas: {
    titulo: string;
    links: { href: string; rotulo: string; externo?: boolean }[];
  }[] = [
    {
      titulo: 'Produto',
      links: NAV.map(([href, rotulo]) => ({ href, rotulo })),
    },
    {
      titulo: 'Para o seu buffet',
      links: PAGINAS_SEGMENTO.map((s) => ({ href: s.caminho, rotulo: s.rotulo })),
    },
    {
      titulo: 'Conta',
      links: [
        { href: '/cadastro', rotulo: 'Testar grátis' },
        { href: '/login', rotulo: 'Entrar' },
      ],
    },
    {
      titulo: 'Legal',
      links: [
        { href: '/termos', rotulo: 'Termos de uso' },
        { href: '/privacidade', rotulo: 'Privacidade' },
        { href: '/subprocessadores', rotulo: 'Subprocessadores' },
      ],
    },
  ];
  const contato = [
    email && { href: `mailto:${email}`, rotulo: email, externo: true },
    whatsappVendas && {
      href: `https://wa.me/${whatsappVendas}`,
      rotulo: 'WhatsApp',
      externo: true,
    },
  ].filter((x): x is { href: string; rotulo: string; externo: boolean } => Boolean(x));
  if (contato.length) colunas.push({ titulo: 'Contato', links: contato });

  return (
    <footer className="border-t border-white/10 px-5 pt-14 pb-8 text-sm md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 md:grid-cols-3 lg:grid-cols-[1.4fr_repeat(5,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-white/60">
              O sistema de vendas do buffet: link de orçamento, agenda, proposta, contrato e
              pagamentos.
            </p>
          </div>
          {colunas.map((c) => (
            <nav key={c.titulo} aria-label={c.titulo}>
              <p className="font-semibold">{c.titulo}</p>
              <ul className="mt-2">
                {c.links.map((l) => (
                  <li key={l.href}>
                    {l.href.startsWith('/') ? (
                      <Link
                        href={l.href}
                        className={link}
                        data-cta-teste={l.href === '/cadastro' ? '' : undefined}
                      >
                        {l.rotulo}
                      </Link>
                    ) : (
                      <a href={l.href} className={cn(link, 'break-all')}>
                        {l.rotulo}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/50">
          <p>
            © {new Date().getFullYear()} Orkestra{razao ? ` · ${razao}` : ''}
          </p>
          {/* com os pixels ligados, o visitante muda a escolha dos cookies quando quiser (§98) */}
          {algumPixel(idsPixels()) && (
            <PreferenciasCookies className="min-h-11 underline-offset-4 hover:text-white hover:underline" />
          )}
        </div>
      </div>
    </footer>
  );
}
