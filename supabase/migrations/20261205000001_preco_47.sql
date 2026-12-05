-- Preço novo (dezembro de 2026): o Orkestra passa a custar R$ 47 por mês (R$ 470 no anual,
-- 10 mensalidades) e o Profissional fica sendo o único plano à venda.
--
-- Aditivo (expandir → contrair): só dados, nenhuma coluna muda.
-- - Profissional: 24700/247000 → 4700/47000. Vale para assinaturas NOVAS (e para quem muda de
--   plano); assinatura já criada no Asaas mantém o valor dela até ser alterada.
-- - Essencial sai de venda (ativo = false): some da landing (publico.planos_vitrine) e da tela
--   Plano; assinar e mudar já recusam plano inativo. Nada é apagado: quem assina o Essencial
--   continua com ele e os limites (_plano_vigente) continuam lendo a linha.
-- - Cupom ativo que zeraria o preço novo deixa de valer (a assinatura sairia de R$ 0).

update public.planos
   set preco_mensal_centavos = 4700,
       preco_anual_centavos  = 47000
 where codigo = 'profissional';

update public.planos set ativo = false where codigo = 'essencial';

update public.cupons c
   set ativo = false
  from public.planos p
 where p.codigo = c.plano_codigo
   and c.ativo
   and c.desconto_centavos >= case c.ciclo when 'anual' then p.preco_anual_centavos
                                           else p.preco_mensal_centavos end;
