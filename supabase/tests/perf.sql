-- Verifies migration 0022 indexes and exact parity between single-scan get_lords() and get_leaderboard().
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
  r record;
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

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);

  for r in select * from (values ('day', 1), ('week', 7), ('month', 30), ('tokens', null::int)) as t(title, days) loop
    select user_id into lb_top from public.get_leaderboard(r.days, null) limit 1;
    select user_id into lord_top from public.get_lords() where title = r.title;
    assert lord_top = lb_top, format('get_lords(%s) = %s != get_leaderboard(%s) = %s', r.title, lord_top, r.days, lb_top);
    assert lord_top = a, format('tie-breaker for %s should pick aaa_tie', r.title);
  end loop;
end $$;

rollback;
select 'ok' as result;
