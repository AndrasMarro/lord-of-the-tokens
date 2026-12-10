-- Enable Supabase Realtime events for daily_usage so connected dashboards refresh live
do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'daily_usage'
  ) then
    alter publication supabase_realtime add table public.daily_usage;
  end if;
end;
$$;
