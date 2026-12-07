import 'server-only';
import { sql } from 'drizzle-orm';
import type { EnvioDiagnostico } from '@/domain/marketing/diagnostico';
import { avaliarQuiz, type AvaliacaoQuiz, type RespostasQuiz } from '@/domain/marketing/quiz';
import { comAnon as comAnonPadrao } from '@/server/db/anon';
import type { Db } from '@/server/db/client';
import type { ComAnon } from '@/server/publico/carregar';

/*
 * Isca do quiz da landing (§101). O contato é gravado por publico.diagnostico_registrar (anon,
 * pela conexão do link público): estado, encaixe e pontos saem do avaliarQuiz no servidor, nunca
 * do navegador. O envio ao CRM e a lista do /interno usam a conexão administrativa (a tabela não
 * tem leitura para anon nem authenticated).
 */

export async function registrarDiagnostico(
  envio: EnvioDiagnostico,
  comAnon: ComAnon = comAnonPadrao,
): Promise<{ id: string; avaliacao: AvaliacaoQuiz }> {
  const avaliacao = avaliarQuiz(envio.respostas);
  const [linha] = await comAnon((tx) =>
    tx.execute<{ id: string }>(sql`
      select publico.diagnostico_registrar(
        ${envio.nome}, ${envio.whatsappE164}, ${JSON.stringify(envio.respostas)}::jsonb,
        ${avaliacao.estado.nivel}, ${avaliacao.encaixe.nivel}, ${avaliacao.pontos},
        ${envio.r}::uuid
      ) as id`),
  );
  return { id: linha!.id, avaliacao };
}

/** Depois do envio ao CRM: guarda o id do lead (a lista do /interno mostra "no CRM"). */
export async function marcarEnviadoAoCrm(db: Db, id: string, leadId: string): Promise<void> {
  await db.execute(sql`
    update public.diagnosticos_landing
    set crm_lead_id = ${leadId}, crm_enviado_em = now()
    where id = ${id}`);
}

export type DiagnosticoInterno = {
  id: string;
  criadoEm: string;
  atualizadoEm: string;
  nome: string;
  whatsappE164: string;
  respostas: RespostasQuiz;
  estado: AvaliacaoQuiz['estado']['nivel'];
  encaixe: AvaliacaoQuiz['encaixe']['nivel'];
  pontos: number;
  veioDoLink: boolean;
  noCrm: boolean;
};

/** Os mais recentes primeiro (lista do /interno/diagnosticos). */
export async function listarDiagnosticos(db: Db, limite = 300): Promise<DiagnosticoInterno[]> {
  const linhas = await db.execute<DiagnosticoInterno>(sql`
    select id, criado_em::text as "criadoEm", atualizado_em::text as "atualizadoEm", nome,
      whatsapp_e164 as "whatsappE164", respostas, estado, encaixe, pontos,
      r is not null as "veioDoLink", crm_lead_id is not null as "noCrm"
    from public.diagnosticos_landing
    order by atualizado_em desc
    limit ${limite}`);
  return [...linhas];
}
