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
