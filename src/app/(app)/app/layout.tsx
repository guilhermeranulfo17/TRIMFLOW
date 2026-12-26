import { RastreioUso } from '@/components/app/rastreio-uso';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AppHeader } from '@/components/app/app-header';
import { SinoAvisos } from '@/components/app/avisos/sino';
import { BottomNav } from '@/components/app/bottom-nav';
import { BotaoOrcamento } from '@/components/app/botao-orcamento';
import {
  BottomNavComBadges,
  FaixasDoPainel,
  SidebarComBadges,
  SinoComContagem,
} from '@/components/app/casca-contexto';
import { Sidebar } from '@/components/app/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ProvedorToast } from '@/components/app/toast';
import { FaixaDemo } from '@/components/app/plano/faixa-demo';
import { FaixaExclusao } from '@/components/app/plano/faixa-exclusao';
import { FaixaSuporte } from '@/components/app/plano/faixa-suporte';
import { precisaAceitarTermos } from '@/domain/legal/versao';
import { fonteUi } from '@/lib/fontes';
import { exigirSessao } from '@/server/auth/sessao';
import { lerTema } from '@/server/tema/ler';
import { lerMenuRecolhido } from '@/server/tema/menu';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // só a identidade bloqueia (redirect); badges, sino e faixas chegam por Suspense
  const [usuario, tema, menuRecolhido] = await Promise.all([
    exigirSessao(),
    lerTema(),
    lerMenuRecolhido(),
  ]);
  // Termos e Privacidade novos: o dono aceita antes de usar (não no modo suporte)
  if (precisaAceitarTermos(usuario.perfil, usuario.termosVersao) && !usuario.suporte) {
    redirect('/app/aceite');
  }

  return (
    <TooltipProvider delayDuration={150}>
      <ProvedorToast>
        {/* data-painel + data-tema escolhem os tokens do painel (globals.css, ARQUITETURA §59) */}
        <div className={`flex min-h-dvh ${fonteUi.variable}`} data-painel data-tema={tema}>
          <Suspense
            fallback={<Sidebar dono={usuario.perfil === 'dono'} recolhido={menuRecolhido} />}
          >
            <SidebarComBadges usuario={usuario} recolhido={menuRecolhido} />
          </Suspense>
          <div className="flex min-w-0 flex-1 flex-col">
            {usuario.suporte && (
              <FaixaSuporte buffet={usuario.empresa.nome} admin={usuario.suporte.admin} />
            )}
            {usuario.empresa.demo && <FaixaDemo />}
            {usuario.empresa.exclusaoAgendadaPara && (
              <FaixaExclusao
                quando={usuario.empresa.exclusaoAgendadaPara}
                fuso={usuario.empresa.fuso}
              />
            )}
            <Suspense fallback={null}>
              <FaixasDoPainel usuario={usuario} />
            </Suspense>
            <AppHeader
              nomeBuffet={usuario.empresa.nome}
              sino={
                <Suspense fallback={<SinoAvisos inicial={0} />}>
                  <SinoComContagem usuario={usuario} />
                </Suspense>
              }
              usuario={{ nome: usuario.nome, email: usuario.email, perfil: usuario.perfil, tema }}
            />
            {/* mesma borda esquerda e mesmo topo em todas as telas */}
            <main className="flex-1 px-4 pt-5 pb-36 md:px-8 md:pt-7 md:pb-16">
              <div className="mx-auto w-full max-w-[1200px]">{children}</div>
            </main>
          </div>
        </div>
        <BotaoOrcamento lugar="flutuante" />
        <RastreioUso />
        <Suspense fallback={<BottomNav dono={usuario.perfil === 'dono'} />}>
          <BottomNavComBadges usuario={usuario} />
        </Suspense>
      </ProvedorToast>
    </TooltipProvider>
  );
}
