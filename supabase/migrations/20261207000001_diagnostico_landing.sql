-- ===========================================================================
-- Isca do quiz da landing (ARQUITETURA §101)
--
-- O diagnóstico do quiz só abre depois que a dona do buffet deixa nome e WhatsApp. O contato fica
-- aqui (lista no /interno) e vai ao CRM de prospecção em segundo plano. Dado da Orkestra (não de
-- um buffet): sem empresa_id, sem leitura para anon nem authenticated; escrita só pela função
-- publico.diagnostico_registrar (anon, chamada pelo servidor) e, para marcar o envio ao CRM, pela
-- conexão administrativa. Expandir: nada do código anterior usa esta tabela.
-- ===========================================================================

create table public.diagnosticos_landing (
  id             uuid primary key default gen_random_uuid(),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  nome           text not null check (char_length(nome) between 2 and 80),
  whatsapp_e164  text not null check (whatsapp_e164 ~ '^\+55\d{10,11}$'),
  -- { volume, resposta, retorno, agenda, documentos }: ids das opções (domain/marketing/quiz)
  respostas      jsonb not null check (jsonb_typeof(respostas) = 'object'),
  estado         text not null check (estado in ('organizado', 'improviso', 'limite')),
  encaixe        text not null check (encaixe in ('alto', 'bom', 'parcial')),
  pontos         smallint not null check (pontos between 0 and 12),
  -- id do lead no CRM que veio no link (?r=), se veio
  r              uuid,
  -- id do lead no CRM depois do envio (null = ainda não foi, ou o CRM está desligado)
  crm_lead_id    text check (char_length(crm_lead_id) <= 64),
  crm_enviado_em timestamptz
);

comment on table public.diagnosticos_landing is
  'Contatos deixados no diagnóstico da landing (nome, WhatsApp e respostas). Lidos só pelo /interno; apagados 24 meses depois do último envio.';

create index diagnosticos_landing_criado_idx on public.diagnosticos_landing (criado_em desc);
create index diagnosticos_landing_whatsapp_idx
  on public.diagnosticos_landing (whatsapp_e164, criado_em desc);

alter table public.diagnosticos_landing enable row level security;
revoke all on public.diagnosticos_landing from public, anon, authenticated;
grant all on public.diagnosticos_landing to service_role;

/**
 * Grava o contato do diagnóstico. Estado, encaixe e pontos vêm calculados pelo servidor
 * (avaliarQuiz), nunca do navegador. O mesmo WhatsApp de novo em 24 horas atualiza a mesma linha
 * (refez o quiz ou mandou duas vezes). Aproveita a chamada para apagar o que passou de 24 meses
 * (LGPD: o contato não fica para sempre). Devolve o id da linha.
 */
