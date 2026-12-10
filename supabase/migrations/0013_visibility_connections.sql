-- Three visibility levels: public (all signed-in users), connections (only GitHub follower/following
-- contacts the owner shares with), private (only the owner). "connections" is enforced here in the
-- database, not in the browser.
--
-- Trust model: a user only ever writes their OWN `connections` rows ("these accounts may see me"),
-- so nobody can grant themselves access to someone else. The browser fills the list from the public
-- GitHub follower/following lists; GitHub ids (not logins) are matched, so a renamed or recycled
-- login cannot hand data to the wrong person.

alter table public.profiles drop constraint profiles_visibility_check;
update public.profiles set visibility = 'connections' where visibility = 'group';
alter table public.profiles
  add constraint profiles_visibility_check check (visibility in ('private', 'connections', 'public'));

create table public.connections (
  owner_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  primary key (owner_id, friend_id),
  check (owner_id <> friend_id)
);
create index connections_friend_id_idx on public.connections (friend_id);

alter table public.connections enable row level security;
create policy connections_select_own on public.connections
  for select to authenticated using (owner_id = (select auth.uid()));
revoke all on public.connections from anon, authenticated;
grant select on public.connections to authenticated;

-- Replaces the caller's list with the signed-up accounts among the given GitHub ids.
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

  select pg_catalog.count(*) into v_count from public.connections c where c.owner_id = v_me;
  return v_count;
end;
$$;
revoke all on function public.set_my_connections(text[]) from public, anon;
grant execute on function public.set_my_connections(text[]) to authenticated;

-- Single source of truth for "may the caller see this person's numbers?".
create or replace function public._can_view_profile(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
     where p.id = p_owner
       and (
         p.id = (select auth.uid())
         or p.visibility = 'public'
         or (
           p.visibility = 'connections'
           and exists (
             select 1 from public.connections c
              where c.owner_id = p.id and c.friend_id = (select auth.uid())
           )
         )
       )
  );
$$;
-- Only the security-definer functions below (running as the owner) call it.
revoke all on function public._can_view_profile(uuid) from public, anon, authenticated;

-- Same body as 0009; only the visibility filter changed.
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
  where public._can_view_profile(p.id)
  group by p.id, p.username, p.avatar_url
  having p_tool is null or coalesce(sum(u.input_tokens + u.output_tokens), 0) > 0
  order by total_tokens desc, coalesce(p.username, '') asc;
$$;

-- Daily rows of one person for the profile view. Empty unless the caller may see them.
-- Hourly counters are never part of this: only the owner can read them.
create or replace function public.get_user_usage(p_user_id uuid, p_days integer default 30)
returns table (
  date date,
  tool text,
  model text,
  input_tokens bigint,
  output_tokens bigint,
  cache_tokens bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with zurich_today as (
    select (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date as d
  )
  select u.date, u.tool, u.model, u.input_tokens, u.output_tokens, u.cache_tokens
    from public.daily_usage u
   cross join zurich_today t
   where u.user_id = p_user_id
     and public._can_view_profile(p_user_id)
     and (p_days is null or u.date >= (t.d - (p_days - 1)))
   order by u.date, u.tool, u.model;
$$;
revoke all on function public.get_user_usage(uuid, integer) from public, anon;
grant execute on function public.get_user_usage(uuid, integer) to authenticated;
