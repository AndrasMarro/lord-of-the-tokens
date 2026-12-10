-- Run in the SQL editor or via the connector. Rolls back, fails loudly on a problem.
begin;

do $$
begin
  -- 1. the Supabase helper is no longer an RPC endpoint
  if to_regprocedure('public.rls_auto_enable()') is not null then
    if has_function_privilege('anon', 'public.rls_auto_enable()', 'execute')
       or has_function_privilege('authenticated', 'public.rls_auto_enable()', 'execute') then
      raise exception 'rls_auto_enable() is still executable by anon or authenticated';
    end if;
  end if;
end $$;

-- 2. the event trigger still turns on RLS for a new table
create table public._lott_rls_probe (id int);
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public._lott_rls_probe'::regclass) then
    raise exception 'ensure_rls no longer enables RLS on new tables';
  end if;
end $$;

rollback;
select 'ok' as result;
