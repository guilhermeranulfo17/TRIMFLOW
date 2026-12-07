import { NextResponse } from 'next/server';
import { lerEnvioDiagnostico, textoDiagnosticoCrm } from '@/domain/marketing/diagnostico';
import { codigoDoErro, logar } from '@/server/log';
import { registrarDiagnostico } from '@/server/marketing/diagnostico';
import { rastrearDiagnostico } from '@/server/prospeccao';
import { dentroDoLimite } from '@/server/seguranca/limite';

/*
 * Isca do quiz da landing (ARQUITETURA §101): nome, WhatsApp e as respostas do quiz. O servidor
 * valida, calcula o diagnóstico (avaliarQuiz), grava por publico.diagnostico_registrar e responde;
 * o envio ao CRM de prospecção roda depois, em segundo plano (o CRM fora do ar não atrapalha).
 * Limite por IP (só o hash). Nada pessoal no log.
 */
export async function POST(req: Request) {
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const envio = lerEnvioDiagnostico(corpo);
  if (!envio) return NextResponse.json({ ok: false }, { status: 400 });
  if (!(await dentroDoLimite('diagnostico'))) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  try {
    const { id, avaliacao } = await registrarDiagnostico(envio);
    rastrearDiagnostico(id, {
      r: envio.r,
      whatsappE164: envio.whatsappE164,
      nome: envio.nome,
      texto: textoDiagnosticoCrm(avaliacao, envio.respostas),
    });
    return NextResponse.json({ ok: true });
  } catch (erro) {
    logar('erro', 'landing.diagnostico', { codigo: codigoDoErro(erro) });
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
