-- The awards list in the account settings names the current holder, so get_lords also returns the user name.
-- The return type changes, so the function is dropped and created again (grants included).
drop function if exists public.get_lords();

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
