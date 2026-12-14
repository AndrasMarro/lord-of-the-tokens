-- Security hardening migration:
-- 1. Bound per-row token counts in _upsert_usage (<= 1e12) and aggregate safely via numeric
--    in get_leaderboard / get_community_usage to prevent global bigint-overflow DoS.
-- 2. Eliminate the private/connections account-existence & UUID oracle on public.connections:
--    revoke direct SELECT on connections and only count profiles the caller may already view
--    in set_my_connections' return value.
-- 3. Atomically delete a user's connections rows via trigger when visibility leaves 'connections'.
-- 4. Return github_id on get_leaderboard so the client can match contacts by immutable GitHub ID.
-- 5. Defense-in-depth REVOKEs on sync_tokens, daily_usage, profiles and connections.

-- 1. Defense-in-depth table privileges (RLS already blocks direct writes/reads, make grants explicit too)
revoke all on table public.sync_tokens from public, anon, authenticated;
revoke insert, update, delete, truncate on table public.daily_usage from public, anon, authenticated;
revoke insert, delete, truncate on table public.profiles from public, anon, authenticated;

drop policy if exists connections_select_own on public.connections;
revoke all on table public.connections from public, anon, authenticated;

-- 2. Trigger: automatically remove a user's connections whenever visibility leaves 'connections'
create or replace function public.handle_visibility_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.connections where owner_id = new.id;
  return new;
end;
$$;

revoke all on function public.handle_visibility_change() from public, anon, authenticated;

drop trigger if exists on_profile_visibility_change on public.profiles;
create trigger on_profile_visibility_change
  after update of visibility on public.profiles
  for each row
  when (old.visibility = 'connections' and new.visibility <> 'connections')
  execute function public.handle_visibility_change();

