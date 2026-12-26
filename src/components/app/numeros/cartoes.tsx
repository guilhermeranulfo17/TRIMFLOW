import { cn } from '@/lib/utils';
import { FaixaIndicadores, Indicador } from '@/components/app/indicadores';
import { formatBRL } from '@/domain/money';
import { formatarMinutos, variacaoBp, type Resumo } from '@/domain/numeros';
import { formatBp } from '@/domain/percent';
import { Variacao } from './comum';

type Cartao = {
  titulo: string;
  valor: string;
  variacao: number | null | 'agora';
  dica?: string;
  testid: string;
};

function Cartoes({ cartoes }: { cartoes: Cartao[] }) {
  return (
    <FaixaIndicadores
      className={cn(
        cartoes.length === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3',
      )}
      data-testid="cartoes-numeros"
    >
      {cartoes.map((c) => (
        <Indicador
          key={c.titulo}
          rotulo={c.titulo}
          data-testid={c.testid}
          valorTestid={`${c.testid}-valor`}
          apoio={c.variacao === 'agora' ? c.dica : <Variacao bp={c.variacao} />}
        >
          {c.valor}
        </Indicador>
      ))}
    </FaixaIndicadores>
  );
}

/** Dono: Reservas, Valor reservado, Conversão e Em aberto. */
export function CartoesDono({ atual, anterior }: { atual: Resumo; anterior: Resumo }) {
  return (
    <Cartoes
      cartoes={[
        {
          titulo: 'Reservas',
          valor: String(atual.reservas),
          variacao: variacaoBp(atual.reservas, anterior.reservas),
          testid: 'cartao-reservas',
        },
        {
          titulo: 'Valor reservado',
          valor: formatBRL(atual.valorReservadoCentavos),
          variacao: variacaoBp(atual.valorReservadoCentavos, anterior.valorReservadoCentavos),
          testid: 'cartao-valor',
        },
        {
          titulo: 'Conversão',
          valor: atual.conversaoBp === null ? '—' : formatBp(atual.conversaoBp),
          variacao:
            atual.conversaoBp === null || anterior.conversaoBp === null
              ? null
              : atual.conversaoBp - anterior.conversaoBp,
          testid: 'cartao-conversao',
        },
        {
          titulo: 'Em aberto',
          valor: formatBRL(atual.emAbertoCentavos),
          variacao: 'agora',
          dica: 'propostas em negociação hoje',
          testid: 'cartao-aberto',
        },
      ]}
    />
  );
}

/** Vendedor: os leads dele, as reservas dele e o tempo até a primeira ação. */
export function CartoesVendedor({
  atual,
  anterior,
  medianaMin,
}: {
  atual: Resumo;
  anterior: Resumo;
  medianaMin: number | null;
}) {
  return (
    <Cartoes
      cartoes={[
        {
          titulo: 'Seus leads',
          valor: String(atual.leads),
          variacao: variacaoBp(atual.leads, anterior.leads),
          testid: 'cartao-leads',
        },
        {
          titulo: 'Suas reservas',
          valor: String(atual.reservas),
          variacao: variacaoBp(atual.reservas, anterior.reservas),
          testid: 'cartao-reservas',
        },
        {
          titulo: 'Tempo até a 1ª ação',
          valor: formatarMinutos(medianaMin),
          variacao: 'agora',
          dica: 'mediana no período',
          testid: 'cartao-tempo',
        },
      ]}
    />
  );
}
