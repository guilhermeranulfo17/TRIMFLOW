import { type DataCivil, somarDias, somarMeses } from '../dates';

/*
 * Preço da assinatura por plano, ciclo e cupom. Tudo em centavos.
 * Cupom: desconto fixo sobre o preço do ciclo durante `duracaoMeses` a partir do 1º vencimento.
 */

export type Ciclo = 'mensal' | 'anual';

/** Implantação assistida (cobrança avulsa pelo /interno). A landing mostra este mesmo valor. */
export const VALOR_IMPLANTACAO_CENTAVOS = 49_700;

/**
 * Menor valor que uma cobrança pode ter (o Asaas recusa abaixo de R$ 5). Cupom que deixaria a
 * mensalidade abaixo disso não vale (§99).
 */
export const VALOR_MINIMO_COBRANCA_CENTAVOS = 500;

/** Dias do teste grátis. Espelho de `trial_ate = now() + interval '14 days'` em _criar_conta_dono. */
export const DIAS_TESTE_GRATIS = 14;

export type PrecosPlano = {
  codigo: string;
  nome: string;
  precoMensalCentavos: number;
  precoAnualCentavos: number;
};

export type Cupom = {
  codigo: string;
  planoCodigo: string;
  ciclo: Ciclo;
  descontoCentavos: number;
  duracaoMeses: number;
  maxUsos: number | null;
  usos: number;
  validoAte: Date | null;
  ativo: boolean;
};

export const precoDoCiclo = (p: PrecosPlano, ciclo: Ciclo): number =>
  ciclo === 'anual' ? p.precoAnualCentavos : p.precoMensalCentavos;

/** Quantos meses de graça o anual dá frente a 12 mensalidades (2 = "2 meses grátis"). */
export function mesesGratisNoAnual(p: PrecosPlano): number {
  const economia = p.precoMensalCentavos * 12 - p.precoAnualCentavos;
  return economia > 0 ? Math.floor(economia / p.precoMensalCentavos) : 0;
}

export const normalizarCodigoCupom = (codigo: string): string =>
  codigo
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');

export type ResultadoCupom = { ok: true; cupom: Cupom } | { ok: false; erro: string };

export function validarCupom(
  cupom: Cupom | null,
  o: {
    plano: string;
    ciclo: Ciclo;
    /** preço do plano no ciclo, sem desconto */
    precoCentavos: number;
    agora: Date;
    jaUsou: boolean;
  },
): ResultadoCupom {
  if (!cupom || !cupom.ativo) return { ok: false, erro: 'Cupom não encontrado.' };
  if (cupom.validoAte && cupom.validoAte.getTime() < o.agora.getTime()) {
    return { ok: false, erro: 'Este cupom expirou.' };
  }
  if (cupom.maxUsos !== null && cupom.usos >= cupom.maxUsos) {
    return { ok: false, erro: 'Este cupom já foi usado por todas as vagas.' };
  }
  if (o.jaUsou) return { ok: false, erro: 'Sua empresa já usou este cupom.' };
  if (cupom.planoCodigo !== o.plano || cupom.ciclo !== o.ciclo) {
    const ciclo = cupom.ciclo === 'anual' ? 'anual' : 'mensal';
    return {
      ok: false,
      erro: `Este cupom vale só para o plano ${rotuloCodigo(cupom.planoCodigo)} ${ciclo}.`,
    };
  }
  if (!cupomCabeNoPreco(cupom, o.precoCentavos)) {
    return { ok: false, erro: 'Este cupom não vale para o preço atual do plano.' };
  }
  return { ok: true, cupom };
}

/** O desconto deixa pelo menos o valor mínimo de cobrança? */
export const cupomCabeNoPreco = (cupom: Pick<Cupom, 'descontoCentavos'>, preco: number): boolean =>
  preco - cupom.descontoCentavos >= VALOR_MINIMO_COBRANCA_CENTAVOS;

const rotuloCodigo = (codigo: string) => codigo.charAt(0).toUpperCase() + codigo.slice(1);