-- 3. Hardened set_my_connections: still links matching friends so they may view v_me,
--    but only counts profiles v_me is already allowed to see (_can_view_profile), so strangers
--    cannot use it as an existence oracle for private or non-reciprocating connections-only users.
create or replace function public.set_my_connections(p_github_ids text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_count integer;
begin
  if v_me is null then
    raise exception 'not authenticated';
  end if;
  if p_github_ids is null or pg_catalog.cardinality(p_github_ids) > 5000 then
    raise exception 'invalid ids';
  end if;

  delete from public.connections c
   where c.owner_id = v_me
     and c.friend_id not in (select p.id from public.profiles p where p.github_id = any (p_github_ids));

  insert into public.connections (owner_id, friend_id)
  select v_me, p.id
    from public.profiles p
   where p.github_id = any (p_github_ids) and p.id <> v_me
  on conflict do nothing;

  select pg_catalog.count(*)
    into v_count
    from public.connections c
   where c.owner_id = v_me
     and public._can_view_profile(c.friend_id);

  return v_count;
end;
$$;

revoke all on function public.set_my_connections(text[]) from public, anon;
grant execute on function public.set_my_connections(text[]) to authenticated;

-- 4. Hardened _upsert_usage (starting from 0016): reject absurd per-row token counts (> 1e12)
--    before casting to bigint, while keeping negative values hitting the table's CHECK constraint.
create or replace function public._upsert_usage(p_user_id uuid, p_rows jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer := 0;
  v_hourly integer := 0;
  v_max_tokens constant numeric := 1000000000000;
begin
  if p_rows is null or pg_catalog.jsonb_typeof(p_rows) <> 'array' then
    raise exception 'invalid rows payload';
  end if;
  if pg_catalog.jsonb_array_length(p_rows) = 0 then
    return 0;
  end if;
  if pg_catalog.jsonb_array_length(p_rows) > 5000 then
    raise exception 'too many rows';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text)
    where r.tool is null or r.tool not in ('claude-code', 'codex', 'antigravity', 'grok', 'perplexity')
  ) then
    raise exception 'invalid tool';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text)
    where r.date is null
       or r.date < date '2024-01-01'
       or r.date > (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date + 1
  ) then
    raise exception 'invalid date';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text)
    where r.model is null or pg_catalog.length(r.model) not between 1 and 200
  ) then
    raise exception 'invalid model';
  end if;

  -- Reject null, fractional, or > 1e12 token counts before bigint casting (negative values fall through to CHECK).
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(
      input_tokens numeric, output_tokens numeric, cache_tokens numeric
    )
    where r.input_tokens is null
       or r.output_tokens is null
       or r.cache_tokens is null
       or r.input_tokens <> pg_catalog.trunc(r.input_tokens)
       or r.output_tokens <> pg_catalog.trunc(r.output_tokens)
       or r.cache_tokens <> pg_catalog.trunc(r.cache_tokens)
       or r.input_tokens > v_max_tokens
       or r.output_tokens > v_max_tokens
       or r.cache_tokens > v_max_tokens
  ) then
    raise exception 'invalid tokens';
  end if;

  -- hours is optional: absent or null is fine, otherwise an object with keys 0..23 and whole, non-negative numbers.
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(hours jsonb)
    where r.hours is not null
      and pg_catalog.jsonb_typeof(r.hours) <> 'null'
      and (
        pg_catalog.jsonb_typeof(r.hours) <> 'object'
        or exists (
          select 1
          from pg_catalog.jsonb_each(r.hours) as h(key, value)
          where h.key !~ '^([0-9]|1[0-9]|2[0-3])$'
             or pg_catalog.jsonb_typeof(h.value) <> 'number'
             or h.value::text !~ '^[0-9]{1,12}$'
        )
      )
  ) then
    raise exception 'invalid hours';
  end if;

  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens)
  select p_user_id, r.date, r.tool, r.model, r.input_tokens, r.output_tokens, r.cache_tokens
  from pg_catalog.jsonb_to_recordset(p_rows) as r(
    date date, tool text, model text,
    input_tokens bigint, output_tokens bigint, cache_tokens bigint
  )
  on conflict (user_id, date, tool, model) do update
    set input_tokens = greatest(daily_usage.input_tokens, excluded.input_tokens),
        output_tokens = greatest(daily_usage.output_tokens, excluded.output_tokens),
        cache_tokens = greatest(daily_usage.cache_tokens, excluded.cache_tokens)
    where (
      greatest(daily_usage.input_tokens, excluded.input_tokens),
      greatest(daily_usage.output_tokens, excluded.output_tokens),
      greatest(daily_usage.cache_tokens, excluded.cache_tokens)
    ) is distinct from (
      daily_usage.input_tokens,
      daily_usage.output_tokens,
      daily_usage.cache_tokens
    );

  get diagnostics v_count = row_count;

  insert into public.hourly_usage (user_id, date, tool, model, hour, tokens)
  select p_user_id, r.date, r.tool, r.model, h.key::smallint, h.value::bigint
  from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text, hours jsonb)
  cross join lateral pg_catalog.jsonb_each_text(
    case when pg_catalog.jsonb_typeof(r.hours) = 'object' then r.hours else '{}'::jsonb end
  ) as h(key, value)
  on conflict (user_id, date, tool, model, hour) do update
    set tokens = excluded.tokens
    where excluded.tokens > hourly_usage.tokens;

  get diagnostics v_hourly = row_count;
  return v_count + v_hourly;
end;
$$;

revoke all on function public._upsert_usage(uuid, jsonb) from public, anon, authenticated;

-- 5. Overflow-safe get_leaderboard (with github_id for rename-safe contact filtering) and get_lords.
--    get_lords depends on get_leaderboard, so drop and recreate both together with explicit grants.
drop function if exists public.get_lords();
drop function if exists public.get_leaderboard(integer, text);

