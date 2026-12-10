-- Lord titles: holders per range, equipping, visibility. Transactional, rolls back.
-- Test totals (1e15 and up) beat any real user, so the real data cannot change the outcome.
begin;

do $$
declare
  a constant uuid := 'c1000000-0000-4000-8000-00000000000a';
  b constant uuid := 'c1000000-0000-4000-8000-00000000000b';
  c constant uuid := 'c1000000-0000-4000-8000-00000000000c';
  d date := (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date;
  n int;
  holder uuid;
  flag boolean;
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a, 'authenticated', 'authenticated', 'lord-a@example.com', '{"provider_id":"9001","user_name":"lord_a"}'::jsonb),
    (b, 'authenticated', 'authenticated', 'lord-b@example.com', '{"provider_id":"9002","user_name":"lord_b"}'::jsonb),
    (c, 'authenticated', 'authenticated', 'lord-c@example.com', '{"provider_id":"9003","user_name":"lord_c"}'::jsonb);
  update public.profiles set visibility = 'public' where id in (a, b, c);

  -- A: today (day lord) and long ago (all-time lord). B: 6 days ago (week lord). C: 25 days ago (month lord).
  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens) values
    (a, d,       'claude-code', 'm', 1000000000000000, 0, 0),
    (a, '2025-01-01', 'claude-code', 'm', 100000000000000000, 0, 0),
    (b, d - 6,   'claude-code', 'm', 20000000000000000, 0, 0),
    (c, d - 25,  'claude-code', 'm', 50000000000000000, 0, 0);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);

  select count(*) into n from public.get_lords();
  assert n = 4, format('expected 4 titles, got %s', n);
  select user_id into holder from public.get_lords() where title = 'day';    assert holder = a, 'day lord must be A';
  select user_id into holder from public.get_lords() where title = 'week';   assert holder = b, 'week lord must be B';
  select user_id into holder from public.get_lords() where title = 'month';  assert holder = c, 'month lord must be C';
  select user_id into holder from public.get_lords() where title = 'tokens'; assert holder = a, 'tokens lord must be A';
  select count(*) into n from public.get_lords() where title = 'day' and username = 'lord_a';
  assert n = 1, 'holder name must be returned';
  select count(*) into n from public.get_lords() where equipped;
  assert n = 0, 'nothing is equipped yet';

  -- Equipping: only a known title, only on the own row
  update public.profiles set equipped_title = 'day' where id = a;
  select equipped into flag from public.get_lords() where title = 'day';
  assert flag, 'equipped day title must be flagged';
  select equipped into flag from public.get_lords() where title = 'tokens';
  assert not flag, 'only the equipped title is flagged, not A''s other one';

  begin
    update public.profiles set equipped_title = 'emperor' where id = a;
    assert false, 'unknown title must be rejected';
  exception when check_violation then null;
  end;

  update public.profiles set equipped_title = 'week' where id = b;
  get diagnostics n = row_count;
  assert n = 0, 'A must not change B''s title';

  -- Visibility: B goes private. Others no longer see B as week lord, B still sees self.
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  update public.profiles set visibility = 'private' where id = b;

  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  select user_id into holder from public.get_lords() where title = 'week';
  assert holder = a, 'private B must not be week lord for A';

  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  select user_id into holder from public.get_lords() where title = 'week';
  assert holder = b, 'B still sees self as week lord';

  -- anon has no access
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{}', true);
  begin
    perform public.get_lords();
    assert false, 'anon must not call get_lords';
  exception when insufficient_privilege then null;
  end;
end;
$$;

rollback;
