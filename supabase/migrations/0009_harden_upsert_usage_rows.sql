-- Harden the shared upsert: only known tools, plausible dates and bounded model names.
-- Before this, any authenticated user or token holder could store arbitrary tool/model
-- strings (shown on the leaderboard) and far-future or ancient dates.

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

  -- Validate every row before writing any: one bad row rejects the whole call.
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text)
    where r.tool is null or r.tool not in ('claude-code', 'codex', 'antigravity')
  ) then
    raise exception 'invalid tool';
  end if;

  -- Lower bound predates every supported tool; +1 day leaves room for time zones ahead of Zurich.
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text)
    where r.date is null
       or r.date < date '2024-01-01'
       or r.date > (pg_catalog.timezone('Europe/Zurich', pg_catalog.now()))::date + 1
  ) then
    raise exception 'invalid date';
  end if;

  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text)
    where r.model is null or pg_catalog.length(r.model) not between 1 and 200
  ) then
    raise exception 'invalid model';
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

-- create or replace keeps the grants from 0007; restated so this file stands alone.
revoke all on function public._upsert_usage(uuid, jsonb) from public, anon, authenticated;
