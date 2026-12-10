-- Leaderboard can be filtered by tool (claude-code | codex | antigravity). NULL = all tools.
-- The old one-argument overload must go, otherwise calls with only p_days become ambiguous.
drop function if exists public.get_leaderboard(integer);

create or replace function public.get_leaderboard(p_days integer default 30, p_tool text default null)
returns table (
  user_id uuid,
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
    p.username,
    p.avatar_url,
    coalesce(sum(u.input_tokens), 0)::bigint as input_tokens,
    coalesce(sum(u.output_tokens), 0)::bigint as output_tokens,
    coalesce(sum(u.cache_tokens), 0)::bigint as cache_tokens,
    coalesce(sum(u.input_tokens + u.output_tokens + u.cache_tokens), 0)::bigint as total_tokens,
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
  where p.visibility = 'public'
     or p.id = (select auth.uid())
  group by p.id, p.username, p.avatar_url
  -- With a tool filter, hide people who never used that tool in the period.
  having p_tool is null or coalesce(sum(u.input_tokens + u.output_tokens + u.cache_tokens), 0) > 0
  order by total_tokens desc, coalesce(p.username, '') asc;
$$;

revoke all on function public.get_leaderboard(integer, text) from public, anon;
grant execute on function public.get_leaderboard(integer, text) to authenticated;
