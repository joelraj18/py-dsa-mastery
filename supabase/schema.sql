-- =========================================================================
-- Python DSA Mastery: live group progress (Supabase / any PostgreSQL 13+)
-- Run all of it once in the Supabase SQL editor of the project whose URL and
-- publishable key are in assets/js/config.js. The last line then answers
-- "Ready". Safe to run again: it keeps your data. It can share a Supabase
-- project with SQL Mastery: every name here starts with pydsa_, so the two
-- never touch each other.
--
-- The table is locked (row level security, no policies). Visitors can only
-- call the four functions below:
--   pydsa_save(code, name, group, bits, solved)  create/update your row
--   pydsa_load(code)                             read your own row
--   pydsa_group(group)                           everyone in a group
--   pydsa_ping(code, page)                       "I'm online, looking at <page>"
-- Your public id is derived from your private access code, and a hash of the
-- code is stored, so nobody can overwrite someone else's row.
-- =========================================================================

create table if not exists public.pydsa_progress (
  id          text primary key,
  key_hash    text not null,
  name        text not null default '' check (length(name) <= 40),
  grp         text not null default '' check (length(grp) <= 40),
  bits        text not null default '' check (length(bits) <= 200),
  solved      int  not null default 0 check (solved between 0 and 1000),
  updated_at  timestamptz not null default now(),
  -- online status and recent activity
  last_seen    timestamptz,
  page         text not null default '' check (length(page) <= 80),
  last_done    text not null default '' check (length(last_done) <= 40),
  last_done_at timestamptz
);

create index if not exists pydsa_progress_grp on public.pydsa_progress (grp) where grp <> '';

alter table public.pydsa_progress enable row level security;   -- no policies = no direct access
revoke all on public.pydsa_progress from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on public.pydsa_progress from anon, authenticated';
  end if;
end $$;

-- public id = first 8 hex chars of sha256(code), same as the website computes
create or replace function public.pydsa_id(p_code text) returns text
language sql immutable as $$
  select upper(substr(encode(sha256(convert_to(upper(trim(p_code)), 'UTF8')), 'hex'), 1, 8))
$$;

create or replace function public.pydsa_key(p_code text) returns text
language sql immutable as $$
  select encode(sha256(convert_to(upper(trim(p_code)) || ':pydsa-key', 'UTF8')), 'hex')
$$;

-- p_last / p_last_at: the most recently solved problem (optional, for the activity feed)
create or replace function public.pydsa_save(p_code text, p_name text, p_grp text, p_bits text, p_solved int,
                                            p_last text default null, p_last_at timestamptz default null)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id  text := pydsa_id(p_code);
  v_key text := pydsa_key(p_code);
begin
  if upper(trim(p_code)) !~ '^PYDS(-[0-9A-Z]{4}){3}$' then
    raise exception 'invalid access code';
  end if;
  insert into pydsa_progress as p (id, key_hash, name, grp, bits, solved, updated_at, last_seen, last_done, last_done_at)
  values (v_id, v_key, left(coalesce(trim(p_name), ''), 40), lower(left(coalesce(trim(p_grp), ''), 40)),
          left(coalesce(p_bits, ''), 200), greatest(0, least(coalesce(p_solved, 0), 1000)), now(), now(),
          left(coalesce(p_last, ''), 40), least(p_last_at, now()))
  on conflict (id) do update
     set name = excluded.name, grp = excluded.grp, bits = excluded.bits,
         solved = excluded.solved, updated_at = now(), last_seen = now(),
         last_done    = case when excluded.solved = 0 then ''   when p_last is null then p.last_done    else excluded.last_done    end,
         last_done_at = case when excluded.solved = 0 then null when p_last is null then p.last_done_at else excluded.last_done_at end
   where p.key_hash = excluded.key_hash;
  if not found then
    raise exception 'access code does not match this id';
  end if;
  return v_id;
end $$;

-- the first version of this file returned fewer columns here. PostgreSQL can't change that in place, so the old
-- function goes first (functions hold no data)
do $$ begin
  if exists (select 1 from pg_proc where oid = to_regprocedure('public.pydsa_load(text)')
             and pg_get_function_result(oid) not like '%last_done%') then
    execute 'drop function public.pydsa_load(text)';
  end if;
end $$;

create or replace function public.pydsa_load(p_code text)
returns table (id text, name text, grp text, bits text, solved int, updated_at timestamptz,
               last_done text, last_done_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, p.name, p.grp, p.bits, p.solved, p.updated_at, p.last_done, p.last_done_at
  from pydsa_progress p
  where p.id = pydsa_id(p_code) and p.key_hash = pydsa_key(p_code)
$$;

create or replace function public.pydsa_group(p_grp text)
returns table (id text, name text, bits text, solved int, updated_at timestamptz,
               last_seen timestamptz, page text, last_done text, last_done_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, p.name, p.bits, p.solved, p.updated_at, p.last_seen, p.page, p.last_done, p.last_done_at
  from pydsa_progress p
  where p.grp = lower(trim(p_grp)) and p.grp <> ''
  order by p.solved desc, p.updated_at
  limit 200
$$;

-- heartbeat: the site calls this about once a minute while it is open.
-- It only touches an existing row, and only with the right access code.
create or replace function public.pydsa_ping(p_code text, p_page text)
returns void
language sql volatile security definer set search_path = public, pg_temp as $$
  update pydsa_progress
     set last_seen = now(), page = left(coalesce(p_page, ''), 80)
   where id = pydsa_id(p_code) and key_hash = pydsa_key(p_code)
$$;

-- Supabase lets visitors call every new function, so the two helpers are closed for them by name
revoke all on function public.pydsa_id(text) from public;
revoke all on function public.pydsa_key(text) from public;
revoke all on function public.pydsa_save(text, text, text, text, int, text, timestamptz) from public;
revoke all on function public.pydsa_load(text) from public;
revoke all on function public.pydsa_group(text) from public;
revoke all on function public.pydsa_ping(text, text) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.pydsa_id(text), public.pydsa_key(text) from anon, authenticated';
    execute 'grant execute on function public.pydsa_save(text, text, text, text, int, text, timestamptz) to anon, authenticated';
    execute 'grant execute on function public.pydsa_load(text) to anon, authenticated';
    execute 'grant execute on function public.pydsa_group(text) to anon, authenticated';
    execute 'grant execute on function public.pydsa_ping(text, text) to anon, authenticated';
  end if;
end $$;

notify pgrst, 'reload schema';      -- the website can use the functions at once

select 'Ready: the Python DSA group board can use this database.' as result;