create function public.get_leaderboard(p_days integer default 30, p_tool text default null)
returns table (
  user_id uuid,
  github_id text,
  username text,
  avatar_url text,
  input_tokens bigint,
  output_tokens bigint,
  cache_tokens bigint,
  total_tokens bigint,
  tools text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  with zurich_today as (
    select (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date as d
  )
  select
    p.id as user_id,
    p.github_id,
    p.username,
    p.avatar_url,
    least(coalesce(sum(u.input_tokens::numeric), 0), 9223372036854775807::numeric)::bigint as input_tokens,
    least(coalesce(sum(u.output_tokens::numeric), 0), 9223372036854775807::numeric)::bigint as output_tokens,
    least(coalesce(sum(u.cache_tokens::numeric), 0), 9223372036854775807::numeric)::bigint as cache_tokens,
    least(coalesce(sum(u.input_tokens::numeric + u.output_tokens::numeric), 0), 9223372036854775807::numeric)::bigint as total_tokens,
    coalesce(
      array_agg(distinct u.tool) filter (where u.tool is not null),
      array[]::text[]
    ) as tools
  from public.profiles p
  cross join zurich_today t
  left join public.daily_usage u
    on u.user_id = p.id
   and (p_days is null or u.date >= (t.d - (p_days - 1)))
   and (p_tool is null or u.tool = p_tool)
  where public._can_view_profile(p.id)
  group by p.id, p.github_id, p.username, p.avatar_url
  having p_tool is null or coalesce(sum(u.input_tokens::numeric + u.output_tokens::numeric), 0) > 0
  order by total_tokens desc, coalesce(p.username, '') asc;
$$;

revoke all on function public.get_leaderboard(integer, text) from public, anon;
grant execute on function public.get_leaderboard(integer, text) to authenticated;

create function public.get_lords()
returns table (title text, user_id uuid, username text, total_tokens bigint, equipped boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.title, l.user_id, p.username, l.total_tokens, coalesce(p.equipped_title = r.title, false)
  from (values ('day', 1), ('week', 7), ('month', 30), ('tokens', null::integer)) as r(title, days)
  cross join lateral (
    select g.user_id, g.total_tokens from public.get_leaderboard(r.days, null) g limit 1
  ) l
  join public.profiles p on p.id = l.user_id
  where l.total_tokens > 0;
$$;

revoke all on function public.get_lords() from public, anon;
grant execute on function public.get_lords() to authenticated;

-- 6. Overflow-safe get_community_usage (starting from 0020)
create or replace function public.get_community_usage(p_days integer default 30)
returns table (kind text, tool text, model text, total_tokens bigint, users integer)
language sql
stable
security definer
set search_path = ''
as $$
  with zurich_today as (
    select (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date as d
  ),
  visible as (
    select p.id from public.profiles p where public._can_view_profile(p.id)
  ),
  usage as (
    select
      u.user_id,
      u.tool,
      pg_catalog.regexp_replace(pg_catalog.lower(u.model), '[._\s]+', '-', 'g') as model,
      u.input_tokens::numeric + u.output_tokens::numeric as tokens
      from public.daily_usage u
      cross join zurich_today t
      join visible v on v.id = u.user_id
     where (p_days is null or u.date >= (t.d - (p_days - 1)))
       and (u.input_tokens::numeric + u.output_tokens::numeric) > 0
  )
  select 'tool'::text as kind, g.tool, null::text as model, g.total, g.users
    from (
      select tool, least(sum(tokens), 9223372036854775807::numeric)::bigint as total, count(distinct user_id)::integer as users
        from usage
       group by tool
    ) g
  union all
  select 'model'::text, g.tool, g.model, g.total, g.users
    from (
      select tool, model, least(sum(tokens), 9223372036854775807::numeric)::bigint as total, count(distinct user_id)::integer as users
        from usage
       group by tool, model
    ) g
  order by 1, 4 desc;
$$;

revoke all on function public.get_community_usage(integer) from public, anon;
grant execute on function public.get_community_usage(integer) to authenticated;
