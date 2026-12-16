-- Visibility levels (public / connections / private): who sees whom, spoofing, direction,
-- replacing the list, privileges and account deletion. One transaction, rolled back.
begin;
do $$
declare
  a constant uuid := 'cccccccc-0000-4000-8000-00000000000a'; -- public
  b constant uuid := 'cccccccc-0000-4000-8000-00000000000b'; -- connections
  c constant uuid := 'cccccccc-0000-4000-8000-00000000000c'; -- private
  d constant uuid := 'cccccccc-0000-4000-8000-00000000000d'; -- stranger
  ids uuid[]; n int;
  day text := to_char((now() at time zone 'Europe/Zurich')::date, 'YYYY-MM-DD');
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a,'authenticated','authenticated','va@example.com','{"user_name":"vis-a","provider_id":"9000001"}'::jsonb),
    (b,'authenticated','authenticated','vb@example.com','{"user_name":"vis-b","provider_id":"9000002"}'::jsonb),
    (c,'authenticated','authenticated','vc@example.com','{"user_name":"vis-c","provider_id":"9000003"}'::jsonb),
    (d,'authenticated','authenticated','vd@example.com','{"user_name":"vis-d","provider_id":"9000004"}'::jsonb);
  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens)
    select u, day::date, 'claude-code', 'm', 10, 5, 99 from unnest(array[a,b,c,d]) u;
  update public.profiles set visibility = 'public' where id = a;
  update public.profiles set visibility = 'connections' where id = b;
  update public.profiles set visibility = 'private' where id = c;

  -- the check constraint knows the three levels and nothing else
  begin
    update public.profiles set visibility = 'group' where id = d;
    assert false, 'group must no longer be accepted';
  exception when check_violation then null; end;

  -- as D (no connections at all): sees public A and self, not B (connections) or C (private)
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', d::text,'role','authenticated')::text, true);
  select array_agg(user_id) into ids from public.get_leaderboard(30, null);
  assert a = any(ids) and d = any(ids), 'D sees public A and self';
  assert not (b = any(ids)), 'D must not see connections-only B yet';
  assert not (c = any(ids)), 'D must not see private C';
  assert (select count(*) from public.get_user_usage(a, 30)) = 1, 'public A readable';
  assert (select count(*) from public.get_user_usage(b, 30)) = 0, 'B unreadable without link';
  assert (select count(*) from public.get_user_usage(c, 30)) = 0, 'C unreadable';

  -- spoofing & non-oracle: D claiming B (connections) or C (private) reveals 0 matches and grants no access
  assert public.set_my_connections(array['9000002','9000003']) = 0, 'unviewable users must not be revealed by set_my_connections';
  select array_agg(user_id) into ids from public.get_leaderboard(30, null);
  assert not (b = any(ids)) and not (c = any(ids)), 'claiming someone does not grant access to them';

  -- B shares with D -> D sees B, but still not C
  perform set_config('request.jwt.claims', json_build_object('sub', b::text,'role','authenticated')::text, true);
  assert public.set_my_connections(array['9000004','9999999', '9000002']) = 1, 'unknown ids and own id are ignored';
  perform set_config('request.jwt.claims', json_build_object('sub', d::text,'role','authenticated')::text, true);
  select array_agg(user_id) into ids from public.get_leaderboard(30, null);
  assert b = any(ids), 'D now sees B';
  assert not (c = any(ids)), 'D still does not see private C';
  assert (select count(*) from public.get_user_usage(b, 30)) = 1, 'B readable after sharing';

  -- direction matters: B lists D, but D (now "connections") lists nobody -> B must not see D.
  -- (D listed B and C in the spoofing step above, so D clears that list first.)
  perform set_config('request.jwt.claims', json_build_object('sub', d::text,'role','authenticated')::text, true);
  assert public.set_my_connections(array[]::text[]) = 0, 'D clears its list';
  reset role;
  update public.profiles set visibility = 'connections' where id = d;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', b::text,'role','authenticated')::text, true);
  select array_agg(user_id) into ids from public.get_leaderboard(30, null);
  assert not (d = any(ids)), 'B listed D, but D did not list B: B must not see D';
  assert b = any(ids), 'B always sees itself';

  -- replacing the list removes access again
  assert public.set_my_connections(array[]::text[]) = 0, 'empty list clears';
  perform set_config('request.jwt.claims', json_build_object('sub', d::text,'role','authenticated')::text, true);
  select array_agg(user_id) into ids from public.get_leaderboard(30, null);
  assert not (b = any(ids)), 'D loses B after B cleared the list';

  -- invalid input
  begin perform public.set_my_connections(null); assert false, 'null rejected';
  exception when others then assert position('invalid ids' in sqlerrm) > 0, sqlerrm; end;
  begin perform public.set_my_connections(array_fill('1'::text, array[5001])); assert false, 'too many rejected';
  exception when others then assert position('invalid ids' in sqlerrm) > 0, sqlerrm; end;

  -- table access: no direct reads or writes (prevents UUID enumeration)
  begin
    perform count(*) from public.connections;
    assert false, 'direct select on connections must be denied';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.connections (owner_id, friend_id) values (d, a);
    assert false, 'direct insert must be denied';
  exception when insufficient_privilege then null; end;

  -- anon may call none of it
  reset role; set local role anon;
  begin perform public.get_user_usage(a, 30); assert false, 'anon get_user_usage';
  exception when insufficient_privilege then null; end;
  begin perform public.set_my_connections(array['1']); assert false, 'anon set_my_connections';
  exception when insufficient_privilege then null; end;
  begin perform public._can_view_profile(a); assert false, 'anon _can_view_profile';
  exception when insufficient_privilege then null; end;
  reset role; set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', d::text,'role','authenticated')::text, true);
  begin perform public._can_view_profile(a); assert false, 'authenticated _can_view_profile';
  exception when insufficient_privilege then null; end;

  -- deleting an account removes its connection rows in both directions
  reset role;
  insert into public.connections (owner_id, friend_id) values (a, b), (b, a), (c, d);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', b::text,'role','authenticated')::text, true);
  perform public.delete_my_account();
  reset role;
  select count(*) into n from public.connections where owner_id = b or friend_id = b;
  assert n = 0, 'connections of a deleted account are gone';
  assert (select count(*) from public.connections where owner_id = c) = 1, 'others keep theirs';
end $$;
rollback;
select 'ok' as result, (select count(*) from auth.users where id::text like 'cccccccc-0000-4000-8000-%') as leftovers;
