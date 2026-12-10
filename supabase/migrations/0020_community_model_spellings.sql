-- Same function as 0017, but the model spellings are merged ("claude-opus-5.5" and "claude-opus-5-5" are one model;
-- the web app does the same with canonModel in series.ts), so the number of people stays exact.
-- Most used by the community: tokens (input + output, no cache) and number of people per tool and per model.
-- Only profiles the caller may see are counted (_can_view_profile), so nobody's numbers leak into the totals.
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
    select u.user_id, u.tool, pg_catalog.regexp_replace(pg_catalog.lower(u.model), '[._\s]+', '-', 'g') as model, u.input_tokens + u.output_tokens as tokens
      from public.daily_usage u
      cross join zurich_today t
      join visible v on v.id = u.user_id
     where (p_days is null or u.date >= (t.d - (p_days - 1)))
       and u.input_tokens + u.output_tokens > 0
  )
  select 'tool'::text as kind, g.tool, null::text as model, g.total, g.users
    from (select tool, sum(tokens)::bigint as total, count(distinct user_id)::integer as users from usage group by tool) g
  union all
  select 'model'::text, g.tool, g.model, g.total, g.users
    from (select tool, model, sum(tokens)::bigint as total, count(distinct user_id)::integer as users from usage group by tool, model) g
  order by 1, 4 desc;
$$;

revoke all on function public.get_community_usage(integer) from public, anon;
grant execute on function public.get_community_usage(integer) to authenticated;
