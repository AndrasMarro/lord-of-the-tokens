-- Voluntary profile subscriptions: validation, owner-only update, leaderboard visibility, get_lords intact.
-- Transactional, always rolls back.
begin;

do $$
declare
  a constant uuid := 'd1000000-0000-4000-8000-00000000000a';
  b constant uuid := 'd1000000-0000-4000-8000-00000000000b';
  d date := (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date;
  n int;
  subs text[];
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a, 'authenticated', 'authenticated', 'sub-a@example.com', '{"provider_id":"9101","user_name":"sub_a"}'::jsonb),
    (b, 'authenticated', 'authenticated', 'sub-b@example.com', '{"provider_id":"9102","user_name":"sub_b"}'::jsonb);
  update public.profiles set visibility = 'public' where id in (a, b);
  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens) values
    (a, d, 'claude-code', 'm', 1000, 500, 0),
    (b, d, 'codex', 'm', 2000, 500, 0);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);

  -- Default is empty array
  select g.subscriptions into subs from public.get_leaderboard(30, null) g where g.user_id = a;
  assert subs = '{}'::text[], format('expected empty subscriptions, got %s', subs);

  -- Owner can set allowed subscriptions
  update public.profiles set subscriptions = array['claude-max-20x', 'chatgpt-pro'] where id = a;
  select g.subscriptions into subs from public.get_leaderboard(30, null) g where g.user_id = a;
  assert subs = array['claude-max-20x', 'chatgpt-pro'], format('expected saved subscriptions, got %s', subs);

  -- Unknown slug rejected
  begin
    update public.profiles set subscriptions = array['fake-plan'] where id = a;
    assert false, 'unknown subscription slug must be rejected';
  exception when check_violation then null;
  end;

  -- More than 6 entries rejected
  begin
    update public.profiles set subscriptions = array['claude-pro', 'claude-max-5x', 'claude-max-20x', 'chatgpt-plus', 'chatgpt-pro', 'gemini-pro', 'api'] where id = a;
    assert false, 'more than 6 subscriptions must be rejected';
  exception when check_violation then null;
  end;

  -- A cannot update B's subscriptions
  update public.profiles set subscriptions = array['free'] where id = b;
  get diagnostics n = row_count;
  assert n = 0, 'A must not change B''s subscriptions';

  -- Visibility respected: private B stays hidden from A on get_leaderboard
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  update public.profiles set visibility = 'private', subscriptions = array['chatgpt-plus'] where id = b;

  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  select count(*) into n from public.get_leaderboard(30, null) where user_id = b;
  assert n = 0, 'private B must remain hidden from A';

  -- get_lords still works after recreating get_leaderboard
  select count(*) into n from public.get_lords();
  assert n >= 1, 'get_lords must remain callable';

  -- anon has no execute permission
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{}', true);
  begin
    perform public.get_leaderboard(30, null);
    assert false, 'anon must not call get_leaderboard';
  exception when insufficient_privilege then null;
  end;
end;
$$;

rollback;
