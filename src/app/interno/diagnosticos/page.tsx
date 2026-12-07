import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDataHora } from '@/domain/dates';
import { resumoRespostas } from '@/domain/marketing/diagnostico';
import { formatPhoneBR } from '@/domain/phone';
import { cn } from '@/lib/utils';
import { obterDb } from '@/server/db/client';
import { exigirAdmin } from '@/server/interno/guard';
import { listarDiagnosticos } from '@/server/marketing/diagnostico';

export const metadata: Metadata = { title: 'Diagnósticos da landing' };
export const dynamic = 'force-dynamic';

const ESTADO = {
  limite: { rotulo: 'No limite', classe: 'bg-erro/10 text-erro border-erro/30' },
  improviso: {
    rotulo: 'Crescendo no improviso',
    classe: 'bg-alerta/10 text-alerta border-alerta/30',
  },
  organizado: {
    rotulo: 'Operação organizada',
    classe: 'bg-sucesso/10 text-sucesso border-sucesso/30',
  },
} as const;

const ENCAIXE = { alto: 'Encaixe alto', bom: 'Encaixe bom', parcial: 'Encaixe parcial' } as const;

/**
 * /interno/diagnosticos: quem deixou nome e WhatsApp no quiz da landing (§101), os mais recentes
 * primeiro, para a equipe chamar. Conexão administrativa (a tabela não tem leitura para ninguém).
 */
export default async function PaginaDiagnosticos() {
  await exigirAdmin();
  const lista = await listarDiagnosticos(obterDb());

  return (
    <div className="flex flex-col gap-6" data-testid="diagnosticos-landing">
      <header className="flex flex-col gap-2">
        <Link href="/interno" className="text-muted-foreground text-sm">
          Voltar para a visão geral
        </Link>
        <h1 className="text-2xl font-bold">Diagnósticos da landing</h1>
        <p className="text-muted-foreground text-sm">
          Quem respondeu o quiz e deixou o contato para ver o resultado. O mesmo WhatsApp em 24
          horas fica numa linha só; cada contato é apagado 24 meses depois do último envio.
        </p>
      </header>

      {lista.length === 0 ? (
        <p className="bg-card rounded-card text-muted-foreground border p-6 text-sm">
          Ninguém deixou o contato ainda.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {lista.map((d) => {
            const estado = ESTADO[d.estado];
            const whatsapp = formatPhoneBR(d.whatsappE164);
            return (
              <li
                key={d.id}
                className="bg-card rounded-card flex flex-col gap-3 border p-4"
                data-testid="diagnostico"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{d.nome}</p>
                    <a
                      href={`https://wa.me/${d.whatsappE164.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-texto text-sm underline"
                    >
                      {whatsapp}
                    </a>
                  </div>
                  <div className="text-muted-foreground text-right text-xs">
                    <p>{formatDataHora(d.atualizadoEm)}</p>
                    <p>
                      {d.noCrm ? 'No CRM' : 'Ainda não foi ao CRM'}
                      {d.veioDoLink ? ' · veio do link da prospecção' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span
                    className={cn('rounded-full border px-2.5 py-1 font-semibold', estado.classe)}
                  >
                    {estado.rotulo}
                  </span>
                  <span className="bg-muted rounded-full px-2.5 py-1">{ENCAIXE[d.encaixe]}</span>
                </div>
                <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                  {resumoRespostas(d.respostas).map((l) => (
                    <div key={l.rotulo} className="contents">
                      <dt className="text-muted-foreground">{l.rotulo}</dt>
                      <dd>{l.resposta}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
