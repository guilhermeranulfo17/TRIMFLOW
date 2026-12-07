import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { lerEnvioDiagnostico, textoDiagnosticoCrm } from '@/domain/marketing/diagnostico';
import { PERGUNTAS_QUIZ, type RespostasQuiz } from '@/domain/marketing/quiz';
import { criarComAnon } from '@/server/db/anon';
import { criarDb } from '@/server/db/client';
import {
  listarDiagnosticos,
  marcarEnviadoAoCrm,
  registrarDiagnostico,
} from '@/server/marketing/diagnostico';
import { criarClienteCrm } from '@/server/prospeccao/cliente';
import { fezDiagnostico } from '@/server/prospeccao/rastreio';
import { crmFalso } from '../support/crm-falso';
import {
  assumirAnon,
  assumirUsuario,
  conectar,
  emTransacao,
  esperarErroSql,
  IDS,
  urlBancoTeste,
} from '../support/db';

/*
 * Isca do quiz da landing (migration 20261207000001_diagnostico_landing, ARQUITETURA §101): o
 * contato só entra por publico.diagnostico_registrar (anon, chamado pelo servidor), ninguém lê a
 * tabela fora da conexão administrativa, o mesmo WhatsApp em 24 horas vira uma linha só e o que
 * passou de 24 meses é apagado.
 */

const sql = conectar();
const { db, sql: sqlDrizzle } = criarDb(urlBancoTeste(), { max: 4 });
const comAnon = criarComAnon(db);
afterAll(async () => {
  await sql.end();
  await sqlDrizzle.end();
});
beforeEach(async () => {
  await sql`delete from public.diagnosticos_landing`;
});

const tudo = (i: number): RespostasQuiz =>
  Object.fromEntries(PERGUNTAS_QUIZ.map((p) => [p.id, p.opcoes[i]!.id]));

const envio = (o: { whatsapp?: string; i?: number; r?: string } = {}) =>
  lerEnvioDiagnostico({
    nome: 'Ana Souza',
    whatsapp: o.whatsapp ?? '(34) 99135-5450',
    respostas: tudo(o.i ?? 3),
    r: o.r,
  })!;

describe('quem pode o quê', () => {
  it('anon executa só a função; ninguém além do service_role toca na tabela', async () => {
    const [p] = await sql`select
      has_function_privilege('anon', 'publico.diagnostico_registrar(text, text, jsonb, text, text, integer, uuid)', 'execute') as anon_exec,
      has_function_privilege('authenticated', 'publico.diagnostico_registrar(text, text, jsonb, text, text, integer, uuid)', 'execute') as auth_exec,
      has_table_privilege('anon', 'public.diagnosticos_landing', 'select') as anon_sel,
      has_table_privilege('authenticated', 'public.diagnosticos_landing', 'select') as auth_sel,
      has_table_privilege('authenticated', 'public.diagnosticos_landing', 'insert') as auth_ins`;
    expect(p).toEqual({
      anon_exec: true,
      auth_exec: false,
      anon_sel: false,
      auth_sel: false,
      auth_ins: false,
    });
  });

  it('anon não lê a tabela; o dono de um buffet também não', async () => {
    await registrarDiagnostico(envio(), comAnon);
    await emTransacao(sql, async (tx) => {
      await assumirAnon(tx);
      await esperarErroSql(
        tx.savepoint((s) => s`select * from public.diagnosticos_landing`),
        '42501',
      );
    });
    await emTransacao(sql, async (tx) => {
      await assumirUsuario(tx, IDS.donoA);
      await esperarErroSql(
        tx.savepoint((s) => s`select * from public.diagnosticos_landing`),
        '42501',
      );
    });
  });
});

