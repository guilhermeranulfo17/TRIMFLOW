import { describe, expect, it } from 'vitest';
import {
  fimDoCupom,
  mesesGratisNoAnual,
  normalizarCodigoCupom,
  pagoAteDaCobranca,
  precoDoCiclo,
  primeiroVencimento,
  realinharAssinatura,
  validarCupom,
  valorDaAssinatura,
  type Cupom,
} from '@/domain/cobranca/precos';

const pro = {
  codigo: 'profissional',
  nome: 'Profissional',
  precoMensalCentavos: 24700,
  precoAnualCentavos: 247000,
};
const ess = { ...pro, codigo: 'essencial', precoMensalCentavos: 14700, precoAnualCentavos: 147000 };
const cupom97: Cupom = {
  codigo: 'TESTE97',
  planoCodigo: 'profissional',
  ciclo: 'mensal',
  descontoCentavos: 15000,
  duracaoMeses: 12,
  maxUsos: 10,
  usos: 0,
  validoAte: null,
  ativo: true,
};
const agora = new Date('2026-11-10T12:00:00Z');

describe('preços', () => {
  it('anual = 2 meses grátis nos dois planos', () => {
    expect(mesesGratisNoAnual(pro)).toBe(2);
    expect(mesesGratisNoAnual(ess)).toBe(2);
    expect(mesesGratisNoAnual({ ...ess, precoAnualCentavos: 14700 * 12 })).toBe(0);
    expect(precoDoCiclo(pro, 'anual')).toBe(247000);
  });

  it('cupom de R$ 150 de desconto: R$ 97/mês por 12 meses', () => {
    expect(valorDaAssinatura(pro, 'mensal', cupom97)).toBe(9700);
    expect(valorDaAssinatura(pro, 'mensal', null)).toBe(24700);
    expect(valorDaAssinatura(ess, 'mensal', { ...cupom97, descontoCentavos: 99999 })).toBe(0);
    expect(fimDoCupom('2026-11-10', 12)).toBe('2027-11-09');
  });

  it('validação do cupom', () => {
    const v = (c: Cupom | null, o: Partial<Parameters<typeof validarCupom>[1]> = {}) =>
      validarCupom(c, {
        plano: 'profissional',
        ciclo: 'mensal',
        precoCentavos: 24700,
        agora,
        jaUsou: false,
        ...o,
      });
    expect(v(cupom97).ok).toBe(true);
    expect(v(null)).toEqual({ ok: false, erro: 'Cupom não encontrado.' });
    expect(v({ ...cupom97, ativo: false }).ok).toBe(false);
    expect(v({ ...cupom97, usos: 10 })).toMatchObject({ erro: expect.stringContaining('vagas') });
    expect(v({ ...cupom97, validoAte: new Date('2026-11-01') })).toMatchObject({
      erro: 'Este cupom expirou.',
    });
    expect(v(cupom97, { jaUsou: true })).toMatchObject({
      erro: expect.stringContaining('já usou'),
    });
    expect(v(cupom97, { ciclo: 'anual' })).toMatchObject({
      erro: 'Este cupom vale só para o plano Profissional mensal.',
    });
    expect(v(cupom97, { plano: 'essencial' }).ok).toBe(false);
    expect(normalizarCodigoCupom(' teste97! ')).toBe('TESTE97');
    // §99: cupom que deixaria menos de R$ 5 não vale (o Asaas recusa a cobrança)
    const naoCabe = { erro: 'Este cupom não vale para o preço atual do plano.' };
    expect(v(cupom97, { precoCentavos: 4700 })).toMatchObject(naoCabe);
    expect(v(cupom97, { precoCentavos: 15499 })).toMatchObject(naoCabe);
    expect(v(cupom97, { precoCentavos: 15500 }).ok).toBe(true);
  });

  it('período coberto e 1º vencimento', () => {
    expect(pagoAteDaCobranca('2026-01-31', 'mensal')).toBe('2026-02-27');
    expect(pagoAteDaCobranca('2026-11-10', 'mensal')).toBe('2026-12-09');
    expect(pagoAteDaCobranca('2026-11-10', 'anual')).toBe('2027-11-09');
    expect(primeiroVencimento('2026-11-10', '2026-11-15')).toBe('2026-11-15');
    expect(primeiroVencimento('2026-11-10', '2026-11-01')).toBe('2026-11-10');
    expect(primeiroVencimento('2026-11-10', null)).toBe('2026-11-10');
  });
});

