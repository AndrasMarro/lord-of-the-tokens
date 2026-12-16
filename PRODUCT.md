# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Friends, teammates, and hackathon participants on GitHub who use AI coding assistants and want a live, friendly competition around daily token usage.

## Product Purpose

Let participants track their own daily Swiss local time (`Europe/Zurich`) AI token usage across Claude Code, Antigravity, Codex, Grok Build, and Perplexity, and compare live with their group on a shared leaderboard without exposing private coding sessions.

## Positioning

Strict local-first privacy: raw session logs are parsed exclusively on the user's machine (either in the browser or via zero-install Node sync), and only aggregated daily (`Europe/Zurich`) token counts per `(date, tool, model)` are uploaded to EU-hosted Supabase. The database never stores email addresses, prompts, responses, project names, or file paths.

## Operating Context

- Static Vite + React + TypeScript SPA hosted on GitHub Pages with hash routing (`#/` Overview, `#/leaderboard` Leaderboard, `#/privacy` Privacy, conditional `#/imprint` Imprint), backed by Supabase (Postgres, GitHub OAuth, RLS, Realtime in EU Ireland `eu-west-1`, no custom backend server).
- Two zero-repo-clone ingestion paths for participants:
  1. One-paste terminal auto-sync (`web/public/setup.js`) installing a standalone `~/.config/lott/lott.mjs`, Claude Code `SessionEnd` hook (and removing legacy `Stop` hooks), plus a 60-second background timer (`launchd` on macOS / `crontab` on Linux; Windows runs the hook) covering Claude Code, Antigravity, Codex, and Grok Build.
  2. Zero-install browser folder upload (`Ordner auswählen`) parsing `.jsonl` logs client-side (plus CSV import for Perplexity) and calling `upload_my_usage` (or queuing offline in IndexedDB).
- Real-time dashboard refresh via Supabase Realtime (`postgres_changes` on `daily_usage`) paired with 15-second polling and tab-focus refresh.

## Capabilities and Constraints

- **Supported log sources:** Claude Code (`~/.claude/projects/**/*.jsonl`), Antigravity (`~/.gemini/antigravity/brain/**/transcript.jsonl`), Codex CLI (`~/.codex/sessions/**/*.jsonl`), Grok Build CLI (`~/.grok/**/*.jsonl`), and Perplexity via CSV import. Claude Desktop's chat tab does not produce local token logs.
- **Data minimization:** Only `profiles` (`id`, `github_id`, `username`, `avatar_url`, `visibility`, `equipped_title`), `connections` (own GitHub contact IDs), hashed `sync_tokens`, `daily_usage` (`date`, `tool`, `model`, `input_tokens`, `output_tokens`, `cache_tokens`), and owner-only `hourly_usage` (`date`, `tool`, `model`, `hour`, `tokens`) are stored.
- **Authentication:** GitHub OAuth only via Supabase Auth.
- **Leaderboard & visibility:** Three visibility levels (`public`, `connections`, `private`) enforced via `_can_view_profile` (with `public` default and self-service switching in Account Settings); supports `Europe/Zurich` timeframes (`1d`, `7d`, `30d`, `all-time`), Lord titles, and community/world most-used views.
- **Shipped features:** Lord titles and marks, daily streak flame, API list-price & eco estimates, browser-only Coach (night-shift rule, model mix, what-if, outlier day, next step, tips, extensions tab), 53-week activity calendar, JSON/CSV data export, installable PWA with own-data offline cache & upload queue plus account-free local mode, local-only Claude/Codex rate limits, self-service account deletion, privacy policy page, conditional imprint page, and CLI (`lott report`, `daily`, `brief`, `limits`, `statusline`, `sync`, `status`, `init`, `setup`).
- **Language:** Bilingual German + English UI (`de` / `en`) via persistent in-app `DE` / `EN` toggle with locale-aware number and time formatting (`de-DE` / `en-US`).
- **Legal & trust bounds:** Footer links to DSGVO (EU) and DSG/nDSG (CH); client-reported token counts can be forged by the client, which is accepted for friends/hackathon groups (server-side volume plausibility bounds deferred).
- **Explicitly deferred / undecided:** Private friend groups with invite codes, server-side token quantity plausibility caps, GitHub README profile badge, public efficiency score, and npm publication of `lott`.

## Brand Commitments

- Name: **Lord of the Tokens** (CLI command: `lott`).
- No binding visual constraints set during init.

## Evidence on Hand

- Product specification and roadmap: `KONZEPT.md`, `docs/code-roadmap.md`, `docs/spar-konzept.md`, `docs/marketing-konzept.md`
- Antigravity log format findings: `docs/antigravity-logs.md`
- Phase 0+1 implementation plan: `docs/superpowers/plans/2026-12-10-phase-0-1-upload-and-dashboard.md`
- Working CLI, Supabase migrations (`0001`–`0020`), and Vite React web app in `cli/`, `supabase/`, and `web/`.
- Absences: No external customer testimonials, press, or third-party benchmarks exist — do not fabricate any.

## Product Principles

1. **Privacy by local aggregation** — Raw logs never leave the participant's machine; only daily `(date, tool, model)` and owner-only hourly token totals are transmitted.
2. **Near-zero friction to go live** — No repo clone or build step for participants; one-paste terminal setup for real-time sync or direct browser folder upload.
3. **Friendly live competition with opt-out control** — Every signed-up participant appears on the leaderboard by default, updates live, and can choose `public`, `connections`, or `private` at any time.
4. **Bilingual, tool-agnostic clarity** — Consistent `Europe/Zurich` token accounting across Claude Code, Antigravity, Codex, Grok Build, and Perplexity in both German and English.