describe('publico.diagnostico_registrar', () => {
  it('grava o diagnóstico calculado no servidor', async () => {
    const { id, avaliacao } = await registrarDiagnostico(envio({ i: 3 }), comAnon);
    expect(avaliacao.estado.nivel).toBe('limite');
    const [l] = await sql`select nome, whatsapp_e164, respostas, estado, encaixe, pontos, r,
      crm_lead_id from public.diagnosticos_landing where id = ${id}`;
    expect(l).toEqual({
      nome: 'Ana Souza',
      whatsapp_e164: '+5534991355450',
      respostas: tudo(3),
      estado: 'limite',
      encaixe: 'alto',
      pontos: 12,
      r: null,
      crm_lead_id: null,
    });
  });

  it('o mesmo WhatsApp em 24 horas atualiza a mesma linha; outro número é outra linha', async () => {
    const a = await registrarDiagnostico(envio({ i: 3 }), comAnon);
    const b = await registrarDiagnostico(envio({ i: 0 }), comAnon);
    expect(b.id).toBe(a.id);
    const c = await registrarDiagnostico(envio({ whatsapp: '(11) 98888-7777' }), comAnon);
    expect(c.id).not.toBe(a.id);
    const linhas = await sql`select id, estado from public.diagnosticos_landing order by criado_em`;
    expect(linhas).toHaveLength(2);
    expect(linhas.find((l) => l.id === a.id)!.estado).toBe('organizado');

    // passadas 24 horas, o mesmo número vira uma linha nova
    await sql`update public.diagnosticos_landing set criado_em = now() - interval '25 hours'
      where id = ${a.id}`;
    const d = await registrarDiagnostico(envio({ i: 1 }), comAnon);
    expect(d.id).not.toBe(a.id);
  });

  it('apaga o que passou de 24 meses sem envio novo', async () => {
    const velho = await registrarDiagnostico(envio({ whatsapp: '(11) 98888-7777' }), comAnon);
    await sql`update public.diagnosticos_landing
      set criado_em = now() - interval '25 months', atualizado_em = now() - interval '25 months'
      where id = ${velho.id}`;
    await registrarDiagnostico(envio(), comAnon);
    const [n] = await sql`select count(*)::int as n from public.diagnosticos_landing
      where id = ${velho.id}`;
    expect(n!.n).toBe(0);
  });

  it('recusa o que não veio do servidor: telefone, nome, respostas e níveis fora da regra', async () => {
    const chamar = (
      nome: string,
      whats: string,
      resp: unknown,
      estado = 'limite',
      encaixe = 'alto',
      pontos = 12,
    ) =>
      emTransacao(sql, async (tx) => {
        await assumirAnon(tx);
        await tx`select publico.diagnostico_registrar(${nome}, ${whats},
          ${JSON.stringify(resp)}::jsonb, ${estado}, ${encaixe}, ${pontos}, null)`;
      });
    await esperarErroSql(chamar('Ana', '34991355450', tudo(3)), '23514');
    await esperarErroSql(chamar('A', '+5534991355450', tudo(3)), '23514');
    await esperarErroSql(chamar('Ana', '+5534991355450', { volume: 'ate-10' }), '23514');
    await esperarErroSql(chamar('Ana', '+5534991355450', { ...tudo(3), extra: 'x' }), '23514');
    await esperarErroSql(chamar('Ana', '+5534991355450', { ...tudo(3), volume: 1 }), '23514');
    await esperarErroSql(chamar('Ana', '+5534991355450', tudo(3), 'otimo'), '23514');
    await esperarErroSql(chamar('Ana', '+5534991355450', tudo(3), 'limite', 'alto', 40), '23514');
  });
});

describe('limite de tentativas', () => {
  it('10 por hora por IP na ação diagnostico', async () => {
    await emTransacao(sql, async (tx) => {
      await assumirAnon(tx);
      for (let i = 0; i < 10; i++) {
        const [r] = await tx`select publico.limite_acesso('diagnostico', 'ip-diag') as ok`;
        expect(r!.ok).toBe(true);
      }
      const [r] = await tx`select publico.limite_acesso('diagnostico', 'ip-diag') as ok`;
      expect(r!.ok).toBe(false);
    });
  });
});

describe('CRM e lista do /interno', () => {
  it('o contato vai ao CRM, a linha guarda o lead e a lista mostra tudo', async () => {
    const falso = crmFalso();
    const crm = criarClienteCrm({
      token: falso.token,
      url: 'https://crm.test/api',
      fetch: falso.fetch,
    });
    const dados = envio({ i: 2 });
    const { id, avaliacao } = await registrarDiagnostico(dados, comAnon);

    const leadId = await fezDiagnostico(crm, {
      r: dados.r,
      whatsappE164: dados.whatsappE164,
      nome: dados.nome,
      texto: textoDiagnosticoCrm(avaliacao, dados.respostas),
    });
    expect(leadId).not.toBeNull();
    await marcarEnviadoAoCrm(db, id, leadId!);
    expect(falso.textosDe(leadId!)[0]).toMatch(/^Fez o diagnóstico da landing: /);

    const [item] = await listarDiagnosticos(db);
    expect(item).toMatchObject({
      id,
      nome: 'Ana Souza',
      whatsappE164: '+5534991355450',
      respostas: tudo(2),
      estado: avaliacao.estado.nivel,
      encaixe: avaliacao.encaixe.nivel,
      veioDoLink: false,
      noCrm: true,
    });
  });
});
