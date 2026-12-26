import Link from 'next/link';
import { Logo } from '@/components/app/logo';
import { FundoAcesso } from '@/components/auth/fundo-acesso';
import { fonteUi } from '@/lib/fontes';

/**
 * Telas de acesso no escuro da marca ([data-acesso]). No PC, o vídeo da recepção à esquerda e o
 * formulário numa coluna à direita; no celular e no tablet, só o formulário, sem baixar o vídeo.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`bg-background text-foreground min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_34rem] ${fonteUi.variable}`}
      data-acesso
    >
      <FundoAcesso />
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8 sm:py-10 lg:max-w-none lg:border-l lg:px-20">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center self-start rounded-md"
          aria-label="Orkestra, início"
        >
          <Logo />
        </Link>
        <div className="my-auto w-full py-10">{children}</div>
        <p className="text-muted-foreground text-sm">
          <Link href="/termos" className="hover:text-foreground underline-offset-4 hover:underline">
            Termos de uso
          </Link>
          {' · '}
          <Link
            href="/privacidade"
            className="hover:text-foreground underline-offset-4 hover:underline"
          >
            Privacidade
          </Link>
        </p>
      </main>
    </div>
  );
}
