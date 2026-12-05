-- Seed LOCAL da gravação do comercial: "Buffet Villa Aurora". Dados 100% fictícios.
-- Só para o banco local (Supabase CLI). Nunca rode em produção.
--
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 \
--     -f comercial/seed-villa-aurora.sql
--
-- Recriável: apaga a Villa Aurora inteira (ids fixos) e monta de novo, então a gravação sempre
-- começa do mesmo estado (sem a Ana Souza, que nasce na tela "Novo orçamento").
--
-- Contas (senha de todas: aurora12345)
--   helena@villaaurora.local  Helena Castro  dono
--   carla@villaaurora.local   Carla Nunes    vendedor
--   rafa@villaaurora.local    Rafa Lopes     vendedor
--   bruno@villaaurora.local   Bruno Alves    vendedor
--
-- Mesma lógica do public.demo_popular (migration 20261014000003): visitas ao link por origem,
-- leads espalhados em 60 dias com orçamento congelado, perdas, pedidos, reservas e tarefas, mais
-- os leads da história do comercial (Júlia, Formatura Medicina, Theo, Família Silva, Agro Sul).

\set ON_ERROR_STOP 1

begin;

-- ---------------------------------------------------------------------------------------------
-- 0. Apaga a Villa Aurora anterior (mesma ordem do demo_recriar)
-- ---------------------------------------------------------------------------------------------
do $$
declare
  va constant uuid := 'a0a0a0a0-0000-4000-8000-00000000a0a0';
begin
  perform set_config('orkestra.permitir_escrita', '1', true);
  delete from public.cobranca_eventos where empresa_id = va;
  delete from public.cobrancas where empresa_id = va;
  delete from public.assinaturas where empresa_id = va;
  delete from public.usuarios where empresa_id = va;
  delete from public.empresas where id = va;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 1. Empresa e equipe
-- ---------------------------------------------------------------------------------------------
insert into public.empresas (
  id, nome, slug, segmento, whatsapp_e164, email, cidade, uf, bairro, plano, isenta,
  sobre, slogan, diferenciais, onboarding_passo, onboarding_iniciado_em, onboarding_concluido_em,
  link_testado_em, link_na_bio_em, criado_em
) values (
  'a0a0a0a0-0000-4000-8000-00000000a0a0', 'Buffet Villa Aurora', 'villa-aurora', 'eventos',
  '+5531900000000', 'contato@villaaurora.local', 'Belo Horizonte', 'MG', 'Pampulha', 'trial', false,
  'Casamentos, 15 anos, formaturas e confraternizações num salão com jardim. Dados fictícios.',
  'Cada festa com a sua história',
  array['Salão com jardim', 'Cozinha própria', 'Estacionamento', 'Acessibilidade'],
  5, now() - interval '61 days', now() - interval '61 days' + interval '12 minutes',
  now() - interval '60 days', now() - interval '60 days', now() - interval '61 days'
);

