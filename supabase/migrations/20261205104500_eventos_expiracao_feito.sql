-- ============================================================================
-- Dartfy v2.2 — Expiração automática de eventos (data atual > data do evento)
-- Marca `feito = true` e desabilita o link de convite, independente de ter sido pago.
-- ============================================================================

begin;

-- 1. Atualiza imediatamente todos os eventos já passados
update dartfy.eventos
set feito = true
where data < (now() at time zone 'America/Sao_Paulo')::date
  and feito = false;

-- 2. Atualiza aceitar_convite para bloquear convites de eventos cuja data já passou
create or replace function dartfy.aceitar_convite(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = dartfy, public
as $$
declare
  v_uid uuid := auth.uid();
  v_evento dartfy.eventos%rowtype;
  v_convidado dartfy.evento_convidados%rowtype;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'NAO_AUTENTICADO');
  end if;

  select * into v_evento
  from dartfy.eventos
  where upper(invite_code) = upper(trim(p_code))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'CONVITE_NAO_ENCONTRADO');
  end if;

  -- Se a data atual for maior que a data do evento, marca Feito = true e desabilita o convite
  if v_hoje > v_evento.data or v_evento.feito then
    if not v_evento.feito then
      update dartfy.eventos set feito = true where id = v_evento.id;
    end if;
    return jsonb_build_object('ok', false, 'error', 'EVENTO_EXPIRADO');
  end if;

  select * into v_convidado
  from dartfy.evento_convidados
  where evento_id = v_evento.id and user_id = v_uid;

  if found then
    return jsonb_build_object('ok', true, 'evento_id', v_evento.id, 'already_confirmed', true);
  end if;

  if v_evento.pago then
    return jsonb_build_object('ok', false, 'error', 'EVENTO_JA_PAGO');
  end if;

  insert into dartfy.evento_convidados (evento_id, user_id, is_host, qr_token)
  values (v_evento.id, v_uid, false, dartfy.gerar_qr_token());

  return jsonb_build_object('ok', true, 'evento_id', v_evento.id, 'already_confirmed', false);
end;
$$;

-- 3. Atualiza get_evento_por_codigo para refletir `feito = true` quando a data já passou
create or replace function dartfy.get_evento_por_codigo(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = dartfy, public
as $$
declare
  v_evento record;
  v_est record;
  v_host record;
  v_cortesias jsonb;
  v_convidados jsonb;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_feito boolean;
begin
  select * into v_evento
  from dartfy.eventos
  where upper(invite_code) = upper(trim(p_code))
  limit 1;

  if not found then
    return null;
  end if;

  v_feito := v_evento.feito or (v_hoje > v_evento.data);
  if v_feito and not v_evento.feito then
    update dartfy.eventos set feito = true where id = v_evento.id;
  end if;

  select * into v_est from dartfy.estabelecimentos where id = v_evento.estabelecimento_id;
  select id, nome, foto_url into v_host from dartfy.users where id = v_evento.host_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'descricao', c.descricao,
    'condicao', c.condicao,
    'foto_url', c.foto_url
  ) order by c.created_at), '[]'::jsonb)
  into v_cortesias
  from dartfy.cortesias c
  where c.estabelecimento_id = v_est.id and c.ativa = true;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', ec.id,
    'user_id', u.id,
    'nome', u.nome,
    'foto_url', u.foto_url,
    'is_host', ec.is_host,
    'confirmado_em', ec.confirmado_em
  ) order by ec.is_host desc, ec.confirmado_em asc), '[]'::jsonb)
  into v_convidados
  from dartfy.evento_convidados ec
  join dartfy.users u on u.id = ec.user_id
  where ec.evento_id = v_evento.id;

  return jsonb_build_object(
    'id', v_evento.id,
    'invite_code', v_evento.invite_code,
    'data', v_evento.data,
    'hora', v_evento.hora,
    'pago', v_evento.pago,
    'feito', v_feito,
    'host', jsonb_build_object('id', v_host.id, 'nome', v_host.nome, 'foto_url', v_host.foto_url),
    'estabelecimento', jsonb_build_object(
      'id', v_est.id,
      'nome', v_est.nome,
      'logo_url', v_est.logo_url,
      'tipo', v_est.tipo,
      'endereco', v_est.endereco,
      'bairro', v_est.bairro,
      'cidade', v_est.cidade,
      'uf', v_est.uf,
      'redes_sociais', v_est.redes_sociais
    ),
    'cortesias', v_cortesias,
    'convidados', v_convidados
  );
end;
$$;

commit;
