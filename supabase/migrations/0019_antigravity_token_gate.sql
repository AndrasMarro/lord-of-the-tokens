-- Antigravity numbers from installs that still run the old parser inflated the leaderboard, and they came
-- back after every reset: the installed CLI never updates itself, and counters only go up.
-- A new sync token is only created by running the current setup command (it downloads the current CLI),
-- so Antigravity rows that arrive with a token issued before the cutoff are ignored. Other tools and the
-- browser upload are not affected. To use Antigravity through the terminal again: run the setup command again.
-- Same function as 0007, only the filter is new.
create or replace function public.upload_usage(p_token text, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_created timestamptz;
  v_rows jsonb := p_rows;
begin
  if p_token is null or pg_catalog.length(p_token) = 0 then
    raise exception 'invalid token';
  end if;

  select user_id, created_at
    into v_user_id, v_created
    from public.sync_tokens
   where token_hash = pg_catalog.encode(
     pg_catalog.sha256(pg_catalog.convert_to(p_token, 'utf8')),
     'hex'
   );

  if v_user_id is null then
    raise exception 'invalid token';
  end if;

  if v_created < timestamptz '2026-12-10 22:20:00+00'
     and p_rows is not null
     and pg_catalog.jsonb_typeof(p_rows) = 'array' then
    select coalesce(pg_catalog.jsonb_agg(r), '[]'::jsonb)
      into v_rows
      from pg_catalog.jsonb_array_elements(p_rows) as r
     where (r ->> 'tool') is distinct from 'antigravity';
  end if;

  return public._upsert_usage(v_user_id, v_rows);
end;
$$;
