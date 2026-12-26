import { ChevronRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { codigoPlanoVigente } from '@/domain/cobranca/limites';
import { DIAS_TESTE_GRATIS } from '@/domain/cobranca/precos';
import {
  duvidasDaLanding,
  itensDoPlanoNaLanding,
  jsonLdDuvidas,
  jsonLdSoftware,
  jsonLdTrilha,
  paginaDoSegmento,
  planoDaLanding,
  precoCurto,
  serializarJsonLdLanding,
  type ChaveSegmento,
  type PaginaSegmento,
} from '@/domain/marketing';
import { siteUrl } from '@/server/env';
import { carregarPrecosVitrine } from '@/server/marketing/carregar';
import { BOTAO_LANDING_CONTORNO, BotaoTeste } from './ctas';
import { PainelDeExemplo } from './maquetes';
import { RastreioLanding } from './rastreio';
import {
  Cabecalho,
  ChamadaFinal,
  ComoFunciona,
  Duvidas,
  Preco,
  Recursos,
  Rodape,
  Rotina,
} from './secoes';

/*
 * Página por tipo de buffet (§98, SEO): topo e recursos próprios do segmento e, depois, as mesmas
 * seções da landing (rotina, como funciona, recursos, preço, dúvidas e chamada final). Estática
 * como a landing (ISR), sem foto nova e sem número inventado.
 */

export function metadataDoSegmento(chave: ChaveSegmento): Metadata {
  const p = paginaDoSegmento(chave);
  return {
    title: { absolute: p.titulo },
    description: p.descricao,
    metadataBase: new URL(siteUrl()),
    alternates: { canonical: p.caminho },
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: 'Orkestra',
      title: p.h1,
      description: p.descricao,
      url: p.caminho,
      // a imagem de compartilhamento vem do opengraph-image da landing (herdada pelo segmento)
    },
    twitter: { card: 'summary_large_image' },
    robots: { index: true, follow: true },
  };
}

function whatsappVendas(): string | null {
  const n = process.env.NEXT_PUBLIC_WHATSAPP_VENDAS?.replace(/\D/g, '');
  return n && n.length >= 12 ? n : null;
}

function TopoSegmento({ p }: { p: PaginaSegmento }) {
  return (
    <section className="overflow-hidden px-5 pt-8 md:px-8 md:pt-12" aria-labelledby="titulo-topo">
      <div className="mx-auto max-w-6xl">
        <nav aria-label="Você está em" className="text-sm text-white/60">
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link href="/" className="hover:text-white">
                Início
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRight className="size-4" />
            </li>
            <li aria-current="page" className="text-white/80">
              {p.rotulo}
            </li>
          </ol>
        </nav>
        <h1
          id="titulo-topo"
          className="ld-titulo mt-10 max-w-4xl text-[clamp(2.5rem,9vw,4.5rem)] md:mt-16"
          data-testid="titulo-segmento"
        >
          {p.h1}
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-white/70 md:text-xl">{p.abertura}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <BotaoTeste>Testar grátis por {DIAS_TESTE_GRATIS} dias</BotaoTeste>
          <Link href="/#demonstracao" className={BOTAO_LANDING_CONTORNO}>
            Montar um orçamento de exemplo
          </Link>
        </div>
        <div className="mt-8 pb-14 md:pb-16">
          <p className="text-white/60">Já vem com modelo pronto para</p>
          <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
            {p.festas.map((f) => (
              <li key={f} className="font-medium">
                {f}
              </li>
            ))}
          </ul>
        </div>
        <PainelDeExemplo className="hidden h-96 rounded-t-xl border-b-0 md:flex" />
      </div>
    </section>
  );
}

function FeitoParaSegmento({ p }: { p: PaginaSegmento }) {
  return (
    <section
      className="border-y border-white/10 px-5 py-20 md:px-8 md:py-32"
      aria-labelledby="titulo-feito-para"
      data-testid="recursos-segmento"
    >
      <div className="mx-auto max-w-6xl">
        <h2 id="titulo-feito-para" className="ld-titulo max-w-3xl text-[2.25rem] md:text-[3.5rem]">
          Feito para quem trabalha com {p.rotulo.toLowerCase()}
        </h2>
        <ul className="mt-10 grid gap-x-10 md:mt-16 md:grid-cols-2">
          {p.recursos.map((r) => (
            <li key={r.titulo} className="border-t border-white/10 py-7">
              <h3 className="text-xl font-semibold tracking-[-0.015em]">{r.titulo}</h3>
              <p className="mt-2 text-white/70">{r.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** A página inteira de um tipo de buffet. */
export async function PaginaDeSegmento({ chave }: { chave: ChaveSegmento }) {
  const p = paginaDoSegmento(chave);
  const precos = await carregarPrecosVitrine();
  const codigo = codigoPlanoVigente({ situacao: 'trial', isenta: false, planoAssinatura: null });
  const plano = planoDaLanding(precos?.planos ?? [], codigo);
  const duvidas = [...p.duvidas, ...duvidasDaLanding(plano, DIAS_TESTE_GRATIS)];
  const whatsapp = whatsappVendas();
  const url = siteUrl();
  const jsonLd = [
    jsonLdSoftware({ url: `${url}${p.caminho}`, descricao: p.descricao, plano }),
    jsonLdDuvidas(duvidas),
    jsonLdTrilha(url, [
      { nome: 'Início', caminho: '/' },
      { nome: p.rotulo, caminho: p.caminho },
    ]),
  ];

  return (
    <>
      <Cabecalho />
      <main>
        <TopoSegmento p={p} />
        <FeitoParaSegmento p={p} />
        <Rotina />
        <ComoFunciona />
        <Recursos />
        <Preco
          preco={plano ? precoCurto(plano.precoMensalCentavos) : null}
          diasTeste={DIAS_TESTE_GRATIS}
          itens={itensDoPlanoNaLanding(plano)}
        />
        <Duvidas duvidas={duvidas} />
        <ChamadaFinal diasTeste={DIAS_TESTE_GRATIS} whatsappVendas={whatsapp} />
      </main>
      <Rodape whatsappVendas={whatsapp} />
      <RastreioLanding />
      {jsonLd.map((dados) => (
        <script
          key={String(dados['@type'])}
          type="application/ld+json"
          // JSON montado no servidor a partir do plano e de textos fixos (sem texto do usuário)
          dangerouslySetInnerHTML={{ __html: serializarJsonLdLanding(dados) }}
        />
      ))}
    </>
  );
}