with novos (id, email, nome) as (
  values
    ('a0a0a0a0-0000-4000-8000-0000000000d0'::uuid, 'helena@villaaurora.local', 'Helena Castro'),
    ('a0a0a0a0-0000-4000-8000-0000000000c1'::uuid, 'carla@villaaurora.local', 'Carla Nunes'),
    ('a0a0a0a0-0000-4000-8000-0000000000c2'::uuid, 'rafa@villaaurora.local', 'Rafa Lopes'),
    ('a0a0a0a0-0000-4000-8000-0000000000c3'::uuid, 'bruno@villaaurora.local', 'Bruno Alves')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', n.id, 'authenticated', 'authenticated', n.email,
  extensions.crypt('aurora12345', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb, jsonb_build_object('nome', n.nome),
  now(), now(), '', '', '', ''
from novos n
on conflict (id) do nothing;

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id, u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%@villaaurora.local'
on conflict do nothing;

insert into public.usuarios (id, empresa_id, nome, email, whatsapp_e164, perfil, limite_desconto_pct,
  termos_versao, termos_aceitos_em)
select x.id::uuid, 'a0a0a0a0-0000-4000-8000-00000000a0a0', x.nome, x.email, x.zap, x.perfil::public.perfil_usuario,
  x.lim, '2026-10-05' /* VERSAO_DOCUMENTOS */, now()
from (values
  ('a0a0a0a0-0000-4000-8000-0000000000d0', 'Helena Castro', 'helena@villaaurora.local', '+5531900000001', 'dono', 100),
  ('a0a0a0a0-0000-4000-8000-0000000000c1', 'Carla Nunes', 'carla@villaaurora.local', '+5531900000002', 'vendedor', 5),
  ('a0a0a0a0-0000-4000-8000-0000000000c2', 'Rafa Lopes', 'rafa@villaaurora.local', '+5531900000003', 'vendedor', 5),
  ('a0a0a0a0-0000-4000-8000-0000000000c3', 'Bruno Alves', 'bruno@villaaurora.local', '+5531900000004', 'vendedor', 5)
) x(id, nome, email, zap, perfil, lim);

-- Profissional mensal ativo (até 5 usuários), sem faixa de teste no painel
insert into public.empresas_cobranca (empresa_id, nome, documento, email, asaas_cliente_id)
values ('a0a0a0a0-0000-4000-8000-00000000a0a0', 'Helena Castro', '52998224725',
        'helena@villaaurora.local', 'cus_local_villa');
insert into public.assinaturas (id, empresa_id, asaas_assinatura_id, plano_codigo, ciclo,
  valor_centavos, status, criada_em)
values ('a0a0a0a0-0000-4000-8000-0000000005e0', 'a0a0a0a0-0000-4000-8000-00000000a0a0',
        'sub_local_villa', 'profissional', 'mensal', 24700, 'ativa', now() - interval '50 days');
insert into public.cobrancas (empresa_id, assinatura_id, asaas_cobranca_id, valor_centavos,
  vencimento, status, forma, link_fatura, pago_em)
select 'a0a0a0a0-0000-4000-8000-00000000a0a0', 'a0a0a0a0-0000-4000-8000-0000000005e0',
  c.asaas, 24700, current_date + c.dias, c.status, c.forma, 'https://sandbox.asaas.com/i/' || c.asaas,
  case when c.status = 'recebida' then (current_date + c.dias)::timestamptz end
from (values ('pay_local_villa_1', -40, 'recebida', 'PIX'),
             ('pay_local_villa_2', -10, 'recebida', 'PIX'),
             ('pay_local_villa_3', 20, 'pendente', 'UNDEFINED')) c(asaas, dias, status, forma);
select public._recalcular_assinatura('a0a0a0a0-0000-4000-8000-0000000005e0');

-- ---------------------------------------------------------------------------------------------
-- 2. Catálogo (espaço de eventos). Preços digitados pelo dono (confirmados).
--    Clássico R$ 123 por pessoa: 150 convidados = R$ 18.450,00.
-- ---------------------------------------------------------------------------------------------
do $$
declare
  va constant uuid := 'a0a0a0a0-0000-4000-8000-00000000a0a0';
  p_classico uuid;
  p_especial uuid;
  p_gala uuid;
begin
  insert into public.tipos_evento (empresa_id, nome, icone, ordem, texto_abertura) values
    (va, 'Casamento', 'heart', 0, 'Olá, {nome}! Preparamos a proposta do casamento no dia {data}, para {convidados} convidados. Vai ser um prazer receber vocês no {buffet}.'),
    (va, '15 anos', 'sparkles', 1, 'Olá, {nome}! Aqui está a proposta da festa de 15 anos no dia {data}, para {convidados} convidados.'),
    (va, 'Formatura', 'graduation-cap', 2, 'Olá, {nome}! Segue a proposta da formatura no dia {data}, para {convidados} convidados.'),
    (va, 'Aniversário', 'cake', 3, 'Olá, {nome}! Segue a proposta do aniversário no dia {data}, para {convidados} convidados.'),
    (va, 'Bodas', 'gem', 4, 'Olá, {nome}! Segue a proposta das bodas no dia {data}, para {convidados} convidados.'),
    (va, 'Confraternização', 'briefcase', 5, 'Olá, {nome}! Segue a proposta da confraternização no dia {data}, para {convidados} convidados.');

  insert into public.espacos (empresa_id, nome, capacidade_max, no_local_do_cliente, ordem)
    values (va, 'Salão Aurora', 320, false, 0);

  insert into public.turnos (empresa_id, nome, hora_inicio, duracao_min, dias_semana, ordem) values
    (va, 'Noite', '20:00', 300, '{0,1,2,3,4,5,6}', 0);

  insert into public.faixas_idade (empresa_id, rotulo, idade_min, idade_max, fator_bp, ordem) values
    (va, '0 a 5 anos', 0, 5, 0, 0),
    (va, '6 a 10 anos', 6, 10, 5000, 1),
    (va, '11 anos ou mais', 11, null, 10000, 2);

  insert into public.pacotes (empresa_id, nome, subtitulo, descricao, destaque, modelo_preco,
      preco_pessoa_centavos, min_convidados, max_convidados, duracao_inclusa_min,
      valor_hora_extra_centavos, ordem, preco_confirmado_em)
    values (va, 'Clássico', 'Jantar completo',
      'Entrada, dois pratos principais, sobremesa e bebidas não alcoólicas.', true, 'por_pessoa',
      12300, 10, 320, 300, 120000, 0, now() - interval '60 days')
    returning id into p_classico;
  insert into public.pacotes (empresa_id, nome, subtitulo, descricao, destaque, modelo_preco,
      preco_pessoa_centavos, min_convidados, max_convidados, duracao_inclusa_min,
      valor_hora_extra_centavos, ordem, preco_confirmado_em)
    values (va, 'Especial', 'Coquetel e jantar',
      'Coquetel de recepção, jantar, mesa de frutas e bebidas não alcoólicas.', false, 'por_pessoa',
      16500, 10, 320, 300, 150000, 1, now() - interval '60 days')
    returning id into p_especial;
  insert into public.pacotes (empresa_id, nome, subtitulo, descricao, destaque, modelo_preco,
      preco_pessoa_centavos, min_convidados, max_convidados, duracao_inclusa_min,
      valor_hora_extra_centavos, ordem, preco_confirmado_em)
    values (va, 'Gala', 'Jantar empratado',
      'Coquetel volante, jantar empratado, mesa de doces finos e ilha de café.', false, 'por_pessoa',
      23000, 10, 320, 300, 200000, 2, now() - interval '60 days')
    returning id into p_gala;

  insert into public.secoes_cardapio (empresa_id, pacote_id, nome, itens, ordem) values
    (va, p_classico, 'Entrada', '{"Salada caprese","Canapés variados"}', 0),
    (va, p_classico, 'Prato principal', '{"Filé ao molho madeira","Risoto de cogumelos"}', 1),
    (va, p_classico, 'Sobremesa', '{"Pudim de leite","Mousse de maracujá"}', 2),
    (va, p_classico, 'Bebidas', '{"Refrigerantes","Sucos naturais","Água com e sem gás"}', 3),
    (va, p_especial, 'Coquetel', '{"Mini acarajé","Camarão empanado","Bruschetta"}', 0),
    (va, p_especial, 'Prato principal', '{"Medalhão ao molho de vinho","Arroz com amêndoas"}', 1),
    (va, p_especial, 'Sobremesa', '{"Petit gâteau","Mesa de frutas"}', 2),
    (va, p_especial, 'Bebidas', '{"Refrigerantes","Sucos naturais","Água com e sem gás"}', 3),
    (va, p_gala, 'Coquetel volante', '{"Tartare de salmão","Mini quiche","Polenta crocante"}', 0),
    (va, p_gala, 'Jantar empratado', '{"Filé ao molho de vinho tinto","Purê trufado"}', 1),
    (va, p_gala, 'Doces', '{"Mesa de doces finos","Bem-casados"}', 2),
    (va, p_gala, 'Ilha de café', '{"Café espresso","Chás","Petit fours"}', 3);

  insert into public.opcionais (empresa_id, nome, descricao, cobranca, preco_centavos, qtd_min, qtd_max, ordem, preco_confirmado_em) values
    (va, 'Bar de drinks', 'Bartender e drinks clássicos durante a festa.', 'por_pessoa', 3500, 1, 1, 0, now() - interval '60 days'),
    (va, 'Mesa de doces finos', 'Mesa com doces finos e bem-casados.', 'fixo', 180000, 1, 1, 1, now() - interval '60 days'),
    (va, 'Hora extra de bar', 'Bar aberto por mais tempo depois do horário do pacote.', 'por_hora', 60000, 1, 3, 2, now() - interval '60 days');

  update public.regras_comerciais set
    validade_dias = 15, prazo_pre_reserva_horas = 48, antecedencia_min_dias = 3, sinal_bp = 3000,
    parcelas_max = 3, prazo_ultima_parcela_dias = 7, formas_pagamento = '{"Pix","Cartão de crédito"}',
    condicoes_texto = 'Sinal de 30% para reservar a data. Saldo parcelado, com a última parcela até 7 dias antes da festa.',
    nao_incluso_texto = 'Bebidas alcoólicas, decoração personalizada e itens que não estão no pacote.',
    cancelamento_texto = 'Cancelamento com mais de 30 dias de antecedência: devolução de 50% do sinal. Com menos de 30 dias, o sinal não é devolvido.',
    alteracao_convidados_texto = 'O número de convidados pode ser ajustado até 10 dias antes da festa.',
    modo_exibicao_preco = 'exato', ajuste_incide = 'pacote', deslocamento_modelo = 'nenhum',
    deslocamento_km_gratis = 0, deslocamento_valor_km_centavos = 0
  where empresa_id = va;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. Leads, orçamentos, reservas, tarefas e avisos
-- ---------------------------------------------------------------------------------------------

/** Orçamento congelado (mesmo formato do demo_popular), pacote por pessoa. */
create or replace function pg_temp.va_orcamento(
  p_lead uuid, p_numero integer, p_status text, p_tipo text, p_pacote text, p_adultos integer,
  p_data date, p_nome text, p_criado timestamptz, p_origem text
) returns uuid language plpgsql as $f$
declare
  va constant uuid := 'a0a0a0a0-0000-4000-8000-00000000a0a0';
  v_tipo uuid; v_pac uuid; v_preco integer; v_total integer; v_turno uuid; v_espaco uuid; v_orc uuid;
begin
  select id into v_tipo from public.tipos_evento where empresa_id = va and nome = p_tipo;
  select id, preco_pessoa_centavos into v_pac, v_preco from public.pacotes where empresa_id = va and nome = p_pacote;
  select id into v_turno from public.turnos where empresa_id = va limit 1;
  select id into v_espaco from public.espacos where empresa_id = va limit 1;
  v_total := v_preco * p_adultos;
  insert into public.orcamentos (empresa_id, lead_id, numero, token, status, canal, origem, rascunho,
    passo_atual, resultado, total_centavos, validade_ate, tipo_evento_id, data, turno_id, espaco_id,
    convidados, pacote_id, conteudo, enviado_em, visualizado_em, aberturas, ultima_abertura_em,
    aceito_em, criado_em)
  values (va, p_lead, p_numero, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    p_status::public.status_orcamento,
    (case when p_origem = 'interno' then 'interno' else 'publico' end)::public.canal_orcamento, p_origem::public.origem_lead,
    jsonb_build_object('tipoEventoId', v_tipo, 'turnoId', v_turno, 'adultos', p_adultos,
      'criancas', '[]'::jsonb, 'opcionais', '[]'::jsonb, 'horasExtras', 0, 'pacoteId', v_pac,
      'data', p_data::text),
    6,
    jsonb_build_object('versaoMotor', 1, 'ok', true, 'erros', '[]'::jsonb, 'avisos', '[]'::jsonb,
      'convidadosEquivalentes', p_adultos, 'pessoasFisicas', p_adultos,
      'linhas', jsonb_build_array(jsonb_build_object('tipo', 'pacote', 'descricao', 'Pacote ' || p_pacote,
        'quantidade', p_adultos, 'valorUnitarioCentavos', v_preco, 'subtotalCentavos', v_total,
        'detalhe', p_adultos || ' convidados equivalentes')),
      'subtotalCentavos', v_total, 'descontoCentavos', 0, 'totalCentavos', v_total,
      'porConvidadoCentavos', v_preco, 'sinalCentavos', v_total * 3 / 10,
      'saldoCentavos', v_total - v_total * 3 / 10, 'parcelas', '[]'::jsonb),
    v_total, greatest((p_criado + interval '15 days')::date, current_date + 3), v_tipo, p_data, v_turno,
    v_espaco, p_adultos, v_pac, public._demo_conteudo(va, p_pacote, p_adultos, p_nome, p_data, v_tipo),
    p_criado + interval '20 minutes',
    case when p_status in ('visualizado', 'aceito') then p_criado + interval '2 hours' end,
    case when p_status in ('visualizado', 'aceito') then 2 else 0 end,
    case when p_status in ('visualizado', 'aceito') then p_criado + interval '1 day' end,
    case when p_status = 'aceito' then p_criado + interval '1 day' end,
    p_criado + interval '10 minutes')
  returning id into v_orc;
  insert into public.orcamento_itens (empresa_id, orcamento_id, ordem, tipo, descricao, quantidade,
    valor_unitario_centavos, subtotal_centavos, detalhe)
  values (va, v_orc, 0, 'pacote', 'Pacote ' || p_pacote, p_adultos, v_preco, v_total,
    p_adultos || ' convidados equivalentes');
  return v_orc;
end;
$f$;

/** Reserva (confirmada ou pré-reserva) no único turno, com o intervalo da agenda. */
create or replace function pg_temp.va_reserva(
  p_lead uuid, p_orc uuid, p_tipo_reserva text, p_data date, p_nome text, p_zap text, p_tipo text,
  p_adultos integer, p_total integer, p_criado timestamptz, p_por uuid
) returns void language plpgsql as $f$
declare
  va constant uuid := 'a0a0a0a0-0000-4000-8000-00000000a0a0';
begin
  insert into public.reservas (empresa_id, espaco_id, turno_id, data, inicio, fim, tipo, status, expira_em,
    origem, cliente_nome, cliente_whatsapp_e164, tipo_evento_id, convidados, valor_total_centavos,
    sinal_centavos, sinal_pago_em, lead_id, orcamento_id, criado_em, confirmada_em, confirmada_por)
  select va, (select id from public.espacos where empresa_id = va limit 1), t.id, p_data, iv.inicio, iv.fim,
    p_tipo_reserva::public.tipo_reserva, 'ativa',
    case when p_tipo_reserva = 'pre_reserva' then now() + interval '30 hours' end,
    'orcamento', p_nome, p_zap, (select id from public.tipos_evento where empresa_id = va and nome = p_tipo),
    p_adultos, p_total,
    case when p_tipo_reserva = 'confirmada' then p_total * 3 / 10 end,
    case when p_tipo_reserva = 'confirmada' then (p_criado + interval '3 days')::date end,
    p_lead, p_orc, p_criado + interval '1 day',
    case when p_tipo_reserva = 'confirmada' then p_criado + interval '3 days' end,
    case when p_tipo_reserva = 'confirmada' then p_por end
  from public.turnos t
  cross join lateral public._agenda_intervalo(p_data, t.hora_inicio, t.duracao_min,
    'America/Sao_Paulo', (select intervalo_entre_eventos_min from public.regras_comerciais where empresa_id = va)) iv
  where t.empresa_id = va;
end;
$f$;

do $$
declare
  va constant uuid := 'a0a0a0a0-0000-4000-8000-00000000a0a0';
  dono constant uuid := 'a0a0a0a0-0000-4000-8000-0000000000d0';
  equipe constant uuid[] := array['a0a0a0a0-0000-4000-8000-0000000000d0', 'a0a0a0a0-0000-4000-8000-0000000000c1',
    'a0a0a0a0-0000-4000-8000-0000000000c2', 'a0a0a0a0-0000-4000-8000-0000000000c3']::uuid[];
  origens constant public.origem_lead[] :=
    array['instagram', 'instagram', 'whatsapp', 'google', 'qrcode', 'link_direto', 'indicacao', 'instagram']::public.origem_lead[];
  motivos constant public.motivo_perda[] :=
    array['preco', 'preco', 'data_indisponivel', 'concorrente', 'sem_resposta', 'desistiu', 'fora_da_area']::public.motivo_perda[];
  tipos   constant text[] := array['Casamento', '15 anos', 'Aniversário', 'Formatura', 'Confraternização', 'Bodas'];
  pacotes_ constant text[] := array['Clássico', 'Especial', 'Gala'];
  nomes   constant text[] := array['Beatriz', 'Caio', 'Débora', 'Eduardo', 'Fernanda', 'Gustavo', 'Isabela', 'Leonardo', 'Marina', 'Paulo'];
  sobren  constant text[] := array['Ribeiro', 'Teixeira', 'Barros', 'Moura', 'Cardoso', 'Freitas', 'Campos'];
  consent constant text := 'Autorizo o buffet a usar meu nome e WhatsApp para enviar este orçamento.';
  v_lead uuid; v_orc uuid; v_numero integer := 0; v_criado timestamptz; v_status public.status_lead;
  v_nome text; v_tipo text; v_pacote text; v_adultos integer; v_data date; v_resp uuid; v_zap text;
  v_sessao uuid; i integer; d integer; s integer;
begin
  perform set_config('orkestra.permitir_escrita', '1', true);

  -- visitas ao link: 60 dias, várias origens (Números)
  for d in 0..59 loop
    for s in 1..(5 + (d * 7) % 8) loop
      v_sessao := gen_random_uuid();
      v_criado := now() - d * interval '1 day' - (s * 47 % 600) * interval '1 minute';
      insert into public.funil_eventos (empresa_id, sessao, passo, evento, origem, criado_em)
      values (va, v_sessao, 0, 'pagina_vista', origens[1 + (d + s) % 8], v_criado);
      if (d + s) % 10 < 4 then
        insert into public.funil_eventos (empresa_id, sessao, passo, evento, origem, criado_em)
        values (va, v_sessao, 1, 'passo_concluido', origens[1 + (d + s) % 8], v_criado + interval '1 minute'),
               (va, v_sessao, 2, 'passo_visto', origens[1 + (d + s) % 8], v_criado + interval '1 minute');
      end if;
    end loop;
  end loop;

  -- 40 leads espalhados em 60 dias (lógica do demo_popular), festas a partir de janeiro
  for i in 1..40 loop
    v_criado := now() - ((i * 37) % 58 + 3) * interval '1 day' - (i * 13 % 600) * interval '1 minute';
    v_status := case
      when i % 7 = 0 then 'reservado'
      when i % 7 in (1, 5) then 'perdido'
      when i % 7 = 3 then 'abandonou'
      when i % 7 = 4 then 'frio'
      else 'em_andamento' end;
    v_nome := nomes[1 + i % 10] || ' ' || sobren[1 + i % 7];
    v_tipo := tipos[1 + i % 6];
    v_pacote := pacotes_[1 + i % 3];
    v_adultos := 80 + (i * 17) % 180;
    v_data := (date '2027-01-08' + (i * 5) % 70)::date;
    v_resp := equipe[1 + i % 4];
    v_zap := '+5531900' || lpad((100 + i)::text, 6, '0');

    insert into public.leads (empresa_id, nome, whatsapp_e164, origem, status, temperatura, ultimo_passo,
      responsavel_id, criado_em, ultima_atividade_em, perdido_em, motivo_perda_codigo, status_antes_de_perder,
      primeiro_contato_em, consentimento_em, consentimento_versao, consentimento_texto)
    values (va, v_nome, v_zap,
      case when i % 11 = 0 then 'interno' else origens[1 + i % 8] end, v_status,
      (case when i % 5 = 0 then 'quente' when i % 3 = 0 then 'morno' else 'frio' end)::public.temperatura_lead,
      case when i % 4 = 0 then 3 else 6 end,
      v_resp, v_criado, v_criado + interval '1 day',
      case when v_status = 'perdido' then v_criado + ((i % 9) + 2) * interval '1 day' end,
      case when v_status = 'perdido' then motivos[1 + i % 7] end,
      case when v_status = 'perdido' then 'em_andamento'::public.status_lead end,
      case when i % 4 <> 3 then v_criado + ((i * 17) % 300 + 5) * interval '1 minute' end,
      v_criado, 'local', consent)
    returning id into v_lead;

    insert into public.atividades (empresa_id, lead_id, tipo, dados, autor, criado_em)
    values (va, v_lead, 'lead_criado', jsonb_build_object('origem', origens[1 + i % 8]), 'cliente', v_criado);

    v_orc := null;
    if i % 4 <> 0 and v_status <> 'abandonou' then
      v_numero := v_numero + 1;
      v_orc := pg_temp.va_orcamento(v_lead, v_numero,
        case when v_status = 'reservado' then 'aceito' else 'visualizado' end,
        v_tipo, v_pacote, v_adultos, v_data, v_nome, v_criado,
        case when i % 11 = 0 then 'interno' else origens[1 + i % 8]::text end);
      insert into public.atividades (empresa_id, lead_id, orcamento_id, tipo, dados, autor, criado_em)
      values (va, v_lead, v_orc, 'orcamento_concluido',
        jsonb_build_object('numero', v_numero, 'data', v_data), 'cliente', v_criado + interval '20 minutes');
    end if;

    if i % 3 <> 2 and i % 4 <> 3 then
      insert into public.atividades (empresa_id, lead_id, tipo, autor, usuario_id, criado_em, dados)
      values (va, v_lead, 'contato_registrado', 'usuario', v_resp,
        v_criado + interval '30 minutes' + ((i * 23) % 240 + 4) * interval '1 minute',
        jsonb_build_object('canal', 'whatsapp'));
    end if;

    if v_status = 'perdido' then
      insert into public.atividades (empresa_id, lead_id, tipo, autor, usuario_id, criado_em, dados)
      values (va, v_lead, 'perdido', 'usuario', v_resp,
        v_criado + ((i % 9) + 2) * interval '1 day', jsonb_build_object('motivo', motivos[1 + i % 7]));
    end if;

    if v_status = 'reservado' then
      perform pg_temp.va_reserva(v_lead, v_orc, 'confirmada', v_data, v_nome, v_zap, v_tipo, v_adultos,
        (select total_centavos from public.orcamentos where id = v_orc), v_criado, v_resp);
      insert into public.atividades (empresa_id, lead_id, orcamento_id, tipo, dados, autor, usuario_id, criado_em)
      values (va, v_lead, v_orc, 'reserva_confirmada', jsonb_build_object('data', v_data),
        'usuario', v_resp, v_criado + interval '3 days');
    end if;
  end loop;

  -- Os leads da história (dezembro de 2026). A Ana Souza nasce na gravação.
  -- Theo · Aniversário · 60 · 14/12 · Novo (parou no passo do pacote, agora há pouco)
  insert into public.leads (empresa_id, nome, whatsapp_e164, origem, status, temperatura, ultimo_passo,
    criado_em, ultima_atividade_em, consentimento_em, consentimento_versao, consentimento_texto)
  values (va, 'Theo Martins', '+5531900000201', 'instagram', 'novo', 'morno', 4,
    now() - interval '50 minutes', now() - interval '45 minutes', now() - interval '50 minutes', 'local', consent)
  returning id into v_lead;
  v_numero := v_numero + 1;
  insert into public.orcamentos (empresa_id, lead_id, numero, token, status, canal, origem, rascunho, passo_atual,
    tipo_evento_id, data, convidados, criado_em)
  values (va, v_lead, v_numero, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'em_montagem',
    'publico', 'instagram',
    jsonb_build_object('tipoEventoId', (select id from public.tipos_evento where empresa_id = va and nome = 'Aniversário'),
      'adultos', 60, 'criancas', '[]'::jsonb, 'data', '2026-12-14'),
    4, (select id from public.tipos_evento where empresa_id = va and nome = 'Aniversário'), date '2026-12-14', 60,
    now() - interval '50 minutes');
  insert into public.atividades (empresa_id, lead_id, tipo, dados, autor, criado_em)
  values (va, v_lead, 'lead_criado', '{"origem": "instagram"}'::jsonb, 'cliente', now() - interval '50 minutes');

  -- Formatura Medicina · 300 · 27/12 · Proposta (Bruno)
  v_numero := v_numero + 1;
  insert into public.leads (empresa_id, nome, whatsapp_e164, origem, status, temperatura, ultimo_passo,
    responsavel_id, criado_em, ultima_atividade_em, primeiro_contato_em, consentimento_em, consentimento_versao, consentimento_texto)
  values (va, 'Formatura Medicina', '+5531900000202', 'indicacao', 'em_andamento', 'quente', 6, equipe[4],
    now() - interval '6 days', now() - interval '5 hours', now() - interval '6 days' + interval '40 minutes',
    now() - interval '6 days', 'local', consent)
  returning id into v_lead;
  v_orc := pg_temp.va_orcamento(v_lead, v_numero, 'visualizado', 'Formatura', 'Especial', 300,
    date '2026-12-27', 'Formatura Medicina', now() - interval '6 days', 'interno');
  insert into public.atividades (empresa_id, lead_id, orcamento_id, tipo, dados, autor, usuario_id, criado_em)
  values (va, v_lead, v_orc, 'orcamento_criado', jsonb_build_object('numero', v_numero), 'usuario', equipe[4],
    now() - interval '6 days' + interval '10 minutes');

  -- Júlia Mendes · 15 anos · 120 · 21/12 · Proposta (Carla)
  v_numero := v_numero + 1;
  insert into public.leads (empresa_id, nome, whatsapp_e164, origem, status, temperatura, ultimo_passo,
    responsavel_id, criado_em, ultima_atividade_em, primeiro_contato_em, consentimento_em, consentimento_versao, consentimento_texto)
  values (va, 'Júlia Mendes', '+5531900000203', 'instagram', 'em_andamento', 'morno', 6, equipe[2],
    now() - interval '3 days', now() - interval '3 hours', now() - interval '3 days' + interval '25 minutes',
    now() - interval '3 days', 'local', consent)
  returning id into v_lead;
  v_orc := pg_temp.va_orcamento(v_lead, v_numero, 'visualizado', '15 anos', 'Especial', 120,
    date '2026-12-21', 'Júlia Mendes', now() - interval '3 days', 'instagram');
  insert into public.atividades (empresa_id, lead_id, orcamento_id, tipo, dados, autor, criado_em)
  values (va, v_lead, v_orc, 'orcamento_concluido', jsonb_build_object('numero', v_numero), 'cliente',
    now() - interval '3 days' + interval '20 minutes');

  -- Família Silva · Bodas de prata · 90 · 20/12 · Pré-reserva (Rafa)
  v_numero := v_numero + 1;
  insert into public.leads (empresa_id, nome, whatsapp_e164, origem, status, temperatura, ultimo_passo,
    responsavel_id, criado_em, ultima_atividade_em, primeiro_contato_em, consentimento_em, consentimento_versao, consentimento_texto)
  values (va, 'Família Silva', '+5531900000204', 'whatsapp', 'pre_reservado', 'quente', 6, equipe[3],
    now() - interval '4 days', now() - interval '2 hours', now() - interval '4 days' + interval '15 minutes',
    now() - interval '4 days', 'local', consent)
  returning id into v_lead;
  v_orc := pg_temp.va_orcamento(v_lead, v_numero, 'aceito', 'Bodas', 'Clássico', 90,
    date '2026-12-20', 'Família Silva', now() - interval '4 days', 'whatsapp');
  perform pg_temp.va_reserva(v_lead, v_orc, 'pre_reserva', date '2026-12-20', 'Família Silva', '+5531900000204',
    'Bodas', 90, 90 * 12300, now() - interval '4 days', null);
  insert into public.atividades (empresa_id, lead_id, orcamento_id, tipo, dados, autor, criado_em)
  values (va, v_lead, v_orc, 'pre_reserva_pedida', '{"data": "2026-12-20"}'::jsonb, 'cliente', now() - interval '2 hours');
  insert into public.tarefas (empresa_id, lead_id, orcamento_id, titulo, responsavel_id, vence_em, criado_por)
  values (va, v_lead, v_orc, 'Confirmar o sinal das bodas', equipe[3], now() + interval '4 hours', dono);
  insert into public.avisos (empresa_id, usuario_id, tipo, lead_id, chave, criado_em, agendado_para, dados)
  values (va, dono, 'pre_reserva_pedida', v_lead, 'local:aviso:pre:' || v_lead,
    now() - interval '2 hours', now() - interval '2 hours',
    jsonb_build_object('lead_nome', 'Família Silva', 'data', '2026-12-20', 'tipo_evento', 'Bodas',
      'turno', 'Noite', 'convidados', 90, 'total_centavos', 90 * 12300,
      'expira_em', now() + interval '46 hours'));

  -- Agro Sul · Confraternização · 200 · 12/12 · Reservado (Helena)
  v_numero := v_numero + 1;
  insert into public.leads (empresa_id, nome, whatsapp_e164, origem, status, temperatura, ultimo_passo,
    responsavel_id, criado_em, ultima_atividade_em, primeiro_contato_em, consentimento_em, consentimento_versao, consentimento_texto)
  values (va, 'Agro Sul', '+5531900000205', 'google', 'reservado', 'quente', 6, dono,
    now() - interval '20 days', now() - interval '1 day', now() - interval '20 days' + interval '30 minutes',
    now() - interval '20 days', 'local', consent)
  returning id into v_lead;
  v_orc := pg_temp.va_orcamento(v_lead, v_numero, 'aceito', 'Confraternização', 'Clássico', 200,
    date '2026-12-12', 'Agro Sul', now() - interval '20 days', 'google');
  perform pg_temp.va_reserva(v_lead, v_orc, 'confirmada', date '2026-12-12', 'Agro Sul', '+5531900000205',
    'Confraternização', 200, 200 * 12300, now() - interval '20 days', dono);
  insert into public.atividades (empresa_id, lead_id, orcamento_id, tipo, dados, autor, usuario_id, criado_em)
  values (va, v_lead, v_orc, 'reserva_confirmada', '{"data": "2026-12-12"}'::jsonb, 'usuario', dono,
    now() - interval '17 days');

  -- um pedido de visita de hoje (sino com mais de um aviso)
  insert into public.leads (empresa_id, nome, whatsapp_e164, origem, status, temperatura, ultimo_passo,
    responsavel_id, criado_em, ultima_atividade_em, consentimento_em, consentimento_versao, consentimento_texto)
  values (va, 'Lívia Andrade', '+5531900000206', 'google', 'em_andamento', 'quente', 6, equipe[2],
    now() - interval '1 day', now() - interval '4 hours', now() - interval '1 day', 'local', consent)
  returning id into v_lead;
  insert into public.visitas (empresa_id, lead_id, data_preferida, periodo, observacoes)
  values (va, v_lead, current_date + 2, 'tarde', 'Quer conhecer o salão com o jardim iluminado.');
  insert into public.atividades (empresa_id, lead_id, tipo, dados, autor, criado_em)
  values (va, v_lead, 'visita_pedida', jsonb_build_object('data_preferida', current_date + 2, 'periodo', 'tarde'),
    'cliente', now() - interval '4 hours');
  insert into public.avisos (empresa_id, usuario_id, tipo, lead_id, chave, criado_em, agendado_para, dados)
  values (va, dono, 'visita_pedida', v_lead, 'local:aviso:visita:' || v_lead,
    now() - interval '4 hours', now() - interval '4 hours',
    jsonb_build_object('lead_nome', 'Lívia Andrade', 'data_preferida', current_date + 2, 'periodo', 'tarde'));
  insert into public.tarefas (empresa_id, lead_id, titulo, responsavel_id, vence_em, criado_por, criado_em)
  values (va, v_lead, 'Ligar para combinar a visita', equipe[2], now() + interval '2 hours', dono, now() - interval '4 hours');

  perform public._atualizar_situacao(va);
end;
$$;

commit;

select 'Villa Aurora pronta: ' || count(*) || ' leads' from public.leads
where empresa_id = 'a0a0a0a0-0000-4000-8000-00000000a0a0';
