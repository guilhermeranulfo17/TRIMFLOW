import { Pixels } from '@/components/marketing/pixels';
import { fonteUi } from '@/lib/fontes';
import { idsPixels } from '@/server/env';

/** Landing: preto e off-white da marca (tokens de [data-landing] em globals.css), fonte do sistema. */
export default function LayoutMarketing({ children }: { children: React.ReactNode }) {
  return (
    <div data-landing className={`bg-background text-foreground min-h-dvh ${fonteUi.variable}`}>
      {children}
      {/* pixels de anúncio (§98): aviso de cookies e, com o aceite, GA4 e Meta */}
      <Pixels ids={idsPixels()} />
    </div>
  );
}
