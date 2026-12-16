-- Verifies migration 0022 indexes, exact parity between single-scan get_lords() and get_leaderboard(),
-- and scale/cardinality accuracy across 200 synthetic users (2,000 daily rows).
-- Transactional, rolls back cleanly.
begin;

do $$
declare
  idx_count int;
  a constant uuid := 'f2000000-0000-4000-8000-00000000000a';
  b constant uuid := 'f2000000-0000-4000-8000-00000000000b';
  d date := (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date;
  lb_top uuid;
  lord_top uuid;
  lb_count int;
  comm_tools int;
  r record;
  i int;
  u uuid;
begin
  -- 1. All four indexes from 0022 exist
  select count(*) into idx_count
    from pg_indexes
   where schemaname = 'public'
     and indexname in (
       'daily_usage_date_user_idx',
       'daily_usage_tool_date_idx',
       'profiles_github_id_idx',
       'profiles_visibility_idx'
     );
  assert idx_count = 4, format('expected 4 perf indexes, found %s', idx_count);

  -- 2. Tie-breaking parity: identical scores pick the alphabetically earlier username
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a, 'authenticated', 'authenticated', 'perf-a@example.com', '{"provider_id":"9901","user_name":"aaa_tie"}'::jsonb),
    (b, 'authenticated', 'authenticated', 'perf-b@example.com', '{"provider_id":"9902","user_name":"zzz_tie"}'::jsonb);
  update public.profiles set visibility = 'public' where id in (a, b);
  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens) values
    (a, d, 'claude-code', 'm', 2000000000000000, 0, 0),
    (b, d, 'claude-code', 'm', 2000000000000000, 0, 0);

  -- 3. Seed 200 additional synthetic users x 10 days (= 2,000 rows) to exercise indexes under cardinality
  for i in 1..200 loop
    u := ('f2000000-0000-4000-8000-' || lpad(to_hex(1000 + i), 12, '0'))::uuid;
    insert into auth.users (id, aud, role, email, raw_user_meta_data)
    values (
      u,
      'authenticated',
      'authenticated',
      format('perf-u%s@example.com', i),
      jsonb_build_object('provider_id', (10000 + i)::text, 'user_name', format('perf_user_%s', lpad(i::text, 3, '0')))
    );
    update public.profiles set visibility = case when i % 5 = 0 then 'private' else 'public' end where id = u;
    insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens)
    select u, d - g, case when g % 2 = 0 then 'claude-code' else 'codex' end, 'claude-opus-5-5', (i * 1000) + g, (i * 500), 10000
      from generate_series(0, 9) as g;
  end loop;

  analyze public.profiles;
  analyze public.daily_usage;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);

  for r in select * from (values ('day', 1), ('week', 7), ('month', 30), ('tokens', null::int)) as t(title, days) loop
    select user_id into lb_top from public.get_leaderboard(r.days, null) limit 1;
    select user_id into lord_top from public.get_lords() where title = r.title;
    assert lord_top = lb_top, format('get_lords(%s) = %s != get_leaderboard(%s) = %s', r.title, lord_top, r.days, lb_top);
    assert lord_top = a, format('tie-breaker for %s should pick aaa_tie', r.title);
  end loop;

  -- Private synthetic users (40 of 200) must be excluded from leaderboard for caller `a`
  select count(*) into lb_count from public.get_leaderboard(30, null) where username like 'perf_user_%';
  assert lb_count = 160, format('expected 160 public synthetic users on leaderboard, got %s', lb_count);

  -- Community usage aggregates cleanly across seeded tools
  select count(*) into comm_tools from public.get_community_usage(30) where kind = 'tool';
  assert comm_tools >= 2, format('expected >= 2 tools in community usage, got %s', comm_tools);
end $$;

rollback;
select 'ok' as result;
