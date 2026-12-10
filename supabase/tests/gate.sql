-- Antigravity rows are ignored for sync tokens issued before the cutoff (0019), all other uploads are unaffected.
-- Runs in one transaction and rolls back, so nothing is left behind.
begin;
do $$
declare
  a constant uuid := 'dddddddd-0000-4000-8000-00000000000d';
  d text := to_char((now() at time zone 'Europe/Zurich')::date - 1, 'YYYY-MM-DD');
  rows_json jsonb;
  tok text;
  n int;
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a,'authenticated','authenticated','d@example.com','{"user_name":"gate-d"}'::jsonb);
  rows_json := format('[{"date":"%s","tool":"claude-code","model":"m","input_tokens":1,"output_tokens":2,"cache_tokens":3},{"date":"%s","tool":"antigravity","model":"m","input_tokens":1,"output_tokens":2,"cache_tokens":3}]', d, d)::jsonb;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text,'role','authenticated')::text, true);
  tok := public.create_sync_token();
  reset role;
  -- set the age explicitly, so the test does not depend on the clock: exactly at the cutoff counts as new
  update public.sync_tokens set created_at = timestamptz '2026-12-10 22:20:00+00' where user_id = a;

  -- a token issued at or after the cutoff stores both tools
  set local role anon;
  assert public.upload_usage(tok, rows_json) = 2, 'new token: both rows stored';
  reset role;

  -- the same token, but issued before the cutoff: Antigravity is dropped, the rest is stored
  delete from public.daily_usage where user_id = a;
  update public.sync_tokens set created_at = timestamptz '2026-12-10 13:00:00+00' where user_id = a;
  set local role anon;
  assert public.upload_usage(tok, rows_json) = 1, 'old token: only the claude-code row is stored';
  reset role;
  select count(*) into n from public.daily_usage where user_id = a and tool = 'antigravity';
  assert n = 0, 'no antigravity row from an old token';
  select count(*) into n from public.daily_usage where user_id = a and tool = 'claude-code';
  assert n = 1, 'the other tool is stored';

  -- an empty array and a wrong token still behave
  set local role anon;
  assert public.upload_usage(tok, '[]'::jsonb) = 0, 'empty array';
  begin
    perform public.upload_usage('nope', rows_json);
    assert false, 'wrong token must be rejected';
  exception when others then
    assert position('invalid token' in sqlerrm) > 0, 'unexpected error: ' || sqlerrm;
  end;
  reset role;

  -- the browser upload (signed in) is not gated
  delete from public.daily_usage where user_id = a;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text,'role','authenticated')::text, true);
  assert public.upload_my_usage(rows_json) = 2, 'browser upload keeps both tools';
  reset role;
end $$;
rollback;
select 'ok' as result, (select count(*) from auth.users where id = 'dddddddd-0000-4000-8000-00000000000d') as leftovers;
