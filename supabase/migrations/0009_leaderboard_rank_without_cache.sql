-- Rank by input + output tokens only. Cache reads dominate raw totals (~90%) and are
-- billed/counted differently per tool, so they would skew cross-tool comparisons.
-- cache_tokens stays in the result for display.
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
    coalesce(sum(u.input_tokens + u.output_tokens), 0)::bigint as total_tokens,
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
  having p_tool is null or coalesce(sum(u.input_tokens + u.output_tokens), 0) > 0
  order by total_tokens desc, coalesce(p.username, '') asc;
$$;
