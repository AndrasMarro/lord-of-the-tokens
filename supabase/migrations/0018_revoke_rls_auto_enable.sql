-- rls_auto_enable() is a Supabase helper that only runs as the event trigger `ensure_rls`
-- (turns on RLS for new tables). It was still callable through /rest/v1/rpc by anon and
-- signed-in users. Firing an event trigger does not check EXECUTE, so revoking is safe.
-- Guarded, because the function comes with the Supabase project and not from our migrations.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
