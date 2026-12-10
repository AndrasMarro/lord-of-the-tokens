-- Most used by the community: counts only visible people, no cache, range, access rights. Transactional, rolls back.
-- Test tool and model names are made up, so real data cannot change the outcome.
begin;

do $$
declare
  a constant uuid := 'c2000000-0000-4000-8000-00000000000a';
  b constant uuid := 'c2000000-0000-4000-8000-00000000000b';
  c constant uuid := 'c2000000-0000-4000-8000-00000000000c';
  d date := (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date;
  n bigint;
  k bigint;
  u int;
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a, 'authenticated', 'authenticated', 'comm-a@example.com', '{"provider_id":"9101","user_name":"comm_a"}'::jsonb),
    (b, 'authenticated', 'authenticated', 'comm-b@example.com', '{"provider_id":"9102","user_name":"comm_b"}'::jsonb),
    (c, 'authenticated', 'authenticated', 'comm-c@example.com', '{"provider_id":"9103","user_name":"comm_c"}'::jsonb);
  update public.profiles set visibility = 'public' where id in (a, b);
  update public.profiles set visibility = 'private' where id = c;

  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens) values
    (a, d,      'zz-tool', 'zz-m1', 60, 40, 999),       -- 100 counted, cache is not
    (a, d - 40, 'zz-tool', 'zz-m1', 5000, 0, 0),        -- outside 30 days
    (b, d,      'zz-tool', 'zz-m1', 30, 20, 0),         -- 50
    (b, d,      'zz-tool', 'zz-m2', 7, 0, 0),           -- 7
    (c, d,      'zz-tool', 'zz-m1', 1000000, 0, 0),     -- private: only C sees it
    (a, d,      'zz-tool2', 'ZZ.M3', 11, 0, 0),         -- the same model written two ways: one row, two people
    (b, d,      'zz-tool2', 'zz-m3', 4, 0, 0);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);

  select total_tokens, users into n, u from public.get_community_usage(30) where kind = 'tool' and tool = 'zz-tool';
  assert n = 157 and u = 2, format('tool total must be 157 by 2 people, got %s by %s', n, u);
  select total_tokens, users into n, u from public.get_community_usage(30) where kind = 'model' and model = 'zz-m1';
  assert n = 150 and u = 2, format('model zz-m1 must be 150 by 2 people, got %s by %s', n, u);
  select total_tokens, users into n, u from public.get_community_usage(30) where kind = 'model' and model = 'zz-m2';
  assert n = 7 and u = 1, 'model zz-m2 must be 7 by 1 person';

  select count(*), max(total_tokens), max(users) into n, k, u from public.get_community_usage(30) where kind = 'model' and tool = 'zz-tool2';
  assert n = 1 and k = 15 and u = 2, format('spellings must merge into one model row of 15 by 2 people, got %s rows, %s by %s', n, k, u);

  select total_tokens into n from public.get_community_usage(null) where kind = 'model' and model = 'zz-m1';
  assert n = 5150, format('all time must include the old day, got %s', n);

  -- Rows are tool rows first, then model rows, biggest first
  select count(*) into n from (select kind, total_tokens, lag(kind) over (order by ordinality) pk, lag(total_tokens) over (order by ordinality) pt
    from public.get_community_usage(30) with ordinality) s where pk = kind and pt < total_tokens;
  assert n = 0, 'rows must be sorted by size inside each kind';

  -- C sees the own private numbers too
  perform set_config('request.jwt.claims', json_build_object('sub', c::text, 'role', 'authenticated')::text, true);
  select total_tokens into n from public.get_community_usage(30) where kind = 'tool' and tool = 'zz-tool';
  assert n = 157 + 1000000 - 0, format('C must see the own private usage, got %s', n);

  -- B goes to "connections only" without a connection to A: A no longer sees B
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  update public.profiles set visibility = 'connections' where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  select total_tokens, users into n, u from public.get_community_usage(30) where kind = 'model' and model = 'zz-m1';
  assert n = 100 and u = 1, format('without a connection B must not count, got %s by %s', n, u);

  -- Not signed in: no access
  execute 'set local role anon';
  begin
    perform * from public.get_community_usage(30);
    assert false, 'anon must not call get_community_usage';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
select 'ok' as community_test, (select count(*) from auth.users where email like 'comm-%@example.com') as leftovers;
