-- Security hardening verification (migration 0024):
-- 1. Token upper bound (> 1e12) rejected by upload_my_usage / upload_usage.
-- 2. Even if INT64_MAX rows exist directly in daily_usage, get_leaderboard / get_lords / get_community_usage do not overflow.
-- 3. set_my_connections does not reveal private or non-reciprocating connections-only users, and connections table is unreadable directly.
-- 4. Leaving 'connections' visibility automatically deletes the user's connections rows via trigger.
-- 5. get_leaderboard returns github_id for rename-safe contact filtering.
-- 6. Explicit table REVOKEs on sync_tokens, daily_usage, profiles, connections.
-- Transactional, rolls back.
begin;

do $$
declare
  a constant uuid := 'd1000000-0000-4000-8000-00000000000a'; -- public
  b constant uuid := 'd1000000-0000-4000-8000-00000000000b'; -- connections
  c constant uuid := 'd1000000-0000-4000-8000-00000000000c'; -- private
  d constant uuid := 'd1000000-0000-4000-8000-00000000000d'; -- attacker
  day text := to_char((now() at time zone 'Europe/Zurich')::date, 'YYYY-MM-DD');
  v_tok text;
  v_gid text;
  v_total bigint;
  v_n int;
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a, 'authenticated', 'authenticated', 'sec-a@example.com', '{"provider_id":"9500001","user_name":"sec_a"}'::jsonb),
    (b, 'authenticated', 'authenticated', 'sec-b@example.com', '{"provider_id":"9500002","user_name":"sec_b"}'::jsonb),
    (c, 'authenticated', 'authenticated', 'sec-c@example.com', '{"provider_id":"9500003","user_name":"sec_c"}'::jsonb),
    (d, 'authenticated', 'authenticated', 'sec-d@example.com', '{"provider_id":"9500004","user_name":"sec_d"}'::jsonb);

  update public.profiles set visibility = 'public' where id in (a, d);
  update public.profiles set visibility = 'connections' where id = b;
  update public.profiles set visibility = 'private' where id = c;

  -- 1. Upper bound on token counts (> 1e12 rejected; 1e12 accepted)
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', d::text, 'role', 'authenticated')::text, true);

  begin
    perform public.upload_my_usage(jsonb_build_array(jsonb_build_object(
      'date', day, 'tool', 'claude-code', 'model', 'm',
      'input_tokens', 1000000000001, 'output_tokens', 0, 'cache_tokens', 0
    )));
    assert false, 'input_tokens > 1e12 must be rejected';
  exception when raise_exception then
    assert sqlerrm = 'invalid tokens', format('unexpected error: %s', sqlerrm);
  end;

  begin
    perform public.upload_my_usage(jsonb_build_array(jsonb_build_object(
      'date', day, 'tool', 'claude-code', 'model', 'm',
      'input_tokens', 9223372036854775808, 'output_tokens', 0, 'cache_tokens', 0
    )));
    assert false, 'input_tokens > INT64_MAX must be rejected cleanly';
  exception when raise_exception then
    assert sqlerrm = 'invalid tokens', format('unexpected error: %s', sqlerrm);
  end;

  v_tok := public.create_sync_token();
  assert public.upload_usage(v_tok, jsonb_build_array(jsonb_build_object(
    'date', day, 'tool', 'claude-code', 'model', 'm',
    'input_tokens', 1000000000000, 'output_tokens', 10, 'cache_tokens', 0
  ))) = 1, 'exact 1e12 boundary should be accepted';

  -- 2. Overflow-safe aggregation even if extreme INT64_MAX rows exist directly in daily_usage
  reset role;
  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens) values
    (a, day::date, 'claude-code', 'overflow-test', 9223372036854775807, 100, 9223372036854775807);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', d::text, 'role', 'authenticated')::text, true);

  select github_id, total_tokens into v_gid, v_total from public.get_leaderboard(30, null) where user_id = a;
  assert v_gid = '9500001', format('expected github_id 9500001, got %s', v_gid);
  assert v_total = 9223372036854775807, format('expected clamped INT64_MAX, got %s', v_total);

  select l.total_tokens into v_total from public.get_lords() l where l.title = 'tokens' and l.user_id = a;
  assert v_total = 9223372036854775807, format('get_lords must clamp to INT64_MAX, got %s', v_total);
  perform * from public.get_community_usage(30);

  -- 3. No existence oracle in set_my_connections and no direct SELECT on public.connections
  assert public.set_my_connections(array['9500002', '9500003']) = 0,
    'private and non-reciprocating connections-only users must not be counted by set_my_connections';
  assert public.set_my_connections(array['9500001', '9500002', '9500003']) = 1,
    'only already-visible public user A should be counted';

  begin
    perform * from public.connections;
    assert false, 'direct SELECT on public.connections must be denied';
  exception when insufficient_privilege then null;
  end;

  -- 4. Visibility trigger atomically removes connections when leaving 'connections'
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  assert public.set_my_connections(array['9500001']) = 1, 'B links public A';
  update public.profiles set visibility = 'private' where id = b;

  reset role;
  select count(*) into v_n from public.connections where owner_id = b;
  assert v_n = 0, format('trigger must clear B connections on leaving connections visibility, left %s', v_n);

  -- 5. Defense-in-depth table grants
  assert not has_table_privilege('authenticated', 'public.sync_tokens', 'select'), 'authenticated must not select sync_tokens';
  assert not has_table_privilege('authenticated', 'public.connections', 'select'), 'authenticated must not select connections';
  assert not has_table_privilege('authenticated', 'public.daily_usage', 'insert'), 'authenticated must not insert daily_usage';
  assert not has_table_privilege('authenticated', 'public.daily_usage', 'delete'), 'authenticated must not delete daily_usage';
  assert not has_table_privilege('authenticated', 'public.profiles', 'delete'), 'authenticated must not delete profiles';
  assert not has_function_privilege('authenticated', 'public.handle_visibility_change()', 'execute'), 'trigger function must not be callable';
end $$;

rollback;
select 'ok' as security_hardening_test;
