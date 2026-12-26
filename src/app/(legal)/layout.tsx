import Link from 'next/link';
import { Logo } from '@/components/app/logo';
import { fonteUi } from '@/lib/fontes';

/** Documentos públicos (Termos, Privacidade e Subprocessadores; revisados pelo advogado). */
export default function LayoutLegal({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`bg-background text-foreground min-h-dvh ${fonteUi.variable}`}
      data-orkestra-claro
    >
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-2xl items-center px-4">
          <Link
            href="/"
            aria-label="Orkestra, início"
            className="inline-flex min-h-11 items-center"
          >
            <Logo />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-12 text-base leading-relaxed [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
        <p className="text-muted-foreground mt-10 text-sm">
          <Link href="/privacidade" className="underline">
            Privacidade
          </Link>{' '}
          ·{' '}
          <Link href="/termos" className="underline">
            Termos de uso
          </Link>{' '}
          ·{' '}
          <Link href="/subprocessadores" className="underline">
            Subprocessadores
          </Link>
        </p>
      </main>
    </div>
  );
}