create or replace function publico.diagnostico_registrar(
  p_nome text, p_whatsapp text, p_respostas jsonb, p_estado text, p_encaixe text,
  p_pontos integer, p_r uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  v_id   uuid;
begin
  if char_length(v_nome) not between 2 and 80
     or p_whatsapp is null or p_whatsapp !~ '^\+55\d{10,11}$'
     or p_respostas is null or jsonb_typeof(p_respostas) <> 'object'
     or (select count(*) from jsonb_object_keys(p_respostas)) <> 5
     or exists (select 1 from jsonb_each(p_respostas) e
                where e.key not in ('volume', 'resposta', 'retorno', 'agenda', 'documentos')
                   or jsonb_typeof(e.value) <> 'string'
                   or char_length(e.value #>> '{}') > 32) then
    raise exception 'DIAGNOSTICO_INVALIDO' using errcode = 'check_violation';
  end if;

  delete from public.diagnosticos_landing where atualizado_em < now() - interval '24 months';

  select d.id into v_id from public.diagnosticos_landing d
  where d.whatsapp_e164 = p_whatsapp and d.criado_em > now() - interval '24 hours'
  order by d.criado_em desc limit 1
  for update;

  if v_id is null then
    insert into public.diagnosticos_landing
      (nome, whatsapp_e164, respostas, estado, encaixe, pontos, r)
    values (v_nome, p_whatsapp, p_respostas, p_estado, p_encaixe, p_pontos, p_r)
    returning id into v_id;
  else
    update public.diagnosticos_landing set
      nome = v_nome, respostas = p_respostas, estado = p_estado, encaixe = p_encaixe,
      pontos = p_pontos, r = coalesce(p_r, r), atualizado_em = now()
    where id = v_id;
  end if;
  return v_id;
end;
$$;

revoke all on function publico.diagnostico_registrar(text, text, jsonb, text, text, integer, uuid)
  from public, anon, authenticated;
grant execute on function publico.diagnostico_registrar(text, text, jsonb, text, text, integer, uuid)
  to anon;

-- ---------------------------------------------------------------------------
-- Limite de tentativas: ação "diagnostico" (rota pública /api/landing/diagnostico), 10 por hora
-- por IP. Mesma função de 20261110000001_prospeccao, com uma linha a mais.
-- ---------------------------------------------------------------------------
alter table publico.tentativas drop constraint if exists tentativas_acao_check;
alter table publico.tentativas add constraint tentativas_acao_check
  check (acao in ('iniciar', 'pre_reserva', 'visita', 'funil', 'abertura', 'pdf',
                  'login', 'cadastro', 'recuperar_senha', 'webhook', 'cron',
                  'contrato_abrir', 'contrato_codigo', 'contrato_assinar', 'contrato_recusar',
                  'contrato_pdf', 'prospeccao', 'diagnostico'));

create or replace function publico.limite_acesso(
  p_acao text, p_ip_hash text, p_email_hash text default null, p_registrar boolean default true
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lim_ip    integer;
  v_lim_email integer;
  v_ip        text := coalesce(nullif(btrim(coalesce(p_ip_hash, '')), ''), 'sem-ip');
  v_email     text := nullif(btrim(coalesce(p_email_hash, '')), '');
  v_total     integer;
begin
  select l.ip, l.email into v_lim_ip, v_lim_email
  from (values
    ('login',           30,   10),
    ('cadastro',        10, null),
    ('recuperar_senha', 10,    5),
    ('webhook',         20, null),
    ('cron',            20, null),
    ('prospeccao',      30, null),
    ('diagnostico',     10, null)
  ) as l(acao, ip, email)
  where l.acao = p_acao;
  if v_lim_ip is null then
    raise exception 'ACAO_INVALIDA' using errcode = 'invalid_parameter_value';
  end if;
  if char_length(v_ip) > 128 or char_length(coalesce(v_email, '')) > 128 then
    raise exception 'ACAO_INVALIDA' using errcode = 'invalid_parameter_value';
  end if;

  select count(*) into v_total from publico.tentativas t
  where t.acao = p_acao and t.chave_tipo = 'ip' and t.chave_hash = v_ip
    and t.criado_em > now() - interval '1 hour';
  if v_total >= v_lim_ip then
    return false;
  end if;
  if v_email is not null and v_lim_email is not null then
    select count(*) into v_total from publico.tentativas t
    where t.acao = p_acao and t.chave_tipo = 'email' and t.chave_hash = v_email
      and t.criado_em > now() - interval '1 hour';
    if v_total >= v_lim_email then
      return false;
    end if;
  end if;

  if p_registrar then
    insert into publico.tentativas (acao, chave_tipo, chave_hash) values (p_acao, 'ip', v_ip);
    if v_email is not null and v_lim_email is not null then
      insert into publico.tentativas (acao, chave_tipo, chave_hash) values (p_acao, 'email', v_email);
    end if;
  end if;
  return true;
end;
$$;
revoke all on function publico.limite_acesso(text, text, text, boolean) from public, authenticated;
grant execute on function publico.limite_acesso(text, text, text, boolean) to anon;
