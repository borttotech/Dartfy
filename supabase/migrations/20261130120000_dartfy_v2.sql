-- ============================================================================
-- Dartfy v2 — Reestruturação completa do schema `dartfy` no Supabase
-- Executar no SQL Editor do projeto Supabase (https://kgupwoprlfesqpdpamme.supabase.co)
-- ============================================================================

begin;

-- 1. Limpeza segura de estruturas antigas (v1) para reconstrução limpa
drop schema if exists dartfy_private cascade;
drop schema if exists dartfy cascade;

create schema dartfy;

-- Permissões de acesso ao schema
grant usage on schema dartfy to anon, authenticated, service_role;

-- 2. Tipos enumerados (conforme README.md)
create type dartfy.sexo_tipo as enum ('Masculino', 'Feminino', 'Outro');
create type dartfy.usuario_status as enum ('Normal', 'Embaixador', 'Estabelecimento');
create type dartfy.estabelecimento_tipo as enum ('Bar', 'Restaurante', 'Balada', 'Cafeteria');

-- 3. Tabela: Estabelecimentos
create table dartfy.estabelecimentos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cnpj text not null,
  nome_contato text not null,
  whatsapp text not null,
  endereco text not null,
  bairro text not null,
  cidade text not null,
  uf text not null default 'SP',
  redes_sociais text[] not null default '{}',
  tipo dartfy.estabelecimento_tipo not null default 'Bar',
  embaixador_id uuid,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Tabela: Users (perfil 1:1 com auth.users; senha armazenada com segurança no Supabase Auth)
create table dartfy.users (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  whatsapp text not null unique check (whatsapp ~ '^[0-9]{11}$'),
  sexo dartfy.sexo_tipo,
  data_nascimento date,
  foto_url text,
  status dartfy.usuario_status not null default 'Normal',
  estabelecimento_id uuid references dartfy.estabelecimentos(id) on delete set null,
  -- Campos de onboarding no Perfil
  email text,
  cpf text,
  cidade text,
  uf text,
  preferencias text[] not null default '{}',
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- FK de embaixador nos estabelecimentos
alter table dartfy.estabelecimentos
  add constraint fk_estabelecimentos_embaixador
  foreign key (embaixador_id) references dartfy.users(id) on delete set null;

-- 5. Tabela: Cortesias
create table dartfy.cortesias (
  id uuid primary key default gen_random_uuid(),
  estabelecimento_id uuid not null references dartfy.estabelecimentos(id) on delete cascade,
  descricao text not null,
  condicao text not null default '',
  foto_url text,
  ativa boolean not null default true,
  created_at timestamptz not null default now()
);

-- 6. Tabela: Eventos
create table dartfy.eventos (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references dartfy.users(id) on delete cascade,
  estabelecimento_id uuid not null references dartfy.estabelecimentos(id) on delete restrict,
  data date not null,
  hora time not null,
  invite_code text not null unique check (char_length(invite_code) = 8),
  pago boolean not null default false,
  feito boolean not null default false,
  nota integer check (nota is null or (nota >= 1 and nota <= 5)),
  -- Controle de pagamento Pix (Mercado Pago)
  valor_centavos integer,
  mp_payment_id text,
  pix_copia_cola text,
  pix_qr_base64 text,
  pago_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Tabela Relacional: evento_convidados (melhor desempenho + QR Code de uso único por pessoa)
create table dartfy.evento_convidados (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references dartfy.eventos(id) on delete cascade,
  user_id uuid not null references dartfy.users(id) on delete cascade,
  is_host boolean not null default false,
  confirmado_em timestamptz not null default now(),
  qr_token text not null unique,
  qr_usado boolean not null default false,
  qr_usado_em timestamptz,
  qr_validado_por uuid references dartfy.users(id) on delete set null,
  unique (evento_id, user_id)
);

-- 8. Índices para desempenho máximo
create index idx_users_estabelecimento on dartfy.users(estabelecimento_id) where estabelecimento_id is not null;
create index idx_estabelecimentos_tipo on dartfy.estabelecimentos(tipo) where ativo = true;
create index idx_estabelecimentos_cidade on dartfy.estabelecimentos(cidade) where ativo = true;
create index idx_estabelecimentos_embaixador on dartfy.estabelecimentos(embaixador_id) where embaixador_id is not null;
create index idx_cortesias_estabelecimento on dartfy.cortesias(estabelecimento_id) where ativa = true;
create index idx_eventos_host on dartfy.eventos(host_id);
create index idx_eventos_estabelecimento_data on dartfy.eventos(estabelecimento_id, data desc);
create index idx_eventos_mp_payment on dartfy.eventos(mp_payment_id) where mp_payment_id is not null;
create index idx_evento_convidados_evento on dartfy.evento_convidados(evento_id);
create index idx_evento_convidados_user on dartfy.evento_convidados(user_id);

-- 9. Triggers de updated_at
create or replace function dartfy.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_users_updated_at
  before update on dartfy.users
  for each row execute function dartfy.set_updated_at();

create trigger trg_estabelecimentos_updated_at
  before update on dartfy.estabelecimentos
  for each row execute function dartfy.set_updated_at();

create trigger trg_eventos_updated_at
  before update on dartfy.eventos
  for each row execute function dartfy.set_updated_at();

-- 10. Funções auxiliares de negócio
create or replace function dartfy.gerar_codigo_convite()
returns text
language plpgsql
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..8 loop
    result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return result;
end;
$$;

create or replace function dartfy.gerar_qr_token()
returns text
language sql
as $$
  select upper(replace(gen_random_uuid()::text, '-', ''));
$$;

create or replace function dartfy.calcular_valor_evento(p_total_pessoas integer)
returns integer
language sql
immutable
as $$
  -- R$ 4,99 (até 5 pessoas) + R$ 0,99 por pessoa adicional
  select 499 + greatest(0, coalesce(p_total_pessoas, 1) - 5) * 99;
$$;

-- Verifica se WhatsApp já está cadastrado (sem expor dados pessoais)
create or replace function dartfy.check_whatsapp_exists(p_whatsapp text)
returns boolean
language sql
security definer
set search_path = dartfy, public
as $$
  select exists(
    select 1 from dartfy.users where whatsapp = regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g')
  );
$$;

-- Retorna dados públicos de um convite pelo código (8 chars) para tela de aceite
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

-- Aceitar convite (somente antes do pagamento)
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

  -- Se já está confirmado, retorna sucesso idempotente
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

-- Editar evento ANTES do pagamento (gera NOVO código de convite)
create or replace function dartfy.editar_evento(
  p_evento_id uuid,
  p_estabelecimento_id uuid,
  p_data date,
  p_hora time
)
returns jsonb
language plpgsql
security definer
set search_path = dartfy, public
as $$
declare
  v_uid uuid := auth.uid();
  v_evento dartfy.eventos%rowtype;
  v_new_code text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'NAO_AUTENTICADO');
  end if;

  select * into v_evento from dartfy.eventos where id = p_evento_id;
  if not found or v_evento.host_id <> v_uid then
    return jsonb_build_object('ok', false, 'error', 'SEM_PERMISSAO');
  end if;

  if v_evento.pago then
    return jsonb_build_object('ok', false, 'error', 'EVENTO_JA_PAGO');
  end if;

  loop
    v_new_code := dartfy.gerar_codigo_convite();
    exit when not exists (select 1 from dartfy.eventos where invite_code = v_new_code);
  end loop;

  update dartfy.eventos
  set
    estabelecimento_id = p_estabelecimento_id,
    data = p_data,
    hora = p_hora,
    invite_code = v_new_code,
    mp_payment_id = null,
    pix_copia_cola = null,
    pix_qr_base64 = null
  where id = p_evento_id;

  return jsonb_build_object('ok', true, 'invite_code', v_new_code);
end;
$$;

-- Validar e DESABILITAR QR Code de uso único (Agente do Estabelecimento)
create or replace function dartfy.validar_qr_code(p_qr_token text)
returns jsonb
language plpgsql
security definer
set search_path = dartfy, public
as $$
declare
  v_uid uuid := auth.uid();
  v_agente dartfy.users%rowtype;
  v_conv dartfy.evento_convidados%rowtype;
  v_evento dartfy.eventos%rowtype;
  v_guest dartfy.users%rowtype;
  v_est dartfy.estabelecimentos%rowtype;
  v_cortesias jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'NAO_AUTENTICADO');
  end if;

  select * into v_agente from dartfy.users where id = v_uid;
  if not found or v_agente.status <> 'Estabelecimento' or v_agente.estabelecimento_id is null then
    return jsonb_build_object('ok', false, 'error', 'APENAS_ESTABELECIMENTO');
  end if;

  select * into v_conv
  from dartfy.evento_convidados
  where upper(qr_token) = upper(trim(p_qr_token))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'QR_INVALIDO');
  end if;

  select * into v_evento from dartfy.eventos where id = v_conv.evento_id;
  if v_evento.estabelecimento_id <> v_agente.estabelecimento_id then
    return jsonb_build_object('ok', false, 'error', 'OUTRO_ESTABELECIMENTO');
  end if;

  if not v_evento.pago then
    return jsonb_build_object('ok', false, 'error', 'EVENTO_NAO_PAGO');
  end if;

  if v_conv.qr_usado then
    return jsonb_build_object(
      'ok', false,
      'error', 'QR_JA_USADO',
      'usado_em', v_conv.qr_usado_em
    );
  end if;

  -- Desabilita imediatamente o QR Code após a leitura
  update dartfy.evento_convidados
  set
    qr_usado = true,
    qr_usado_em = now(),
    qr_validado_por = v_uid
  where id = v_conv.id;

  select * into v_guest from dartfy.users where id = v_conv.user_id;
  select * into v_est from dartfy.estabelecimentos where id = v_evento.estabelecimento_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'descricao', c.descricao,
    'condicao', c.condicao
  )), '[]'::jsonb)
  into v_cortesias
  from dartfy.cortesias c
  where c.estabelecimento_id = v_est.id and c.ativa = true;

  return jsonb_build_object(
    'ok', true,
    'convidado', jsonb_build_object('nome', v_guest.nome, 'whatsapp', v_guest.whatsapp, 'foto_url', v_guest.foto_url),
    'evento', jsonb_build_object('id', v_evento.id, 'data', v_evento.data, 'hora', v_evento.hora),
    'estabelecimento', v_est.nome,
    'cortesias', v_cortesias,
    'validado_em', now()
  );