/** Valor de cada cobrança: o preço do ciclo menos o desconto do cupom (nunca negativo). */
export function valorDaAssinatura(p: PrecosPlano, ciclo: Ciclo, cupom: Cupom | null): number {
  return Math.max(0, precoDoCiclo(p, ciclo) - (cupom?.descontoCentavos ?? 0));
}

/** Último dia com desconto: 1º vencimento + duração - 1 dia. */
export function fimDoCupom(primeiroVencimento: DataCivil, duracaoMeses: number): DataCivil {
  return somarDias(somarMeses(primeiroVencimento, duracaoMeses), -1);
}

/** Último dia coberto por uma cobrança paga: vencimento + 1 ciclo - 1 dia. */
export function pagoAteDaCobranca(vencimento: DataCivil, ciclo: Ciclo): DataCivil {
  return somarDias(somarMeses(vencimento, ciclo === 'anual' ? 12 : 1), -1);
}

/** 1º vencimento ao assinar: hoje ou o fim do teste, o que vier depois (não perde dias). */
export function primeiroVencimento(hoje: DataCivil, fimDoTeste: DataCivil | null): DataCivil {
  return fimDoTeste && fimDoTeste > hoje ? fimDoTeste : hoje;
}

// ---------------------------------------------------------------------------
// Realinhamento das assinaturas ao preço vigente (reconciliação diária, §99)
// ---------------------------------------------------------------------------

export type PlanoAVenda = PrecosPlano & { ativo: boolean };

export type AssinaturaParaRealinhar = {
  planoCodigo: string;
  ciclo: Ciclo;
  valorCentavos: number;
  /** cupom da assinatura ainda no prazo (null se não tem ou já acabou) */
  cupomVigente: Cupom | null;
  /** tinha cupom e o prazo dele acabou */
  cupomEncerrado: boolean;
};

export type Realinhamento = {
  plano: PrecosPlano;
  valorCentavos: number;
  /** o plano mudou e o cupom não vale no novo: limpar o cupom da assinatura */
  tirarCupom: boolean;
  motivo: 'plano_fora_de_venda' | 'preco_reduzido' | 'cupom_encerrado';
};

/**
 * O que fazer com uma assinatura para ela pagar o preço de hoje (null = nada).
 * - Plano fora de venda: passa para `planoAVenda` no mesmo ciclo, só se não ficar mais caro.
 * - Preço do plano caiu: baixa para o preço novo (com o cupom no prazo, se ainda couber).
 * - Cupom acabou: volta ao preço cheio (pode subir: foi o combinado no cupom).
 * Fora isso, nunca sobe o valor de quem já assina.
 */
export function realinharAssinatura(
  a: AssinaturaParaRealinhar,
  planoAtual: PlanoAVenda,
  planoAVenda: PrecosPlano,
): Realinhamento | null {
  const alvo: PrecosPlano = planoAtual.ativo ? planoAtual : planoAVenda;
  const preco = precoDoCiclo(alvo, a.ciclo);
  const c = a.cupomVigente;
  const cupom =
    c && c.planoCodigo === alvo.codigo && c.ciclo === a.ciclo && cupomCabeNoPreco(c, preco)
      ? c
      : null;
  const devido = valorDaAssinatura(alvo, a.ciclo, cupom);

  if (alvo.codigo !== a.planoCodigo) {
    if (devido > a.valorCentavos) return null;
    return {
      plano: alvo,
      valorCentavos: devido,
      tirarCupom: !cupom,
      motivo: 'plano_fora_de_venda',
    };
  }
  if (devido < a.valorCentavos) {
    return { plano: alvo, valorCentavos: devido, tirarCupom: false, motivo: 'preco_reduzido' };
  }
  if (a.cupomEncerrado && devido > a.valorCentavos) {
    return { plano: alvo, valorCentavos: devido, tirarCupom: false, motivo: 'cupom_encerrado' };
  }
  return null;
}
