-- ============================================================================
-- Dartfy v2.1 — Migration incremental: Logo dos Estabelecimentos + Fotos das Cortesias
-- Segura para rodar sobre o banco existente (preserva usuários e eventos já criados).
-- ============================================================================

begin;

-- 1. Adiciona coluna logo_url em Estabelecimentos
alter table dartfy.estabelecimentos
  add column if not exists logo_url text;

-- 2. Bucket de Storage para Logos dos Estabelecimentos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dartfy_logos_public_read" on storage.objects;
create policy "dartfy_logos_public_read"
  on storage.objects for select to public
  using (bucket_id = 'logos');

drop policy if exists "dartfy_logos_auth_write" on storage.objects;
create policy "dartfy_logos_auth_write"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'logos'
    and exists (select 1 from dartfy.users where id = auth.uid() and status in ('Embaixador', 'Estabelecimento'))
  );

-- 3. Atualiza função get_evento_por_codigo para incluir logo_url do estabelecimento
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
begin
  select * into v_evento
  from dartfy.eventos
  where upper(invite_code) = upper(trim(p_code))
  limit 1;

  if not found then
    return null;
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
    'feito', v_evento.feito,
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

-- 4. Associa fotos reais de Imagens/Partner Samples às cortesias iniciais (somente onde foto_url está vazia)
update dartfy.cortesias c
set foto_url = case e.nome
  when 'Neon Pulse Rooftop' then '/samples/double-caipirinha-chopp.jpg'
  when 'Velvet Lounge & Drinks' then '/samples/caipirinha-morango.jpg'
  when 'Brava Gastronomia' then '/samples/italian-food.jpg'
  when 'Midnight Club 303' then '/samples/caipirinha-tropical.jpg'
  when 'Aurora Café & Bistrô' then '/samples/capuccino.jpg'
  when 'Boteco do Mirante' then '/samples/chopp.jpg'
  else c.foto_url
end
from dartfy.estabelecimentos e
where c.estabelecimento_id = e.id
  and (c.foto_url is null or c.foto_url = '');

-- 5. Corrige definitivamente recursão infinita nas políticas RLS entre `eventos` e `evento_convidados`
-- Usa `plpgsql` + `security definer` + `set row_security = off` (impossibilita inlining e recursão).
do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'dartfy'
      and tablename in ('eventos', 'evento_convidados')
      and cmd = 'SELECT'
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

create or replace function dartfy.usuario_pode_ver_evento(p_evento_id uuid)
returns boolean
language plpgsql
security definer
stable
set search_path = dartfy, public
set row_security = off
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;

  if exists (select 1 from dartfy.eventos e where e.id = p_evento_id and e.host_id = v_uid) then
    return true;
  end if;

  if exists (select 1 from dartfy.evento_convidados ec where ec.evento_id = p_evento_id and ec.user_id = v_uid) then
    return true;
  end if;

  if exists (
    select 1
    from dartfy.eventos e
    join dartfy.users u on u.id = v_uid
    where e.id = p_evento_id
      and u.status = 'Estabelecimento'
      and u.estabelecimento_id = e.estabelecimento_id
  ) then
    return true;
  end if;

  return false;
end;
$$;

grant execute on function dartfy.usuario_pode_ver_evento(uuid) to authenticated, service_role;

create policy "eventos_select_participantes_ou_estabelecimento"
  on dartfy.eventos for select to authenticated
  using (
    host_id = auth.uid()
    or dartfy.usuario_pode_ver_evento(id)
  );

create policy "evento_convidados_select_participantes_ou_estabelecimento"
  on dartfy.evento_convidados for select to authenticated
  using (
    user_id = auth.uid()
    or dartfy.usuario_pode_ver_evento(evento_id)
  );

commit;
