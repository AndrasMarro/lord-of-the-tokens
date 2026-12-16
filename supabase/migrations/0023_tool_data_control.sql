-- Per-tool data control: the owner can delete everything stored for one AI tool and stop uploads of that tool until
-- they allow it again. Without the stop, the next sync would bring the numbers back from the logs on the computer.
-- `blocked_tools` has no column grant on purpose: only the two functions below change it.

alter table public.profiles
  add column if not exists blocked_tools text[] not null default '{}'
  check (blocked_tools <@ array['claude-code', 'codex', 'antigravity', 'grok', 'perplexity']::text[]);

-- _upsert_usage as in 0016_tools_grok_perplexity.sql (the latest version), with one addition: rows of a tool the owner has
-- blocked are dropped after validation, before anything is written.
create or replace function public._upsert_usage(p_user_id uuid, p_rows jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer := 0;
  v_hourly integer := 0;
  v_blocked text[];
  v_rows jsonb;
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

  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text)
    where r.tool is null or r.tool not in ('claude-code', 'codex', 'antigravity', 'grok', 'perplexity')
  ) then
    raise exception 'invalid tool';
  end if;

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

  -- hours is optional: absent or null is fine, otherwise an object with keys 0..23 and whole, non-negative numbers.
  if exists (
    select 1
    from pg_catalog.jsonb_to_recordset(p_rows) as r(hours jsonb)
    where r.hours is not null
      and pg_catalog.jsonb_typeof(r.hours) <> 'null'
      and (
        pg_catalog.jsonb_typeof(r.hours) <> 'object'
        or exists (
          select 1
          from pg_catalog.jsonb_each(r.hours) as h(key, value)
          where h.key !~ '^([0-9]|1[0-9]|2[0-3])$'
             or pg_catalog.jsonb_typeof(h.value) <> 'number'
             or h.value::text !~ '^[0-9]{1,15}$'
        )
      )
  ) then
    raise exception 'invalid hours';
  end if;

  -- Tools the owner stopped: their rows are ignored.
  select p.blocked_tools into v_blocked from public.profiles p where p.id = p_user_id;
  select coalesce(pg_catalog.jsonb_agg(r), '[]'::jsonb)
    into v_rows
    from pg_catalog.jsonb_array_elements(p_rows) as r
   where not ((r ->> 'tool') = any (coalesce(v_blocked, '{}'::text[])));
  if pg_catalog.jsonb_array_length(v_rows) = 0 then
    return 0;
  end if;

  insert into public.daily_usage (user_id, date, tool, model, input_tokens, output_tokens, cache_tokens)
  select p_user_id, r.date, r.tool, r.model, r.input_tokens, r.output_tokens, r.cache_tokens
  from pg_catalog.jsonb_to_recordset(v_rows) as r(
    date date, tool text, model text,
    input_tokens bigint, output_tokens bigint, cache_tokens bigint
  )
  on conflict (user_id, date, tool, model) do update
    set input_tokens = greatest(daily_usage.input_tokens, excluded.input_tokens),
        output_tokens = greatest(daily_usage.output_tokens, excluded.output_tokens),
        cache_tokens = greatest(daily_usage.cache_tokens, excluded.cache_tokens)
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

  -- Like the daily counters, hourly counters never go down (logs may be pruned locally).
  insert into public.hourly_usage (user_id, date, tool, model, hour, tokens)
  select p_user_id, r.date, r.tool, r.model, h.key::smallint, h.value::bigint
  from pg_catalog.jsonb_to_recordset(v_rows) as r(date date, tool text, model text, hours jsonb)
  cross join lateral pg_catalog.jsonb_each_text(
    case when pg_catalog.jsonb_typeof(r.hours) = 'object' then r.hours else '{}'::jsonb end
  ) as h(key, value)
  on conflict (user_id, date, tool, model, hour) do update
    set tokens = excluded.tokens
    where excluded.tokens > hourly_usage.tokens;

  get diagnostics v_hourly = row_count;
  return v_count + v_hourly;
end;
$$;

-- Deletes the caller's daily and hourly counters of one tool and stops uploads of it. Returns the rows deleted.
create function public.delete_my_tool_data(p_tool text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_daily integer;
  v_hourly integer;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_tool is null or p_tool not in ('claude-code', 'codex', 'antigravity', 'grok', 'perplexity') then
    raise exception 'invalid tool';
  end if;

  delete from public.daily_usage where user_id = v_uid and tool = p_tool;
  get diagnostics v_daily = row_count;
  delete from public.hourly_usage where user_id = v_uid and tool = p_tool;
  get diagnostics v_hourly = row_count;

  update public.profiles
     set blocked_tools = array(select distinct pg_catalog.unnest(blocked_tools || p_tool))
   where id = v_uid;

  return v_daily + v_hourly;
end;
$$;

-- Lets uploads of a tool through again (the numbers deleted before stay deleted).
create function public.allow_my_tool(p_tool text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  update public.profiles
     set blocked_tools = pg_catalog.array_remove(blocked_tools, p_tool)
   where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_tool_data(text) from public, anon;
grant execute on function public.delete_my_tool_data(text) to authenticated;
revoke all on function public.allow_my_tool(text) from public, anon;
grant execute on function public.allow_my_tool(text) to authenticated;
revoke all on function public._upsert_usage(uuid, jsonb) from public, anon, authenticated;
