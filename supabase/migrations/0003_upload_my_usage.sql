-- Browser upload: the logged-in user writes their own daily rows, no sync token needed.
create or replace function public.upload_my_usage(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;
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
  select v_user_id, r.date, r.tool, r.model, r.input_tokens, r.output_tokens, r.cache_tokens
  from pg_catalog.jsonb_to_recordset(p_rows) as r(
    date date, tool text, model text,
    input_tokens bigint, output_tokens bigint, cache_tokens bigint
  )
  on conflict (user_id, date, tool, model) do update
    set input_tokens = excluded.input_tokens,
        output_tokens = excluded.output_tokens,
        cache_tokens = excluded.cache_tokens;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.upload_my_usage(jsonb) from anon, public;
grant execute on function public.upload_my_usage(jsonb) to authenticated;