end;
$$;

-- 11. Row Level Security (RLS)
alter table dartfy.users enable row level security;
alter table dartfy.estabelecimentos enable row level security;
alter table dartfy.cortesias enable row level security;
alter table dartfy.eventos enable row level security;
alter table dartfy.evento_convidados enable row level security;

-- Políticas: users
create policy "users_select_authenticated"
  on dartfy.users for select to authenticated
  using (true);

create policy "users_update_own"
  on dartfy.users for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Políticas: estabelecimentos
create policy "estabelecimentos_select_public"
  on dartfy.estabelecimentos for select to anon, authenticated
  using (ativo = true);

create policy "estabelecimentos_insert_embaixador"
  on dartfy.estabelecimentos for insert to authenticated
  with check (
    exists (select 1 from dartfy.users where id = auth.uid() and status = 'Embaixador')
  );

create policy "estabelecimentos_update_embaixador"
  on dartfy.estabelecimentos for update to authenticated
  using (
    embaixador_id = auth.uid()
    and exists (select 1 from dartfy.users where id = auth.uid() and status = 'Embaixador')
  );

-- Políticas: cortesias
create policy "cortesias_select_public"
  on dartfy.cortesias for select to anon, authenticated
  using (ativa = true);

create policy "cortesias_insert_embaixador_ou_estabelecimento"
  on dartfy.cortesias for insert to authenticated
  with check (
    exists (
      select 1 from dartfy.users
      where id = auth.uid()
        and (status = 'Embaixador' or (status = 'Estabelecimento' and estabelecimento_id = cortesias.estabelecimento_id))
    )
  );

