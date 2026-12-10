-- Supabase grants EXECUTE to anon/authenticated by default; "revoke from public" alone does not remove that.
revoke execute on function public.create_sync_token() from anon, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
