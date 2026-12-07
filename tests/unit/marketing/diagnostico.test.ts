import { describe, expect, it } from 'vitest';
import {
  lerEnvioDiagnostico,
  respostasConhecidas,
  resumoRespostas,
  ROTULO_PERGUNTA,
  textoDiagnosticoCrm,
} from '@/domain/marketing/diagnostico';
import { avaliarQuiz, PERGUNTAS_QUIZ, type RespostasQuiz } from '@/domain/marketing/quiz';

/* Isca do quiz da landing (§101): o que a rota aceita e o resumo que a equipe lê. */

const tudo = (i: number): RespostasQuiz =>
  Object.fromEntries(PERGUNTAS_QUIZ.map((p) => [p.id, p.opcoes[i]!.id]));

const valido = {
  nome: '  Ana   Souza ',
  whatsapp: '(34) 99135-5450',
  respostas: tudo(3),
};

describe('lerEnvioDiagnostico', () => {
  it('normaliza nome e WhatsApp e guarda só as respostas', () => {
    expect(lerEnvioDiagnostico(valido)).toEqual({
      nome: 'Ana Souza',
      whatsappE164: '+5534991355450',
      respostas: tudo(3),
      r: null,
    });
  });

  it('o r do link entra só se for um uuid', () => {
    const r = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
    expect(lerEnvioDiagnostico({ ...valido, r })?.r).toBe(r);
    expect(lerEnvioDiagnostico({ ...valido, r: 'x; drop table' })?.r).toBeNull();
  });

  it('recusa nome curto, telefone que não é celular, DDD inexistente e quiz incompleto', () => {
    expect(lerEnvioDiagnostico({ ...valido, nome: 'A' })).toBeNull();
    expect(lerEnvioDiagnostico({ ...valido, whatsapp: '(34) 3213-5450' })).toBeNull();
    expect(lerEnvioDiagnostico({ ...valido, whatsapp: '(20) 99135-5450' })).toBeNull();
    const { volume: _sem, ...faltando } = tudo(0);
    expect(lerEnvioDiagnostico({ ...valido, respostas: faltando })).toBeNull();
    expect(
      lerEnvioDiagnostico({ ...valido, respostas: { ...tudo(0), volume: 'inventada' } }),
    ).toBeNull();
    expect(lerEnvioDiagnostico(null)).toBeNull();
    expect(lerEnvioDiagnostico('texto')).toBeNull();
  });
});

describe('respostasConhecidas', () => {
  it('descarta chave estranha, valor que não é texto e opção que não existe', () => {
    expect(
      respostasConhecidas({ ...tudo(1), extra: 'x', agenda: 2, retorno: 'nao-existe' }),
    ).toEqual({
      volume: tudo(1).volume,
      resposta: tudo(1).resposta,
      documentos: tudo(1).documentos,
    });
    expect(respostasConhecidas([1, 2])).toEqual({});
    expect(respostasConhecidas(undefined)).toEqual({});
  });
});

describe('resumo para a equipe', () => {
  it('uma linha por pergunta, na ordem do quiz', () => {
    const linhas = resumoRespostas(tudo(3));
    expect(linhas.map((l) => l.rotulo)).toEqual(PERGUNTAS_QUIZ.map((p) => ROTULO_PERGUNTA[p.id]));
    expect(linhas[0]).toEqual({ rotulo: 'Pedidos por mês', resposta: 'Mais de 60' });
  });

  it('texto do CRM: estado, encaixe e respostas, sem travessão', () => {
    const texto = textoDiagnosticoCrm(avaliarQuiz(tudo(3)), tudo(3));
    expect(texto).toMatch(
      /^Fez o diagnóstico da landing: No limite, encaixe alto\. Pedidos por mês: Mais de 60; /,
    );
    expect(texto).not.toMatch(/[—–]/);
    expect(textoDiagnosticoCrm(avaliarQuiz(tudo(0)), tudo(0))).toContain(
      'Operação organizada, encaixe parcial.',
    );
  });
});
