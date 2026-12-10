-- Transactional RLS & RPC verification suite (safe to run via psql or Supabase SQL Editor)
begin;

do $$
declare
  v_user_a constant uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b constant uuid := '22222222-2222-4222-8222-222222222222';
  v_token text;
  v_uploaded integer;
  v_count integer;
  v_input bigint;
  v_has_email boolean;
  v_username text;
  v_output bigint;
  v_cache bigint;
  v_rows jsonb;
  v_visibility text;
  v_rows_before integer;
begin
  -- Seed two test users in auth.users
  insert into auth.users (id, aud, role, email, raw_user_meta_data)
  values
    (
      v_user_a,
      'authenticated',
      'authenticated',
      'alice@example.com',
      '{"provider_id":"101","user_name":"alice","avatar_url":"https://example.com/a.png"}'::jsonb
    ),
    (
      v_user_b,
      'authenticated',
      'authenticated',
      'bob@example.com',
      '{"provider_id":"202","user_name":"bob","avatar_url":"https://example.com/b.png"}'::jsonb
    );

  -- 5. Verify trigger created profiles without an email column
  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'email'
  ) into v_has_email;
  assert not v_has_email, 'profiles must not have an email column';

  select username into v_username from public.profiles where id = v_user_a;
  assert v_username = 'alice', 'trigger did not create profile for user A';

  -- 1. As user A: create token (64 chars) and upload usage twice (upsert)
  execute 'set local role authenticated';
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text,
    true
  );

  v_token := public.create_sync_token();
  assert length(v_token) = 64, format('expected 64-char token, got %s', length(v_token));

  v_uploaded := public.upload_usage(
    v_token,
    '[{"date":"2026-12-02","tool":"claude-code","model":"m","input_tokens":1,"output_tokens":2,"cache_tokens":3}]'::jsonb
  );
  assert v_uploaded = 1, format('expected 1 uploaded row, got %s', v_uploaded);

  v_uploaded := public.upload_usage(
    v_token,
    '[{"date":"2026-12-02","tool":"claude-code","model":"m","input_tokens":10,"output_tokens":20,"cache_tokens":30}]'::jsonb
  );
  assert v_uploaded = 1, format('expected 1 upserted row, got %s', v_uploaded);

  select count(*), max(input_tokens)
    into v_count, v_input
    from public.daily_usage;
  assert v_count = 1 and v_input = 10, 'upsert did not overwrite existing row cleanly';

  -- 4. Negative numbers must fail and write nothing
  begin
    perform public.upload_usage(
      v_token,
      '[{"date":"2026-12-03","tool":"claude-code","model":"m","input_tokens":-1,"output_tokens":2,"cache_tokens":3}]'::jsonb
    );
    assert false, 'negative input_tokens should have raised an error';
  exception
    when check_violation then
      null;
  end;

  select count(*) into v_count from public.daily_usage;
  assert v_count = 1, 'failed negative upload must not write rows';

  -- 6. Smaller numbers never lower a total; unchanged numbers touch no row
  v_uploaded := public.upload_usage(
    v_token,
    '[{"date":"2026-12-02","tool":"claude-code","model":"m","input_tokens":5,"output_tokens":5,"cache_tokens":5}]'::jsonb
  );
  assert v_uploaded = 0, format('smaller upload should touch 0 rows, touched %s', v_uploaded);

  v_uploaded := public.upload_usage(
    v_token,
    '[{"date":"2026-12-02","tool":"claude-code","model":"m","input_tokens":10,"output_tokens":20,"cache_tokens":30}]'::jsonb
  );
  assert v_uploaded = 0, format('unchanged upload should touch 0 rows, touched %s', v_uploaded);

  v_uploaded := public.upload_usage(
    v_token,
    '[{"date":"2026-12-02","tool":"claude-code","model":"m","input_tokens":1,"output_tokens":25,"cache_tokens":1}]'::jsonb
  );
  assert v_uploaded = 1, format('one larger field should touch 1 row, touched %s', v_uploaded);

  select input_tokens, output_tokens, cache_tokens
    into v_input, v_output, v_cache
    from public.daily_usage
   where date = '2026-12-02';
  assert (v_input, v_output, v_cache) = (10::bigint, 25::bigint, 30::bigint),
    format('expected 10/25/30 after greatest(), got %s/%s/%s', v_input, v_output, v_cache);

  -- 7. upload_my_usage writes for the logged-in user and rejects > 5000 rows
  v_uploaded := public.upload_my_usage(
    '[{"date":"2026-12-04","tool":"codex","model":"m","input_tokens":1,"output_tokens":1,"cache_tokens":1}]'::jsonb
  );
  assert v_uploaded = 1, format('upload_my_usage expected 1 row, got %s', v_uploaded);

  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'date', '2026-11-01', 'tool', 'claude-code', 'model', 'm' || g,
           'input_tokens', 1, 'output_tokens', 1, 'cache_tokens', 1))
    into v_rows
    from pg_catalog.generate_series(1, 5001) as g;
  begin
    perform public.upload_my_usage(v_rows);
    assert false, 'upload_my_usage with 5001 rows should have raised';
  exception
    when raise_exception then
      assert position('too many rows' in sqlerrm) > 0,
        format('unexpected error message: %s', sqlerrm);
  end;

  -- 8. The internal upsert helper is not callable directly
  begin
    perform public._upsert_usage(v_user_b, '[]'::jsonb);
    assert false, '_upsert_usage must not be executable by authenticated';
  exception
    when insufficient_privilege then
      null;
  end;

  -- 9. Profiles: only visibility is writable
  begin
    update public.profiles set username = 'mallory' where id = v_user_a;
    assert false, 'updating username should be denied';
  exception
    when insufficient_privilege then
      null;
  end;

  begin
    update public.profiles set avatar_url = 'https://evil.example/p.gif' where id = v_user_a;
    assert false, 'updating avatar_url should be denied';
  exception
    when insufficient_privilege then
      null;
  end;

  update public.profiles set visibility = 'private' where id = v_user_a;
  select visibility into v_visibility from public.profiles where id = v_user_a;
  assert v_visibility = 'private', 'user should be able to update own visibility';
  update public.profiles set visibility = 'public' where id = v_user_a;

  -- 11. Hardened rows: unknown tool, out-of-range date, empty or overlong model are rejected,
  --     and a bad row anywhere in the payload writes nothing
  select count(*) into v_count from public.daily_usage;

  foreach v_rows in array array[
    '[{"date":"2026-12-05","tool":"evil-tool","model":"m","input_tokens":1,"output_tokens":1,"cache_tokens":1}]',
    '[{"date":"2026-12-05","model":"m","input_tokens":1,"output_tokens":1,"cache_tokens":1}]',
    '[{"date":"2023-12-31","tool":"codex","model":"m","input_tokens":1,"output_tokens":1,"cache_tokens":1}]',
    '[{"date":"2999-01-01","tool":"codex","model":"m","input_tokens":1,"output_tokens":1,"cache_tokens":1}]',
    '[{"tool":"codex","model":"m","input_tokens":1,"output_tokens":1,"cache_tokens":1}]',
    '[{"date":"2026-12-05","tool":"codex","model":"","input_tokens":1,"output_tokens":1,"cache_tokens":1}]',
    '[{"date":"2026-12-05","tool":"codex","input_tokens":1,"output_tokens":1,"cache_tokens":1}]',
    pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'date', '2026-12-05', 'tool', 'codex', 'model', pg_catalog.repeat('x', 201),
      'input_tokens', 1, 'output_tokens', 1, 'cache_tokens', 1)),
    '[{"date":"2026-12-05","tool":"codex","model":"ok","input_tokens":1,"output_tokens":1,"cache_tokens":1},
      {"date":"2026-12-05","tool":"nope","model":"ok","input_tokens":1,"output_tokens":1,"cache_tokens":1}]'
  ]::jsonb[]
  loop
    begin
      perform public.upload_usage(v_token, v_rows);
      assert false, format('payload should have been rejected: %s', v_rows);
    exception
      when raise_exception then
        assert sqlerrm in ('invalid tool', 'invalid date', 'invalid model'),
          format('unexpected error message: %s', sqlerrm);
    end;
  end loop;

  select count(*) into v_rows_before from public.daily_usage;
  assert v_rows_before = v_count, 'rejected payloads must not write rows';

  -- Boundary values still pass: today (Zurich), 200-char model
  v_uploaded := public.upload_usage(
    v_token,
    pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'date', (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date,
      'tool', 'antigravity', 'model', pg_catalog.repeat('x', 200),
      'input_tokens', 1, 'output_tokens', 1, 'cache_tokens', 1))
  );
  assert v_uploaded = 1, format('valid boundary row expected 1, got %s', v_uploaded);

  -- 2. As user B: cannot see A's rows and cannot insert directly into daily_usage
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text,
    true
  );

  select count(*) into v_count from public.daily_usage;
  assert v_count = 0, format('user B should see 0 rows, saw %s', v_count);

  begin
    insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens)
    values (v_user_b, '2026-12-02', 'claude-code', 'm', 1, 1, 1);
    assert false, 'direct insert into daily_usage should be blocked by RLS';
  exception
    when insufficient_privilege then
      null;
  end;

  -- 10. B goes private: A's leaderboard no longer lists B, but still lists A
  update public.profiles set visibility = 'private' where id = v_user_b;

  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text,
    true
  );

  select count(*) into v_count from public.get_leaderboard(null) where user_id = v_user_b;
  assert v_count = 0, 'private user B must not appear on A''s leaderboard';

  select count(*) into v_count from public.get_leaderboard(null) where user_id = v_user_a;
  assert v_count = 1, 'user A must appear on own leaderboard';

  -- 3. As anon: invalid token raises 'invalid token', sync_tokens is inaccessible
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{}', true);

  begin
    perform public.upload_usage('falsch', '[]'::jsonb);
    assert false, 'invalid token should have raised an error';
  exception
    when others then
      assert position('invalid token' in sqlerrm) > 0,
        format('unexpected error message: %s', sqlerrm);
  end;

  begin
    select count(*) into v_count from public.sync_tokens;
    assert v_count = 0, 'anon should not read any rows from sync_tokens';
  exception
    when insufficient_privilege then
      null;
  end;
end;
$$;

rollback;
