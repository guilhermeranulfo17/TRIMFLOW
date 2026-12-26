import { RastreioUso } from '@/components/app/rastreio-uso';
import { redirect } from 'next/navigation';
import { ProvedorToast } from '@/components/app/toast';
import { ConversaoCadastro } from '@/components/marketing/pixels';
import { precisaAceitarTermos } from '@/domain/legal/versao';
import { fonteUi } from '@/lib/fontes';
import { exigirSessao } from '@/server/auth/sessao';
import { idsPixels } from '@/server/env';
import { lerTema } from '@/server/tema/ler';

/** Onboarding em tela cheia (sem menu): um passo por tela, no tema do painel. */
export default async function LayoutComecar({ children }: { children: React.ReactNode }) {
  const usuario = await exigirSessao();
  if (precisaAceitarTermos(usuario.perfil, usuario.termosVersao) && !usuario.suporte) {
    redirect('/app/aceite');
  }
  return (
    <ProvedorToast>
      <div className={`min-h-dvh ${fonteUi.variable}`} data-painel data-tema={await lerTema()}>
        <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 pt-6 pb-32">{children}</main>
        <RastreioUso />
        {/* conversão do cadastro para os pixels (§98): uma vez, só com os cookies aceitos */}
        <ConversaoCadastro ids={idsPixels()} />
      </div>
    </ProvedorToast>
  );
}
