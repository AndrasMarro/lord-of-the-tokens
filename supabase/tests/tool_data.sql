-- Per-tool data control (0023): deleting one tool's counters, the upload stop, allowing it again, and who may do what.
-- Runs in one transaction and rolls back, so nothing is left behind.
begin;
do $$
declare
  a constant uuid := 'ee000000-0000-4000-8000-00000000000a';
  b constant uuid := 'ee000000-0000-4000-8000-00000000000b';
  d text := to_char((now() at time zone 'Europe/Zurich')::date - 1, 'YYYY-MM-DD');
  rows_json jsonb;
  n int;
  blocked text[];
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a,'authenticated','authenticated','tool-a@example.com','{"provider_id":"9201","user_name":"tool_a"}'::jsonb),
    (b,'authenticated','authenticated','tool-b@example.com','{"provider_id":"9202","user_name":"tool_b"}'::jsonb);
  rows_json := format('[{"date":"%s","tool":"claude-code","model":"m","input_tokens":1,"output_tokens":2,"cache_tokens":3,"hours":{"9":3}},{"date":"%s","tool":"codex","model":"m","input_tokens":4,"output_tokens":5,"cache_tokens":6,"hours":{"10":9}}]', d, d)::jsonb;

  -- both users store both tools
  perform public._upsert_usage(a, rows_json);
  perform public._upsert_usage(b, rows_json);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text,'role','authenticated')::text, true);

  -- the stop list is not writable directly, only through the functions
  begin
    update public.profiles set blocked_tools = array['codex'] where id = a;
    assert false, 'blocked_tools must not be writable directly';
  exception when insufficient_privilege then null;
  end;

  -- unknown tool is refused
  begin
    perform public.delete_my_tool_data('nonsense');
    assert false, 'unknown tool must be refused';
  exception when raise_exception then
    assert sqlerrm = 'invalid tool', format('unexpected error: %s', sqlerrm);
  end;

  -- delete codex: its daily and hourly counters go (1 daily + 1 hourly), claude-code stays
  n := public.delete_my_tool_data('codex');
  assert n = 2, format('expected 2 rows deleted, got %s', n);
  select count(*) into n from public.daily_usage where user_id = a and tool = 'codex';
  assert n = 0, 'codex daily rows must be gone';
  select count(*) into n from public.hourly_usage where user_id = a and tool = 'codex';
  assert n = 0, 'codex hourly rows must be gone';
  select count(*) into n from public.daily_usage where user_id = a and tool = 'claude-code';
  assert n = 1, 'claude-code must be untouched';
  select count(*) into n from public.hourly_usage where user_id = a and tool = 'claude-code';
  assert n = 1, 'claude-code hours must be untouched';

  -- B is untouched (reads through RLS as A are limited to A's own rows, so check as superuser below)
  select blocked_tools into blocked from public.profiles where id = a;
  assert blocked = array['codex'], format('expected codex blocked, got %s', blocked);

  -- the stop holds: a browser upload of codex is ignored, claude-code still goes through
  n := public.upload_my_usage(rows_json);
  select count(*) into n from public.daily_usage where user_id = a and tool = 'codex';
  assert n = 0, 'a blocked tool must not come back with the next upload';
  select count(*) into n from public.daily_usage where user_id = a and tool = 'claude-code';
  assert n = 1, 'other tools keep uploading';

  -- deleting twice is harmless and does not duplicate the stop
  n := public.delete_my_tool_data('codex');
  assert n = 0, 'second delete finds nothing';
  select blocked_tools into blocked from public.profiles where id = a;
  assert blocked = array['codex'], 'stop list has no duplicates';

  -- allowing it again lets the next upload store the tool, the old numbers stay deleted until then
  perform public.allow_my_tool('codex');
  select blocked_tools into blocked from public.profiles where id = a;
  assert blocked = '{}'::text[], 'stop list must be empty again';
  perform public.upload_my_usage(rows_json);
  select count(*) into n from public.daily_usage where user_id = a and tool = 'codex';
  assert n = 1, 'allowed again: codex is stored again';

  -- anon cannot call either function
  set local role anon;
  perform set_config('request.jwt.claims', '{}', true);
  begin
    perform public.delete_my_tool_data('codex');
    assert false, 'anon must not delete';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.allow_my_tool('codex');
    assert false, 'anon must not allow';
  exception when insufficient_privilege then null;
  end;

  reset role;
  select count(*) into n from public.daily_usage where user_id = b and tool = 'codex';
  assert n = 1, 'B''s codex rows must be untouched by A';
  select blocked_tools into blocked from public.profiles where id = b;
  assert blocked = '{}'::text[], 'B''s stop list must be untouched by A';
end;
$$;
rollback;
