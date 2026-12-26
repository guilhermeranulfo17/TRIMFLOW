import Link from 'next/link';
import { Logo } from '@/components/app/logo';
import { Button } from '@/components/ui/button';
import { fonteUi } from '@/lib/fontes';

export default function NaoEncontrado() {
  return (
    <main
      className={`bg-background text-foreground flex min-h-dvh flex-col items-center justify-center px-4 text-center ${fonteUi.variable}`}
      data-acesso
    >
      <Logo className="mb-10" />
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">Página não encontrada</h1>
      <p className="text-muted-foreground mt-2">
        O endereço pode estar errado ou a página mudou de lugar.
      </p>
      <Button asChild className="mt-6">
        <Link href="/app/leads">Ir para o painel</Link>
      </Button>
    </main>
  );
}
