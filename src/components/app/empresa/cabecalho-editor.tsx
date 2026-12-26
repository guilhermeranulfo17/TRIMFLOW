import { VoltarPara } from '../titulo-pagina';

/** Topo dos editores de pacote/opcional: voltar ao catálogo, título e ações. */
export function CabecalhoEditor({
  titulo,
  subtitulo,
  acoes,
}: {
  titulo: string;
  subtitulo?: string;
  acoes?: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <VoltarPara href="/app/empresa/catalogo" rotulo="Catálogo" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-[-0.01em] break-words">{titulo}</h2>
          {subtitulo && <p className="text-muted-foreground text-sm">{subtitulo}</p>}
        </div>
        <div className="flex items-center gap-2">{acoes}</div>
      </div>
    </div>
  );
}
