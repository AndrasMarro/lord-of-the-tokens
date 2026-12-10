-- Known tools: grok and perplexity are accepted, anything else is still rejected.
-- Runs in one transaction and rolls back, so nothing is left behind.
begin;
do $$
declare
  a constant uuid := 'cccccccc-0000-4000-8000-00000000000c';
  d text := to_char((now() at time zone 'Europe/Zurich')::date - 1, 'YYYY-MM-DD');
  t text;
  n int;
begin
  insert into auth.users (id, aud, role, email, raw_user_meta_data) values
    (a,'authenticated','authenticated','c@example.com','{"user_name":"tool-c"}'::jsonb);

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text,'role','authenticated')::text, true);

  foreach t in array array['claude-code','codex','antigravity','grok','perplexity'] loop
    assert public.upload_my_usage(
      format('[{"date":"%s","tool":"%s","model":"m","input_tokens":1,"output_tokens":2,"cache_tokens":3}]', d, t)::jsonb
    ) = 1, 'known tool is stored: ' || t;
  end loop;

  foreach t in array array['grok2','Grok','chatgpt',''] loop
    begin
      perform public.upload_my_usage(
        format('[{"date":"%s","tool":"%s","model":"m","input_tokens":1,"output_tokens":2,"cache_tokens":3}]', d, t)::jsonb
      );
      assert false, 'unknown tool must be rejected: ' || t;
    exception when others then
      assert position('invalid tool' in sqlerrm) > 0, format('unexpected error: %s for %s', sqlerrm, t);
    end;
  end loop;

  reset role;
  select count(*) into n from public.daily_usage where user_id = a;
  assert n = 5, 'exactly the five known tools were stored';
end $$;
rollback;
select 'ok' as result, (select count(*) from auth.users where id = 'cccccccc-0000-4000-8000-00000000000c') as leftovers;
