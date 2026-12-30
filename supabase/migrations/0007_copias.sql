-- Gestão Tecnológica — cópia de segurança diária por empresa, dentro do próprio banco.
-- Todo dia às 3h (Brasília) guarda o que mudou. Mantém 35 dias e, depois, a primeira cópia de cada mês por 13 meses.
-- A tabela não tem ligação com "empresas" de propósito: se uma empresa for apagada, as cópias dela continuam.
-- Só o administrador geral lista, baixa, cria e restaura, sempre pelas funções abaixo. Pode ser rodado de novo sem perder nada.

create extension if not exists pg_cron;

create table if not exists public.copias (
  id bigserial primary key,
  empresa_id uuid not null,
  slug text not null,
  nome text not null,
  plataforma boolean not null default false,
  tipo text not null check (tipo in ('diaria','manual','antes_de_restaurar')),
  em timestamptz not null default now(),
  vista_em timestamptz not null default now(),   -- última vez em que a rotina conferiu que nada mudou
  n_docs int not null,
  hash text not null,
  dados jsonb not null,                          -- [{col,id,data}]
  acessos jsonb not null default '{}'::jsonb     -- {membros:[...], convites:[...]}
);
create index if not exists copias_empresa on public.copias (empresa_id, em desc);
alter table public.copias enable row level security;   -- sem políticas: ninguém lê direto pela API
revoke all on public.copias from public, anon, authenticated;
revoke all on sequence public.copias_id_seq from public, anon, authenticated;

-- ---------- Uso interno ----------
create or replace function public.copia_criar(emp uuid, qual text) returns bigint
language plpgsql security definer set search_path = public as $$
declare e empresas; d jsonb; a jsonb; n int; h text; u record; novo bigint;
begin
  select * into e from empresas where id = emp;
  if e.id is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('col', col, 'id', id, 'data', data) order by col, id), '[]'::jsonb), count(*) into d, n from docs where empresa_id = emp;
  a := jsonb_build_object(
    'membros', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', p.email, 'papel', m.papel, 'modulos', m.modulos, 'ativo', m.ativo) order by m.user_id), '[]'::jsonb) from membros m left join perfis p on p.id = m.user_id where m.empresa_id = emp),
    'convites', (select coalesce(jsonb_agg(jsonb_build_object('email', email, 'papel', papel, 'modulos', modulos) order by email), '[]'::jsonb) from convites where empresa_id = emp));
  h := md5(d::text || a::text);
  select id, hash into u from copias where empresa_id = emp order by em desc, id desc limit 1;
  if u.id is not null and u.hash = h then update copias set vista_em = now() where id = u.id; return u.id; end if;
  insert into copias (empresa_id, slug, nome, plataforma, tipo, n_docs, hash, dados, acessos)
    values (e.id, e.slug, e.nome, e.plataforma, qual, n, h, d, a) returning id into novo;
  return novo;
end $$;

create or replace function public.copia_rotina(qual text default 'diaria') returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from empresas loop
    begin perform copia_criar(r.id, qual); n := n + 1;
    exception when others then raise warning 'cópia da empresa % falhou: %', r.id, sqlerrm; end;
  end loop;
  -- limpeza: a cópia mais recente de cada empresa nunca é apagada
  delete from copias c where c.em < now() - interval '35 days'
    and c.id <> (select x.id from copias x where x.empresa_id = c.empresa_id order by x.em desc, x.id desc limit 1)
    and (c.em < now() - interval '13 months'
      or c.id <> (select x.id from copias x where x.empresa_id = c.empresa_id and date_trunc('month', x.em) = date_trunc('month', c.em) order by x.em, x.id limit 1));
  return n;
end $$;

