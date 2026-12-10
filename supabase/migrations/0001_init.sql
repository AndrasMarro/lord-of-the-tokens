-- Phase 1 initial schema: profiles, sync_tokens, daily_usage, RLS, trigger, and RPCs

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  github_id text,
  username text,
  avatar_url text,
  visibility text not null default 'private'
    check (visibility in ('private', 'group', 'public'))
);

create table public.sync_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text unique not null,
  created_at timestamptz not null default pg_catalog.now()
);

create table public.daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  tool text not null,
  model text not null,
  input_tokens bigint not null check (input_tokens >= 0),
  output_tokens bigint not null check (output_tokens >= 0),
  cache_tokens bigint not null check (cache_tokens >= 0),
  primary key (user_id, date, tool, model)
);

-- Enable Row Level Security on all tables
alter table public.profiles enable row level security;
alter table public.sync_tokens enable row level security;
alter table public.daily_usage enable row level security;

-- Profiles: users can only read and update their own profile
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Daily usage: users can only read their own rows; writes happen solely via upload_usage RPC
create policy "daily_usage_select_own"
  on public.daily_usage
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- sync_tokens has no RLS policies on purpose: never directly readable or writable via PostgREST

-- Trigger: create profile from auth.users metadata without copying email
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, github_id, username, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'provider_id',
    coalesce(
      new.raw_user_meta_data ->> 'user_name',
      new.raw_user_meta_data ->> 'preferred_username'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- RPC: generate or rotate a personal sync token (returns plaintext once; stores SHA-256 hex hash)
create or replace function public.create_sync_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_token text;
  v_hash text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  v_token := pg_catalog.replace(
    pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text,
    '-',
    ''
  );
  v_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(v_token, 'utf8')),
    'hex'
  );

  insert into public.sync_tokens (user_id, token_hash, created_at)
  values (v_user_id, v_hash, pg_catalog.now())
  on conflict (user_id) do update
    set token_hash = excluded.token_hash,
        created_at = excluded.created_at;

  return v_token;
end;
$$;

revoke all on function public.create_sync_token() from public;
grant execute on function public.create_sync_token() to authenticated;

-- RPC: validate sync token hash and upsert daily usage rows
create or replace function public.upload_usage(p_token text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_user_id uuid;
  v_count integer := 0;
begin
  if p_token is null or pg_catalog.length(p_token) = 0 then
    raise exception 'invalid token';
  end if;

  v_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(p_token, 'utf8')),
    'hex'
  );

  select user_id
    into v_user_id
    from public.sync_tokens
   where token_hash = v_hash;

  if v_user_id is null then
    raise exception 'invalid token';
  end if;

  if p_rows is null or pg_catalog.jsonb_typeof(p_rows) <> 'array' then
    raise exception 'invalid rows payload';
  end if;

  if pg_catalog.jsonb_array_length(p_rows) = 0 then
    return 0;
  end if;

  insert into public.daily_usage (
    user_id,
    date,
    tool,
    model,
    input_tokens,
    output_tokens,
    cache_tokens
  )
  select
    v_user_id,
    r.date,
    r.tool,
    r.model,
    r.input_tokens,
    r.output_tokens,
    r.cache_tokens
  from pg_catalog.jsonb_to_recordset(p_rows) as r(
    date date,
    tool text,
    model text,
    input_tokens bigint,
    output_tokens bigint,
    cache_tokens bigint
  )
  on conflict (user_id, date, tool, model) do update
    set input_tokens = excluded.input_tokens,
        output_tokens = excluded.output_tokens,
        cache_tokens = excluded.cache_tokens;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.upload_usage(text, jsonb) from public;
grant execute on function public.upload_usage(text, jsonb) to anon, authenticated;
