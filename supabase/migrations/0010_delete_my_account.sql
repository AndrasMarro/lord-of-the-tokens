-- Self-service account deletion. Deleting the auth user cascades (on delete cascade)
-- to profiles, sync_tokens and daily_usage, and Supabase Auth removes its own
-- identities/sessions, so no personal data is left behind.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
