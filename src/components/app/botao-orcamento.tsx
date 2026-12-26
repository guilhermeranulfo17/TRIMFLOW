'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { mostraBotaoOrcamento } from './botao-orcamento-rotas';

/**
 * Ação primária do painel: "+ Orçamento" (orçamento interno), só nas telas comerciais
 * (`mostraBotaoOrcamento`). No computador fica no cabeçalho, sem cobrir conteúdo; no celular,
 * flutua ao alcance do polegar.
 */
export function BotaoOrcamento({ lugar }: { lugar: 'cabecalho' | 'flutuante' }) {
  const caminho = usePathname();
  if (!mostraBotaoOrcamento(caminho)) return null;
  const link = (
    <Link href="/app/orcamentos/novo" aria-label="Novo orçamento">
      <Plus aria-hidden />
      Orçamento
    </Link>
  );
  if (lugar === 'cabecalho') {
    return (
      <Button asChild className="mr-2 max-md:hidden">
        {link}
      </Button>
    );
  }
  return (
    <div className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 md:hidden">
      <Button asChild size="lg" className="shadow-lg shadow-black/30">
        {link}
      </Button>
    </div>
  );
}
