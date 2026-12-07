import { describe, expect, it } from 'vitest';
import { mascaraTelefoneBR, pareceCelularBR } from '@/domain/mascara';

describe('mascaraTelefoneBR', () => {
  it.each([
    ['', ''],
    ['3', '(3'],
    ['34', '(34'],
    ['349', '(34) 9'],
    ['3499135', '(34) 9913-5'],
    ['3432135450', '(34) 3213-5450'],
    ['34991355450', '(34) 99135-5450'],
    ['349913554501234', '(34) 99135-5450'],
    ['(34) 99135-5450', '(34) 99135-5450'],
    ['+55 34 99135-5450', '(34) 99135-5450'],
    ['abc', ''],
  ])('"%s" → "%s"', (entrada, esperado) => {
    expect(mascaraTelefoneBR(entrada)).toBe(esperado);
  });
});

describe('pareceCelularBR (conferência leve do navegador)', () => {
  it('aceita DDD + 9 dígitos começando com 9, com ou sem máscara e com 55 na frente', () => {
    for (const v of ['(34) 99135-5450', '34991355450', '+55 34 99135-5450', '5534991355450']) {
      expect(pareceCelularBR(v), v).toBe(true);
    }
  });

  it('recusa fixo, número curto, sem DDD e DDD começando com zero', () => {
    for (const v of ['(34) 3213-5450', '3499135545', '991355450', '(04) 99135-5450', '']) {
      expect(pareceCelularBR(v), v).toBe(false);
    }
  });
});
