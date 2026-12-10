# Agent notes

## Pending: Supabase migrations not yet pushed (as of 2026-12-10)

`supabase/migrations/0009_leaderboard_rank_without_cache.sql`, `0010_delete_my_account.sql` and
`0011_harden_upsert_usage_rows.sql` are on `main` but not yet applied to the hosted database.
Before any `supabase db push`, tell the user about this and check the history first:

`0011_harden_upsert_usage_rows.sql` was renamed from `0009_harden_upsert_usage_rows.sql` during a
merge (two branches both added a `0009`). Run `supabase migration list`:

- If remote has no `0009` yet: plain `supabase db push` applies 0009, 0010, 0011 in order.
- If remote already shows `0009` applied (the old harden_upsert file), repair the history first so
  it isn't re-run under the new number:
  ```bash
  supabase migration repair --status reverted 0009
  supabase migration repair --status applied 0011
  supabase db push
  ```

Once the push is done, delete this section.
