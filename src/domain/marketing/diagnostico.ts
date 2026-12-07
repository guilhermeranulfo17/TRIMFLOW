import { z } from 'zod';
import { celularBRParaE164 } from '../phone';
import { idDoLead } from '../prospeccao';
import {
  PERGUNTAS_QUIZ,
  opcaoEscolhida,
  quizCompleto,
  type AvaliacaoQuiz,
  type PerguntaQuizId,
  type RespostasQuiz,
} from './quiz';

/*
 * Isca do quiz da landing (§101): o diagnóstico só abre depois que a dona do buffet deixa nome e
 * WhatsApp. O contato fica no Orkestra (public.diagnosticos_landing) e vai ao CRM de prospecção
 * como lead quente, para a equipe chamar no WhatsApp. Aqui só as regras puras: o que o formulário
 * aceita e o resumo das respostas que a equipe lê. Fora do índice de domain/marketing: só quem
 * precisa carrega a validação de telefone.
 */

/** Rótulo curto de cada pergunta no resumo (CRM e /interno). */
export const ROTULO_PERGUNTA: Record<PerguntaQuizId, string> = {
  volume: 'Pedidos por mês',
  resposta: 'Tempo de resposta',
  retorno: 'Retorno a quem sumiu',
  agenda: 'Agenda',
  documentos: 'Proposta, contrato e parcelas',
};

const IDS_PERGUNTAS = PERGUNTAS_QUIZ.map((p) => p.id);

/** Só as perguntas do quiz, com o id de uma opção que existe; o resto é descartado. */
export function respostasConhecidas(bruto: unknown): RespostasQuiz {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return {};
  const fonte = bruto as Record<string, unknown>;
  const limpas: RespostasQuiz = {};
  for (const id of IDS_PERGUNTAS) {
    const valor = fonte[id];
    if (typeof valor !== 'string') continue;
    if (opcaoEscolhida(id, { [id]: valor })) limpas[id] = valor;
  }
  return limpas;
}

export const contatoDiagnosticoSchema = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome').max(80, 'Nome muito longo'),
  whatsapp: z
    .string()
    .trim()
    .min(1, 'Informe seu WhatsApp')
    .refine((v) => celularBRParaE164(v) !== null, 'Informe um celular válido com DDD'),
});
export type ContatoDiagnostico = z.input<typeof contatoDiagnosticoSchema>;

/** O que a rota recebe do navegador: o contato, as respostas e, se veio no link, o r. */
export const envioDiagnosticoSchema = contatoDiagnosticoSchema.extend({
  respostas: z
    .unknown()
    .transform(respostasConhecidas)
    .refine(quizCompleto, 'Responda todas as perguntas.'),
  r: z
    .unknown()
    .optional()
    .transform((v) => idDoLead(v)),
});

export type EnvioDiagnostico = {
  nome: string;
  whatsappE164: string;
  respostas: RespostasQuiz;
  r: string | null;
};

/** Valida o corpo da rota; null se não serve (a rota responde 400 sem dizer por quê). */
export function lerEnvioDiagnostico(corpo: unknown): EnvioDiagnostico | null {
  const r = envioDiagnosticoSchema.safeParse(corpo);
  if (!r.success) return null;
  return {
    nome: r.data.nome.replace(/\s+/g, ' '),
    whatsappE164: celularBRParaE164(r.data.whatsapp)!,
    respostas: r.data.respostas,
    r: r.data.r,
  };
}

/** Uma linha por pergunta: "Pedidos por mês: De 31 a 60". */
export function resumoRespostas(respostas: RespostasQuiz): { rotulo: string; resposta: string }[] {
  return PERGUNTAS_QUIZ.flatMap((p) => {
    const o = opcaoEscolhida(p.id, respostas);
    return o ? [{ rotulo: ROTULO_PERGUNTA[p.id], resposta: o.texto }] : [];
  });
}

/**
 * Linha do tempo do CRM: "Fez o diagnóstico da landing: No limite, encaixe alto. Pedidos por mês:
 * Mais de 60; Tempo de resposta: …".
 */
export function textoDiagnosticoCrm(avaliacao: AvaliacaoQuiz, respostas: RespostasQuiz): string {
  const linhas = resumoRespostas(respostas).map((l) => `${l.rotulo}: ${l.resposta}`);
  const encaixe = avaliacao.encaixe.titulo.toLowerCase();
  return `Fez o diagnóstico da landing: ${avaliacao.estado.titulo}, ${encaixe}. ${linhas.join('; ')}`;
}
