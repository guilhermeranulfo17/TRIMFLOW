'use client';

import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAvisoAlteracoes } from '../use-aviso-alteracoes';

/**
 * Uma seção de configuração com o próprio botão Salvar (nunca um botão global).
 * Em modo leitura (vendedor), os campos ficam desabilitados e o botão some.
 */
export function Secao({
  titulo,
  descricao,
  onSubmit,
  salvando = false,
  sujo = false,
  somenteLeitura = false,
  textoBotao = 'Salvar',
  perigo = false,
  acoesExtras,
  children,
  id,
}: {
  titulo: string;
  descricao?: string;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  salvando?: boolean;
  sujo?: boolean;
  somenteLeitura?: boolean;
  textoBotao?: string;
  /** ação sem volta (excluir): botão em vermelho */
  perigo?: boolean;
  acoesExtras?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  useAvisoAlteracoes(sujo && !somenteLeitura);
  const conteudo = (
    <fieldset disabled={somenteLeitura || salvando} className="min-w-0 space-y-4">
      {children}
    </fieldset>
  );
  return (
    <Card id={id} className="gap-0 py-0">
      <CardHeader className="pt-5 pb-4">
        <CardTitle>
          <h2 className="text-sm font-semibold">{titulo}</h2>
        </CardTitle>
        {descricao && <CardDescription>{descricao}</CardDescription>}
      </CardHeader>
      <CardContent className="pb-5">
        {onSubmit ? (
          <form onSubmit={onSubmit} noValidate className="space-y-5">
            {conteudo}
            {!somenteLeitura && (
              <div className="-mx-5 -mb-5 flex flex-wrap items-center justify-end gap-3 border-t px-5 py-3">
                {sujo && (
                  <span className="text-alerta mr-auto text-xs font-medium">
                    Alterações não salvas
                  </span>
                )}
                {acoesExtras}
                <Button
                  type="submit"
                  variant={perigo ? 'destructive' : 'default'}
                  disabled={salvando}
                  className="min-w-28"
                >
                  {salvando && <Loader2 className="animate-spin" aria-hidden />}
                  {salvando ? 'Salvando…' : textoBotao}
                </Button>
              </div>
            )}
          </form>
        ) : (
          conteudo
        )}
      </CardContent>
    </Card>
  );
}
