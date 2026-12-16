-- Performance indexes for leaderboard, community usage, and GitHub connection lookups,
-- plus a single-scan rewrite of get_lords() that avoids calling get_leaderboard() 4 times.
-- Preserves exact _can_view_profile visibility semantics and tie-breaking.

create index if not exists daily_usage_date_user_idx
  on public.daily_usage (date, user_id);

create index if not exists daily_usage_tool_date_idx
  on public.daily_usage (tool, date);

create index if not exists profiles_github_id_idx
  on public.profiles (github_id)
  where github_id is not null;

create index if not exists profiles_visibility_idx
  on public.profiles (visibility);

create or replace function public.get_lords()
returns table (title text, user_id uuid, username text, total_tokens bigint, equipped boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with zurich_today as (
    select (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date as d
  ),
  visible as (
    select p.id, p.username, p.equipped_title
      from public.profiles p
     where public._can_view_profile(p.id)
  ),
  totals as (
    select
      v.id as user_id,
      v.username,
      v.equipped_title,
      coalesce(sum(u.input_tokens + u.output_tokens) filter (where u.date >= t.d), 0)::bigint as day_tokens,
      coalesce(sum(u.input_tokens + u.output_tokens) filter (where u.date >= t.d - 6), 0)::bigint as week_tokens,
      coalesce(sum(u.input_tokens + u.output_tokens) filter (where u.date >= t.d - 29), 0)::bigint as month_tokens,
      coalesce(sum(u.input_tokens + u.output_tokens), 0)::bigint as all_tokens
    from visible v
    cross join zurich_today t
    left join public.daily_usage u on u.user_id = v.id
    group by v.id, v.username, v.equipped_title
  ),
  ranked as (
    (select 'day'::text as title, user_id, username, day_tokens as total_tokens, coalesce(equipped_title = 'day', false) as equipped
       from totals where day_tokens > 0 order by day_tokens desc, coalesce(username, '') asc limit 1)
    union all
    (select 'week'::text, user_id, username, week_tokens, coalesce(equipped_title = 'week', false)
       from totals where week_tokens > 0 order by week_tokens desc, coalesce(username, '') asc limit 1)
    union all
    (select 'month'::text, user_id, username, month_tokens, coalesce(equipped_title = 'month', false)
       from totals where month_tokens > 0 order by month_tokens desc, coalesce(username, '') asc limit 1)
    union all
    (select 'tokens'::text, user_id, username, all_tokens, coalesce(equipped_title = 'tokens', false)
       from totals where all_tokens > 0 order by all_tokens desc, coalesce(username, '') asc limit 1)
  )
  select title, user_id, username, total_tokens, equipped from ranked;
$$;

revoke all on function public.get_lords() from public, anon;
grant execute on function public.get_lords() to authenticated;
