-- Coarse hour-of-day counters, so the day detail can show roughly when a tool was used.
-- One counter per full hour (Europe/Zurich) = input + output tokens (cache is never scored).
-- No exact timestamps, no content. Readable only by the owner; not exposed on the leaderboard.

create table public.hourly_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  tool text not null,
  model text not null,
  hour smallint not null check (hour between 0 and 23),
  tokens bigint not null check (tokens >= 0),
  primary key (user_id, date, tool, model, hour)
);

alter table public.hourly_usage enable row level security;

create policy "hourly_usage_select_own"
  on public.hourly_usage
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Writes only happen through the security-definer upsert; nobody needs direct DML.
revoke all on table public.hourly_usage from anon, authenticated;
grant select on table public.hourly_usage to authenticated;

-- Same function as 0011, plus the optional per-row "hours" object, e.g. {"9": 1200, "14": 800}.
create or replace function public._upsert_usage(p_user_id uuid, p_rows jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_count integer := 0;
  v_hourly integer := 0;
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
    where r.tool is null or r.tool not in ('claude-code', 'codex', 'antigravity')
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
  from pg_catalog.jsonb_to_recordset(p_rows) as r(date date, tool text, model text, hours jsonb)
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

revoke all on function public._upsert_usage(uuid, jsonb) from public, anon, authenticated;
