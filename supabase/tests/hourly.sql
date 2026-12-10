-- Hourly counters: storing, never lowering, validation, ownership, cascade on account deletion.
-- Runs in one transaction and rolls back, so nothing is left behind.
begin;
do $$
declare
  a constant uuid := 'aaaaaaaa-0000-4000-8000-00000000000a';
  b constant uuid := 'bbbbbbbb-0000-4000-8000-00000000000b';
  tok text; n int; t bigint;
  d text := to_char((now() at time zone 'Europe/Zurich')::date - 1, 'YYYY-MM-DD');
  rows_ok text;
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a,'authenticated','authenticated','a@example.com','{"user_name":"hour-a"}'::jsonb),
    (b,'authenticated','authenticated','b@example.com','{"user_name":"hour-b"}'::jsonb);

  rows_ok := format('[{"date":"%s","tool":"claude-code","model":"m","input_tokens":10,"output_tokens":5,"cache_tokens":99,"hours":{"9":100,"14":50}}]', d);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text,'role','authenticated')::text, true);

  -- 1 daily row + 2 hourly rows
  assert public.upload_my_usage(rows_ok::jsonb) = 3, 'first upload stores 1 daily + 2 hourly';
  assert public.upload_my_usage(rows_ok::jsonb) = 0, 'same upload again changes nothing';

  -- lower value is ignored, higher value wins
  perform public.upload_my_usage(replace(rows_ok,'"9":100','"9":40')::jsonb);
  select tokens into t from public.hourly_usage where user_id = a and hour = 9;
  assert t = 100, 'hourly counter must not go down';
  perform public.upload_my_usage(replace(rows_ok,'"9":100','"9":150')::jsonb);
  select tokens into t from public.hourly_usage where user_id = a and hour = 9;
  assert t = 150, 'hourly counter may go up';

  -- rows without hours, with hours null and with an empty object are fine
  assert public.upload_my_usage(replace(replace(rows_ok,',"hours":{"9":100,"14":50}',''),'"model":"m"','"model":"m2"')::jsonb) = 1, 'no hours ok';
  assert public.upload_my_usage(replace(replace(rows_ok,'{"9":100,"14":50}','null'),'"model":"m"','"model":"m3"')::jsonb) = 1, 'null hours ok';
  assert public.upload_my_usage(replace(replace(rows_ok,'{"9":100,"14":50}','{}'),'"model":"m"','"model":"m4"')::jsonb) = 1, 'empty hours ok';

  -- invalid hours reject the whole call and write nothing
  select count(*) into n from public.hourly_usage;
  foreach rows_ok in array array[
    replace(rows_ok,'{"9":100,"14":50}','{"24":1}'),
    replace(rows_ok,'{"9":100,"14":50}','{"x":1}'),
    replace(rows_ok,'{"9":100,"14":50}','{"9":-1}'),
    replace(rows_ok,'{"9":100,"14":50}','{"9":1.5}'),
    replace(rows_ok,'{"9":100,"14":50}','{"9":"100"}'),
    replace(rows_ok,'{"9":100,"14":50}','[1,2]'),
    replace(rows_ok,'{"9":100,"14":50}','5')
  ] loop
    begin
      perform public.upload_my_usage(rows_ok::jsonb);
      assert false, 'invalid hours must be rejected: ' || rows_ok;
    exception when others then
      assert position('invalid hours' in sqlerrm) > 0, format('unexpected error: %s for %s', sqlerrm, rows_ok);
    end;
  end loop;
  select count(*) into t from public.hourly_usage;
  assert t = n, 'rejected uploads wrote nothing';

  -- sync-token path stores hours too
  tok := public.create_sync_token();
  reset role;
  set local role anon;
  assert public.upload_usage(tok, format('[{"date":"%s","tool":"codex","model":"g","input_tokens":1,"output_tokens":1,"cache_tokens":0,"hours":{"3":7}}]', d)::jsonb) = 2, 'token upload stores hours';
  reset role;

  -- B sees none of A's hourly rows, A sees their own
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', b::text,'role','authenticated')::text, true);
  select count(*) into n from public.hourly_usage; assert n = 0, 'B must not see A hours';
  begin
    insert into public.hourly_usage values (b, current_date, 'codex', 'x', 1, 1);
    assert false, 'direct insert must be denied';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text,'role','authenticated')::text, true);
  select count(*) into n from public.hourly_usage; assert n = 3, 'A sees own 3 hourly rows (2 claude + 1 codex)';
  reset role;

  -- anon cannot read
  set local role anon;
  begin
    perform 1 from public.hourly_usage;
    assert false, 'anon must not read hourly_usage';
  exception when insufficient_privilege then null; end;
  reset role;

  -- deleting the account removes the hourly rows as well
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text,'role','authenticated')::text, true);
  perform public.delete_my_account();
  reset role;
  select count(*) into n from public.hourly_usage where user_id = a;
  assert n = 0, 'account deletion cascades to hourly_usage';
end $$;
rollback;
select 'ok' as result, (select count(*) from auth.users where id in ('aaaaaaaa-0000-4000-8000-00000000000a','bbbbbbbb-0000-4000-8000-00000000000b')) as leftovers;