-- ---------- Para o console do administrador geral ----------
create or replace function public.copias_lista()
returns table (id bigint, empresa_id uuid, nome text, slug text, plataforma boolean, tipo text, em timestamptz, vista_em timestamptz, n_docs int, bytes int, existe boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin_plataforma() then raise exception 'permission denied'; end if;
  return query select c.id, c.empresa_id, c.nome, c.slug, c.plataforma, c.tipo, c.em, c.vista_em, c.n_docs, pg_column_size(c.dados), exists (select 1 from empresas e where e.id = c.empresa_id) from copias c order by c.em desc, c.id desc;
end $$;

create or replace function public.copia_agora() returns int
language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin_plataforma() then raise exception 'permission denied'; end if;
  return copia_rotina('manual');
end $$;

create or replace function public.copia_baixar(copia bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin_plataforma() then raise exception 'permission denied'; end if;
  return (select jsonb_build_object('id', c.id, 'empresa_id', c.empresa_id, 'slug', c.slug, 'nome', c.nome, 'plataforma', c.plataforma, 'em', c.em, 'dados', c.dados, 'acessos', c.acessos) from copias c where c.id = copia);
end $$;

-- Devolve a empresa ao estado da cópia. Antes, guarda o estado atual. Empresa apagada é recriada com os acessos da cópia;
-- empresa existente mantém os acessos de hoje.
create or replace function public.copia_restaurar(copia bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c copias; apagados int; gravados int; recriada boolean := false; antes bigint;
begin
  if not eh_admin_plataforma() then raise exception 'permission denied'; end if;
  select * into c from copias where id = copia;
  if c.id is null then raise exception 'cópia não encontrada'; end if;
  if exists (select 1 from empresas where id = c.empresa_id) then
    antes := copia_criar(c.empresa_id, 'antes_de_restaurar');
  else
    insert into empresas (id, slug, nome, plataforma) values (c.empresa_id, c.slug, c.nome, c.plataforma);
    insert into membros (empresa_id, user_id, papel, modulos, ativo)
      select c.empresa_id, (m->>'user_id')::uuid, m->>'papel', case when jsonb_typeof(m->'modulos') = 'array' then array(select jsonb_array_elements_text(m->'modulos')) end, coalesce((m->>'ativo')::boolean, true)
      from jsonb_array_elements(c.acessos->'membros') m where exists (select 1 from auth.users u where u.id = (m->>'user_id')::uuid)
      on conflict do nothing;
    insert into convites (empresa_id, email, papel, modulos)
      select c.empresa_id, v->>'email', v->>'papel', case when jsonb_typeof(v->'modulos') = 'array' then array(select jsonb_array_elements_text(v->'modulos')) end
      from jsonb_array_elements(c.acessos->'convites') v on conflict do nothing;
    recriada := true;
  end if;
  delete from docs d where d.empresa_id = c.empresa_id
    and not exists (select 1 from jsonb_array_elements(c.dados) x where x->>'col' = d.col and x->>'id' = d.id);
  get diagnostics apagados = row_count;
  insert into docs (empresa_id, col, id, data, atualizado_em, atualizado_por)
    select c.empresa_id, x->>'col', x->>'id', x->'data', now(), auth.uid() from jsonb_array_elements(c.dados) x
    on conflict (empresa_id, col, id) do update set data = excluded.data, atualizado_em = excluded.atualizado_em, atualizado_por = excluded.atualizado_por
    where docs.data is distinct from excluded.data;
  get diagnostics gravados = row_count;
  return jsonb_build_object('nome', c.nome, 'recriada', recriada, 'apagados', apagados, 'gravados', gravados, 'antes', antes);
end $$;

-- ---------- Permissões e agenda ----------
revoke execute on function public.copia_criar(uuid, text), public.copia_rotina(text), public.copias_lista(), public.copia_agora(), public.copia_baixar(bigint), public.copia_restaurar(bigint) from public, anon, authenticated;
grant execute on function public.copias_lista(), public.copia_agora(), public.copia_baixar(bigint), public.copia_restaurar(bigint) to authenticated;

select cron.schedule('gt-copia-diaria', '0 6 * * *', 'select public.copia_rotina()');   -- 6h UTC = 3h em Brasília
