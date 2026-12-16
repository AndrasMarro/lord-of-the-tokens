-- Voluntary, self-declared subscription badges on profiles (e.g. Claude Max 20x, ChatGPT Pro),
-- shown on the leaderboard and profile view alongside the owner's chosen visibility level.
-- Empty by default (opt-in). Only allowed plan slugs may be stored, max 6 per profile.

alter table public.profiles
  add column if not exists subscriptions text[] not null default '{}'
  check (
    cardinality(subscriptions) <= 6
    and subscriptions <@ array[
      'claude-pro', 'claude-max-5x', 'claude-max-20x',
      'chatgpt-plus', 'chatgpt-pro',
      'gemini-pro', 'gemini-ultra',
      'grok', 'api', 'free'
    ]::text[]
  );

-- Like visibility and equipped_title, owners may update their own subscriptions only.
grant update (subscriptions) on public.profiles to authenticated;

-- Changing get_leaderboard's return columns requires dropping & recreating it (plus get_lords which calls it).
-- Both bodies stay identical to 0013_visibility_connections.sql and 0015_lords_with_names.sql, adding p.subscriptions.
drop function if exists public.get_lords();
drop function if exists public.get_leaderboard(integer, text);

create function public.get_leaderboard(p_days integer default 30, p_tool text default null)
returns table (
  user_id uuid,
  username text,
  avatar_url text,
  input_tokens bigint,
  output_tokens bigint,
  cache_tokens bigint,
  total_tokens bigint,
  tools text[],
  subscriptions text[]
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
    p.username,
    p.avatar_url,
    coalesce(sum(u.input_tokens), 0)::bigint as input_tokens,
    coalesce(sum(u.output_tokens), 0)::bigint as output_tokens,
    coalesce(sum(u.cache_tokens), 0)::bigint as cache_tokens,
    coalesce(sum(u.input_tokens + u.output_tokens), 0)::bigint as total_tokens,
    coalesce(
      array_agg(distinct u.tool) filter (where u.tool is not null),
      array[]::text[]
    ) as tools,
    p.subscriptions
  from public.profiles p
  cross join zurich_today t
  left join public.daily_usage u
    on u.user_id = p.id
   and (p_days is null or u.date >= (t.d - (p_days - 1)))
   and (p_tool is null or u.tool = p_tool)
  where public._can_view_profile(p.id)
  group by p.id, p.username, p.avatar_url, p.subscriptions
  having p_tool is null or coalesce(sum(u.input_tokens + u.output_tokens), 0) > 0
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
