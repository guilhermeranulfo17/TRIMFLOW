import { describe, expect, it } from 'vitest';
import {
  avaliarQuiz,
  PERGUNTAS_QUIZ,
  quizCompleto,
  textosDoQuiz,
  type RespostasQuiz,
} from '@/domain/marketing/quiz';

/** Escolhe em cada pergunta a opção com os pontos pedidos. */
function responder(p: {
  volume: number;
  resposta: number;
  retorno: number;
  agenda: number;
  documentos: number;
}): RespostasQuiz {
  return Object.fromEntries(
    PERGUNTAS_QUIZ.map((q) => [q.id, q.opcoes.find((o) => o.pontos === p[q.id])!.id]),
  );
}

describe('perguntas do quiz', () => {
  it('cinco perguntas, quatro opções de 0 a 3 pontos, ids únicos', () => {
    expect(PERGUNTAS_QUIZ.map((p) => p.id)).toEqual([
      'volume',
      'resposta',
      'retorno',
      'agenda',
      'documentos',
    ]);
    for (const p of PERGUNTAS_QUIZ) {
      expect(p.opcoes.map((o) => o.pontos)).toEqual([0, 1, 2, 3]);
      expect(new Set(p.opcoes.map((o) => o.id)).size).toBe(p.opcoes.length);
      // toda resposta que dói explica o porquê; no volume, o número vira frase
      for (const o of p.opcoes) {
        if (p.id === 'volume') expect(o.rotulo).toBeTruthy();
        else if (o.pontos > 0) expect(o.sinal).toBeTruthy();
      }
    }
  });

  it('sem travessão, sem porcentagem e sem número inventado', () => {
    const textos = textosDoQuiz();
    expect(textos.length).toBeGreaterThan(30);
    for (const t of textos) {
      expect(t).not.toMatch(/[—–%]/);
      // só os números das faixas de volume
      expect(t.replace(/\b(10|11|30|31|60)\b/g, '')).not.toMatch(/\d/);
    }
  });

  it('completo só com todas as respostas válidas', () => {
    const todas = responder({ volume: 0, resposta: 0, retorno: 0, agenda: 0, documentos: 0 });
    expect(quizCompleto(todas)).toBe(true);
    expect(quizCompleto({ ...todas, agenda: undefined })).toBe(false);
    expect(quizCompleto({ ...todas, agenda: 'nao-existe' })).toBe(false);
    expect(() => avaliarQuiz({ volume: 'ate-10' })).toThrow('Quiz incompleto.');
  });
});

describe('avaliarQuiz', () => {
  it('tudo resolvido e pouco pedido: organizada, encaixe parcial, o ganho de vender a qualquer hora', () => {
    const a = avaliarQuiz(
      responder({ volume: 0, resposta: 0, retorno: 0, agenda: 0, documentos: 0 }),
    );
    expect(a.pontos).toBe(0);
    expect(a.estado).toMatchObject({ nivel: 'organizado', titulo: 'Operação organizada' });
    expect(a.estado.volume).toBe(
      'Com até 10 pedidos por mês, cada um conta. Nenhum pode ficar sem resposta.',
    );
    expect(a.encaixe).toMatchObject({ nivel: 'parcial', titulo: 'Encaixe parcial' });
    expect(a.motivos).toHaveLength(1);
    expect(a.motivos[0]).toMatchObject({
      area: 'resposta',
      titulo: 'Vender enquanto você descansa',
    });
  });

  it('tudo dói e muito pedido: no limite, encaixe alto, as 3 frentes que mais pesam', () => {
    const a = avaliarQuiz(
      responder({ volume: 3, resposta: 3, retorno: 3, agenda: 3, documentos: 3 }),
    );
    expect(a.pontos).toBe(12);
    expect(a.estado.nivel).toBe('limite');
    expect(a.estado.volume).toContain('Com mais de 60 pedidos por mês, cada atraso pesa mais');
    expect(a.encaixe.nivel).toBe('alto');
    // empate: vale a ordem das frentes
    expect(a.motivos.map((m) => m.area)).toEqual(['resposta', 'retorno', 'agenda']);
  });

  it('motivos na ordem do que mais dói e só o que dói', () => {
    const a = avaliarQuiz(
      responder({ volume: 1, resposta: 1, retorno: 0, agenda: 3, documentos: 2 }),
    );
    expect(a.motivos.map((m) => m.area)).toEqual(['agenda', 'documentos', 'resposta']);
    expect(a.motivos[0]!.sinal).toContain('sábado vendido duas vezes');
    expect(a.motivos[0]!.solucao).toContain('nunca oferece uma data ocupada');
  });

  it('faixas do estado: até 3 organizada, até 7 improviso, daí no limite', () => {
    const estado = (r: number, t: number, ag: number, d: number) =>
      avaliarQuiz(responder({ volume: 0, resposta: r, retorno: t, agenda: ag, documentos: d }))
        .estado.nivel;
    expect(estado(1, 1, 1, 0)).toBe('organizado');
    expect(estado(1, 1, 1, 1)).toBe('improviso');
    expect(estado(2, 2, 2, 1)).toBe('improviso');
    expect(estado(2, 2, 2, 2)).toBe('limite');
  });

  it('encaixe soma o que dói ao volume: muito pedido pesa mesmo organizado', () => {
    const encaixe = (volume: number, r: number, t: number) =>
      avaliarQuiz(responder({ volume, resposta: r, retorno: t, agenda: 0, documentos: 0 })).encaixe
        .nivel;
    expect(encaixe(0, 1, 2)).toBe('parcial'); // 3
    expect(encaixe(1, 1, 2)).toBe('bom'); // 4
    expect(encaixe(3, 1, 0)).toBe('bom'); // 4, organizada com muito pedido
    expect(encaixe(2, 3, 2)).toBe('bom'); // 7
    expect(encaixe(3, 3, 2)).toBe('alto'); // 8
  });
});
