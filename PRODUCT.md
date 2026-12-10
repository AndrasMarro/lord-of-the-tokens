# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Friends, teammates, and hackathon participants on GitHub who use AI coding assistants and want a live, friendly competition around daily token usage.

## Product Purpose

Let participants track their own daily Swiss local time (`Europe/Zurich`) AI token usage across Claude Code, Antigravity, and Codex, and compare live with their group on a shared leaderboard without exposing private coding sessions.

## Positioning

Strict local-first privacy: raw session logs are parsed exclusively on the user's machine (either in the browser or via zero-install Node sync), and only aggregated daily (`Europe/Zurich`) token counts per `(date, tool, model)` are uploaded to EU-hosted Supabase. The database never stores email addresses, prompts, responses, project names, or file paths.

## Operating Context

- Static Vite + React + TypeScript SPA hosted on GitHub Pages with hash routing (`#/` Overview, `#/leaderboard` Leaderboard), backed by Supabase (Postgres, GitHub OAuth, RLS, Realtime in EU Frankfurt, no custom backend server).
- Two zero-repo-clone ingestion paths for participants:
  1. One-paste terminal auto-sync (`web/public/setup.js`) installing a standalone `~/.config/lott/lott.mjs`, Claude Code `Stop` + `SessionEnd` hooks, and a 60-second background timer (`launchd` on macOS / `crontab` on Linux) covering Claude Code, Antigravity, and Codex.
  2. Zero-install browser folder upload (`Ordner auswählen`) parsing `.jsonl` logs client-side and calling `upload_my_usage`.
- Real-time dashboard refresh via Supabase Realtime (`postgres_changes` on `daily_usage`) paired with 15-second polling and tab-focus refresh.

## Capabilities and Constraints

- **Supported log sources:** Claude Code (`~/.claude/projects/**/*.jsonl`), Antigravity (`~/.gemini/antigravity/brain/**/transcript.jsonl`), and Codex CLI (`~/.codex/sessions/**/*.jsonl`). Claude Desktop's chat tab does not produce local token logs.
- **Data minimization:** Only `profiles` (`id`, `github_id`, `username`, `avatar_url`, `visibility`), hashed `sync_tokens`, and `daily_usage` (`date`, `tool`, `model`, `input_tokens`, `output_tokens`, `cache_tokens`) are stored.
- **Authentication:** GitHub OAuth only via Supabase Auth.
- **Leaderboard:** All signed-up participants are visible by default (`visibility = 'public'`) with a self-service `'private'` opt-out toggle; supports `Europe/Zurich` timeframes (`1d`, `7d`, `30d`, `all-time`).
- **Language:** Bilingual German + English UI (`de` / `en`) via persistent in-app `DE` / `EN` toggle with locale-aware number and time formatting (`de-DE` / `en-US`).
- **Legal & trust bounds:** Footer links to DSGVO (EU) and DSG/nDSG (CH); client-reported token counts can be forged by the client, which is accepted for friends/hackathon groups (server-side plausibility bounds deferred).
- **Explicitly deferred / undecided:** Private friend groups with invite codes, self-service account/data deletion (Art. 17 DSGVO / Art. 32 DSG), dedicated Datenschutzerklärung & Impressum pages, badges/streaks, and npm publication of `lott`.

## Brand Commitments

- Name: **Lord of the Tokens** (CLI command: `lott`).
- No binding visual constraints set during init.

## Evidence on Hand

- Product specification and roadmap: `KONZEPT.md`
- Antigravity log format findings: `docs/antigravity-logs.md`
- Phase 0+1 implementation plan: `docs/superpowers/plans/2026-12-10-phase-0-1-upload-and-dashboard.md`
- Working CLI, Supabase migrations (`0001`–`0006`), and Vite React web app in `cli/`, `supabase/`, and `web/`.
- Absences: No external customer testimonials, press, or third-party benchmarks exist — do not fabricate any.

## Product Principles

1. **Privacy by local aggregation** — Raw logs never leave the participant's machine; only daily `(date, tool, model)` token totals are transmitted.
2. **Near-zero friction to go live** — No repo clone or build step for participants; one-paste terminal setup for real-time sync or direct browser folder upload.
3. **Friendly live competition with opt-out control** — Every signed-up participant appears on the leaderboard by default, updates live, and can toggle to private at any time.
4. **Bilingual, tool-agnostic clarity** — Consistent `Europe/Zurich` token accounting across Claude Code, Antigravity, and Codex in both German and English.
