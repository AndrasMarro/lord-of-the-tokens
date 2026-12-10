-- Audit fixes: profiles may only change `visibility`; both upload RPCs share one upsert
-- that never lowers a stored total and skips rows whose numbers would not change.

-- #1: users could rewrite username/avatar_url (impersonation, tracking-pixel avatars).
revoke update on public.profiles from anon, authenticated;
grant update (visibility) on public.profiles to authenticated;

-- #7 + #2 + #3: one internal upsert for both upload paths.
create or replace function public._upsert_usage(p_user_id uuid, p_rows jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer := 0;
begin
  if p_rows is null or pg_catalog.jsonb_typeof(p_rows) <> 'array' then
    raise exception 'invalid rows payload';
  end if;
  if pg_catalog.jsonb_array_length(p_rows) = 0 then
    return 0;
  end if;
  if pg_catalog.jsonb_array_length(p_rows) > 5000 then
    raise exception 'too many rows';
  end if;

  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens)
  select p_user_id, r.date, r.tool, r.model, r.input_tokens, r.output_tokens, r.cache_tokens
  from pg_catalog.jsonb_to_recordset(p_rows) as r(
    date date, tool text, model text,
    input_tokens bigint, output_tokens bigint, cache_tokens bigint
  )
  on conflict (user_id, date, tool, model) do update
    set input_tokens = greatest(daily_usage.input_tokens, excluded.input_tokens),
        output_tokens = greatest(daily_usage.output_tokens, excluded.output_tokens),
        cache_tokens = greatest(daily_usage.cache_tokens, excluded.cache_tokens)
    -- Compare the greatest() result, not `excluded`: a smaller upload would otherwise
    -- still rewrite the row (and fire a Realtime event) without changing it.
    where (
      greatest(daily_usage.input_tokens, excluded.input_tokens),
      greatest(daily_usage.output_tokens, excluded.output_tokens),
      greatest(daily_usage.cache_tokens, excluded.cache_tokens)
    ) is distinct from (
      daily_usage.input_tokens,
      daily_usage.output_tokens,
      daily_usage.cache_tokens
    );

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Only the security-definer RPCs below (running as the owner) may call it.
revoke all on function public._upsert_usage(uuid, jsonb) from public, anon, authenticated;

create or replace function public.upload_usage(p_token text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if p_token is null or pg_catalog.length(p_token) = 0 then
    raise exception 'invalid token';
  end if;

  select user_id
    into v_user_id
    from public.sync_tokens
   where token_hash = pg_catalog.encode(
     pg_catalog.sha256(pg_catalog.convert_to(p_token, 'utf8')),
     'hex'
   );

  if v_user_id is null then
    raise exception 'invalid token';
  end if;

  return public._upsert_usage(v_user_id, p_rows);
end;
$$;

create or replace function public.upload_my_usage(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;
  return public._upsert_usage(v_user_id, p_rows);
end;
$$;