-- Políticas: eventos
create policy "eventos_select_participantes_ou_estabelecimento"
  on dartfy.eventos for select to authenticated
  using (
    host_id = auth.uid()
    or exists (select 1 from dartfy.evento_convidados ec where ec.evento_id = eventos.id and ec.user_id = auth.uid())
    or exists (select 1 from dartfy.users u where u.id = auth.uid() and u.status = 'Estabelecimento' and u.estabelecimento_id = eventos.estabelecimento_id)
  );

create policy "eventos_insert_authenticated"
  on dartfy.eventos for insert to authenticated
  with check (host_id = auth.uid());

create policy "eventos_update_host"
  on dartfy.eventos for update to authenticated
  using (host_id = auth.uid())
  with check (host_id = auth.uid());

-- Políticas: evento_convidados
create policy "evento_convidados_select_participantes_ou_estabelecimento"
  on dartfy.evento_convidados for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from dartfy.eventos e where e.id = evento_convidados.evento_id and e.host_id = auth.uid())
    or exists (select 1 from dartfy.evento_convidados ec2 where ec2.evento_id = evento_convidados.evento_id and ec2.user_id = auth.uid())
    or exists (
      select 1 from dartfy.eventos e
      join dartfy.users u on u.id = auth.uid()
      where e.id = evento_convidados.evento_id
        and u.status = 'Estabelecimento'
        and u.estabelecimento_id = e.estabelecimento_id
    )
  );

create policy "evento_convidados_insert_self"
  on dartfy.evento_convidados for insert to authenticated
  with check (user_id = auth.uid());