describe('realinhar assinaturas ao preço de hoje (§99)', () => {
  const novo = { ...pro, precoMensalCentavos: 4700, precoAnualCentavos: 47000, ativo: true };
  const essFora = { ...ess, ativo: false };
  const base = {
    planoCodigo: 'profissional',
    ciclo: 'mensal' as const,
    valorCentavos: 24700,
    cupomVigente: null,
    cupomEncerrado: false,
  };
  const cupom10 = { ...cupom97, descontoCentavos: 1000 };

  it('preço caiu: baixa para o novo, mensal e anual', () => {
    expect(realinharAssinatura(base, novo, novo)).toEqual({
      plano: novo,
      valorCentavos: 4700,
      tirarCupom: false,
      motivo: 'preco_reduzido',
    });
    expect(
      realinharAssinatura({ ...base, ciclo: 'anual', valorCentavos: 247000 }, novo, novo),
    ).toMatchObject({ valorCentavos: 47000, motivo: 'preco_reduzido' });
  });

  it('já no preço de hoje: nada muda (roda todo dia sem repetir)', () => {
    expect(realinharAssinatura({ ...base, valorCentavos: 4700 }, novo, novo)).toBeNull();
    expect(
      realinharAssinatura({ ...base, valorCentavos: 3700, cupomVigente: cupom10 }, novo, novo),
    ).toBeNull();
  });

  it('nunca sobe o valor de quem já assina (preço do plano maior que o pago)', () => {
    expect(realinharAssinatura({ ...base, valorCentavos: 3000 }, novo, novo)).toBeNull();
  });

  it('com cupom no prazo: preço novo menos o desconto; cupom que não cabe deixa de contar', () => {
    expect(
      realinharAssinatura({ ...base, valorCentavos: 23700, cupomVigente: cupom10 }, novo, novo),
    ).toMatchObject({ valorCentavos: 3700, motivo: 'preco_reduzido' });
    // R$ 150 de desconto num plano de R$ 47: paga o preço novo, nunca R$ 0
    expect(
      realinharAssinatura({ ...base, valorCentavos: 9700, cupomVigente: cupom97 }, novo, novo),
    ).toMatchObject({ valorCentavos: 4700, motivo: 'preco_reduzido' });
  });

  it('cupom acabou: volta ao preço cheio (como antes)', () => {
    expect(
      realinharAssinatura({ ...base, valorCentavos: 3700, cupomEncerrado: true }, novo, novo),
    ).toMatchObject({ valorCentavos: 4700, motivo: 'cupom_encerrado' });
    expect(
      realinharAssinatura({ ...base, valorCentavos: 4700, cupomEncerrado: true }, novo, novo),
    ).toBeNull();
  });

  it('plano fora de venda: passa ao plano à venda, mesmo ciclo, sem o cupom do antigo', () => {
    const ess = { ...base, planoCodigo: 'essencial', valorCentavos: 14700 };
    expect(realinharAssinatura(ess, essFora, novo)).toEqual({
      plano: novo,
      valorCentavos: 4700,
      tirarCupom: true,
      motivo: 'plano_fora_de_venda',
    });
    expect(
      realinharAssinatura({ ...ess, ciclo: 'anual', valorCentavos: 147000 }, essFora, novo),
    ).toMatchObject({ valorCentavos: 47000, plano: { codigo: 'profissional' } });
    const cupomEss = { ...cupom10, planoCodigo: 'essencial' };
    expect(
      realinharAssinatura({ ...ess, valorCentavos: 13700, cupomVigente: cupomEss }, essFora, novo),
    ).toMatchObject({ valorCentavos: 4700, tirarCupom: true });
  });

  it('plano fora de venda não muda se o à venda sair mais caro', () => {
    const ess = { ...base, planoCodigo: 'essencial', valorCentavos: 3000 };
    expect(realinharAssinatura(ess, essFora, novo)).toBeNull();
  });
});
