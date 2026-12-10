-- "Lord of the Day / Week / Month / Tokens": whoever is first on the leaderboard of that range
-- (input + output, all tools, as the caller sees it, so private users stay hidden from others).
-- Owners may equip one of the four titles; it is shown next to their name while they hold it.
alter table public.profiles
  add column if not exists equipped_title text
  check (equipped_title in ('day', 'week', 'month', 'tokens'));

-- Like visibility, the title is the only other profile column its owner may write.
grant update (equipped_title) on public.profiles to authenticated;

create or replace function public.get_lords()
returns table (title text, user_id uuid, total_tokens bigint, equipped boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.title, l.user_id, l.total_tokens, coalesce(p.equipped_title = r.title, false)
  from (values ('day', 1), ('week', 7), ('month', 30), ('tokens', null::integer)) as r(title, days)
  cross join lateral (
    select g.user_id, g.total_tokens from public.get_leaderboard(r.days, null) g limit 1
  ) l
  join public.profiles p on p.id = l.user_id
  where l.total_tokens > 0;
$$;

revoke all on function public.get_lords() from public, anon;
grant execute on function public.get_lords() to authenticated;
