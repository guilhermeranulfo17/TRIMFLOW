import { TituloPagina } from '@/components/app/titulo-pagina';
import { AbasUrl } from '@/components/app/abas-url';
import { Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/app/empty-state';
import { CartaoSolucao } from '@/components/app/solucoes/cartao';
import { ehMinha } from '@/domain/modulos';
import { exigirPerfil } from '@/server/auth/guards';
import { carregarSolucoes } from '@/server/modulos/carregar';

export const metadata: Metadata = { title: 'Nossas soluções' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Nossas soluções: o catálogo dos módulos adicionais e os contratados pela empresa. */
export default async function SolucoesPage({ searchParams }: Props) {
  const usuario = await exigirPerfil('dono', 'vendedor');
  const minhas = (await searchParams).aba === 'minhas';
  const t = await carregarSolucoes(usuario);
  const lista = minhas ? t.solucoes.filter((s) => ehMinha(s.situacao)) : t.solucoes;
  const abas = [
    ['todas', 'Todas as soluções', '/app/solucoes'],
    ['minhas', 'Minhas soluções', '/app/solucoes?aba=minhas'],
  ] as const;

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <TituloPagina
        className="mb-0"
        descricao={
          <>
            Escolha as soluções que ajudam na sua rotina. Cada uma é cobrada à parte da assinatura e
            não muda o seu plano.
            {!t.podeContratar && ' Só o dono do buffet contrata e cancela.'}
          </>
        }
      >
        Mais possibilidades para o seu buffet
      </TituloPagina>

      <AbasUrl
        rotulo="Filtrar soluções"
        abas={abas.map(([chave, rotulo, href]) => ({
          chave,
          href,
          rotulo,
          ativo: (chave === 'minhas') === minhas,
          testid: `aba-${chave}`,
        }))}
      />

      {lista.length === 0 ? (
        <EmptyState icone={Sparkles} titulo="Nenhuma solução contratada">
          Veja em{' '}
          <Link href="/app/solucoes" className="text-primary-texto font-medium underline">
            Todas as soluções
          </Link>{' '}
          o que cada uma faz e quanto custa.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="lista-solucoes">
          {lista.map((s) => (
            <CartaoSolucao key={s.codigo} s={s} podeContratar={t.podeContratar} />
          ))}
        </ul>
      )}
    </div>
  );
}