-- Grants nas tabelas e funções
grant select, insert, update, delete on all tables in schema dartfy to authenticated, service_role;
grant select on dartfy.estabelecimentos, dartfy.cortesias to anon;
grant execute on function dartfy.check_whatsapp_exists(text) to anon, authenticated, service_role;
grant execute on function dartfy.get_evento_por_codigo(text) to anon, authenticated, service_role;
grant execute on function dartfy.calcular_valor_evento(integer) to anon, authenticated, service_role;
grant execute on function dartfy.aceitar_convite(text) to authenticated, service_role;
grant execute on function dartfy.editar_evento(uuid, uuid, date, time) to authenticated, service_role;
grant execute on function dartfy.validar_qr_code(text) to authenticated, service_role;
grant execute on function dartfy.gerar_codigo_convite() to authenticated, service_role;
grant execute on function dartfy.gerar_qr_token() to authenticated, service_role;

-- 12. Storage Buckets (Fotos de Perfil e Fotos de Cortesias)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('cortesias', 'cortesias', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dartfy_avatars_public_read" on storage.objects;
create policy "dartfy_avatars_public_read"
  on storage.objects for select to public
  using (bucket_id in ('avatars', 'cortesias'));

drop policy if exists "dartfy_avatars_auth_write" on storage.objects;
create policy "dartfy_avatars_auth_write"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "dartfy_avatars_auth_update" on storage.objects;
create policy "dartfy_avatars_auth_update"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "dartfy_cortesias_auth_write" on storage.objects;
create policy "dartfy_cortesias_auth_write"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'cortesias'
    and exists (select 1 from dartfy.users where id = auth.uid() and status in ('Embaixador', 'Estabelecimento'))
  );

-- 13. Seed inicial de Estabelecimentos e Cortesias para validação imediata do MVP
with est as (
  insert into dartfy.estabelecimentos (nome, cnpj, nome_contato, whatsapp, endereco, bairro, cidade, uf, redes_sociais, tipo)
  values
    ('Neon Pulse Rooftop', '12.345.678/0001-01', 'Lucas Andrade', '11988881111', 'Rua Augusta, 2450', 'Jardins', 'São Paulo', 'SP', array['@neonpulserooftop', 'https://instagram.com/neonpulserooftop'], 'Bar'),
    ('Velvet Lounge & Drinks', '23.456.789/0001-02', 'Marina Costa', '11988882222', 'Rua Aspicuelta, 520', 'Vila Madalena', 'São Paulo', 'SP', array['@velvetloungesp'], 'Bar'),
    ('Brava Gastronomia', '34.567.890/0001-03', 'Rafael Nogueira', '11988883333', 'Rua dos Pinheiros, 980', 'Pinheiros', 'São Paulo', 'SP', array['@bravagastronomia'], 'Restaurante'),
    ('Midnight Club 303', '45.678.901/0001-04', 'Camila Ferreira', '11988884444', 'Rua Barra Funda, 710', 'Barra Funda', 'São Paulo', 'SP', array['@midnightclub303'], 'Balada'),
    ('Aurora Café & Bistrô', '56.789.012/0001-05', 'Beatriz Lima', '11988885555', 'Alameda Lorena, 1120', 'Jardim Paulista', 'São Paulo', 'SP', array['@auroracafebistro'], 'Cafeteria'),
    ('Boteco do Mirante', '67.890.123/0001-06', 'Thiago Souza', '11988886666', 'Av. Faria Lima, 3100', 'Itaim Bibi', 'São Paulo', 'SP', array['@botecodomirante'], 'Bar')
  returning id, nome
)
insert into dartfy.cortesias (estabelecimento_id, descricao, condicao)
select id, desc_text, cond_text
from est
cross join lateral (
  values
    (
      case nome
        when 'Neon Pulse Rooftop' then '1 Gin Tônica Neon ou Chopp Artesanal 400ml'
        when 'Velvet Lounge & Drinks' then '1 Moscow Mule da Casa ou Mocktail Cítrico'
        when 'Brava Gastronomia' then '1 Entrada de Bruschetta Artesanal ou Taça de Vinho'
        when 'Midnight Club 303' then '1 Dose de Vodka/Gin + Entrada VIP sem fila'
        when 'Aurora Café & Bistrô' then '1 Espresso Tônica ou Cappuccino Especial'
        else '1 Chopp Gelado 350ml ou Porção de Pastéis para a mesa'
      end,
      'Válido mediante apresentação do QR Code Dartfy no evento pago. Sujeito à disponibilidade do balcão.'
    )
) as v(desc_text, cond_text);

commit;
