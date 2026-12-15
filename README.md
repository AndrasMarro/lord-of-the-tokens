<p align="center">
  <img src="web/public/img/logo.svg" width="170" height="170" alt="Lord of the Tokens, a golden ring" />
</p>

<h1 align="center">Lord of the Tokens</h1>

<p align="center">
  <em>One leaderboard to count them all.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/github/stars/AndrasMarro/lord-of-the-tokens?style=flat-square&color=b45309&label=stars" alt="Stars">
  <img src="https://img.shields.io/github/v/release/AndrasMarro/lord-of-the-tokens?style=flat-square&color=b45309&label=release" alt="Release">
  <img src="https://img.shields.io/github/actions/workflow/status/AndrasMarro/lord-of-the-tokens/pages.yml?style=flat-square&label=deploy" alt="Deploy">
  <img src="https://img.shields.io/badge/works%20with-5%20tools-b45309?style=flat-square" alt="Works with 5 tools">
  <img src="https://img.shields.io/badge/stores-counters%20only-2f855a?style=flat-square" alt="Stores counters only">
  <img src="https://img.shields.io/badge/license-MIT-b45309?style=flat-square" alt="MIT license">
</p>

<p align="center">
  <a href="https://andrasmarro.github.io/lord-of-the-tokens/"><img src="web/public/img/demo.gif" width="880" alt="Animated tour: choose the log folder, the history chart, the leaderboard with Lord titles, a profile" /></a>
</p>

<p align="center">
  <strong>Claude Code &middot; Codex &middot; Antigravity &middot; Grok &middot; Perplexity</strong><br>
  <strong>4 titles to win &middot; 3 visibility levels &middot; 0 prompts stored</strong><br>
  <sub>Sign in with GitHub, pick a folder, done. No install, no terminal.</sub>
</p>

<p align="center">
  <a href="https://andrasmarro.github.io/lord-of-the-tokens/"><strong>▶ Open the app</strong></a> &middot;
  <a href="#how-it-works">How it works</a> &middot;
  <a href="#privacy-by-design">Privacy</a> &middot;
  <a href="#auf-deutsch">Auf Deutsch</a>
</p>

---

## Why

You burn millions of tokens a week and have no idea how you compare. Your tools already write the numbers to disk. Nobody reads them.

Lord of the Tokens reads them for you, in your browser, and turns them into a dashboard and a leaderboard against your friends. First place gets a crown. Nothing else leaves your machine.

## Before / after

| Before | After |
|---|---|
| "I think I used a lot of Claude this week." | A 30-day chart, split by tool, model and token type. |
| "Who on the team burns the most?" Nobody knows. | A leaderboard, filtered to your GitHub contacts if you like. |
| Logs spread over five hidden folders. | One folder picker per tool. |
| A terminal one-liner, `curl`, Node, PATH. | Optional. The browser does it by default. |

## What you get

### A dashboard that explains itself

Pick **Today, 7 days, 30 days or All time** and see the total, the history (for *Today*: the hours of today), and the split by tool, token type and model. For 30 days and All time you can group the bars **daily, weekly or monthly**. *All time* also shows a **calendar of the last 12 months**, one square per day like on GitHub (click a day for its details). Click a day and a modal shows the models you used and a 24-hour chart of when you were busiest (Zurich time). Filter it by tool or model, and open the hour list for the models per hour. Under the total sits **what your usage is worth at API prices**. Click it for the cost per model, the prices used and how they were derived.

<p align="center">
  <img src="web/public/img/dashboard-light.jpg" width="49%" alt="Dashboard with a 30-day history of token usage, split by tool">
  <img src="web/public/img/day-detail.jpg" width="49%" alt="Day detail with tokens by tool and model">
</p>

### A leaderboard with crowns

Rank against everyone, or only against your GitHub followers and following who also use the app. Filter by tool and time range. First place wins a title: **Lord of the Day**, **Lord of the Week**, **Lord of the Month** and **Lord of the Tokens** (all time). Equip one at the top of the leaderboard and everyone sees it next to your name.

<p align="center">
  <img src="web/public/img/leaderboard-light.jpg" width="49%" alt="Leaderboard with Lord titles, tool and time range filters">
  <img src="web/public/img/leaderboard-dark.jpg" width="49%" alt="The leaderboard in the dark theme">
</p>

An *Incl. cache* switch (off by default) re-ranks the view with cache counted. It only changes that view, never the titles.

**Most used** sits under the list: the most used tools and models among the people you may see (counted in the database, respecting visibility), next to the world's most used models. The world side is OpenRouter's public ranking for one day. It only covers API traffic routed through OpenRouter, so it is a hint, not the whole world. `node scripts/update-world-usage.mjs` refreshes it.

### Profiles and awards

Click a name for a profile with the same interactive 30-day chart (click a bar for that day), tools, models, the value at API prices and a link to GitHub. In your account settings you pick who sees you (public, connections only, private). The title you wear is chosen at the top of the leaderboard.

<p align="center">
  <img src="web/public/img/profile.jpg" width="49%" alt="Profile with a Lord title, a 30-day chart and a link to GitHub">
  <img src="web/public/img/awards.jpg" width="49%" alt="Account settings with visibility and the four Lord awards to equip">
</p>

### A tour that shows where, how and what

Not sure where the log folder is, or what the file window of your system looks like? Open the guide and press **Watch the tour**. It plays like a short video on the real page: the page dims, a cursor glides to the button and clicks it, every step moves on by itself (pause, jump back or skip any time), and it shows an animated picture of the file window for **Linux, macOS or Windows** (detected for you, switchable), with the path to type for each tool. The guide also covers common problems such as a missing `curl` or Node.js.

<p align="center">
  <img src="web/public/img/tour-folder.jpg" width="49%" alt="Tour step: the Choose folder button is highlighted">
  <img src="web/public/img/tour-dialog.jpg" width="49%" alt="Tour step: an animated picture of the system file window with the path typed in">
</p>

### The footprint

Under the value sits an estimate of the **electricity, water and CO₂** behind your tokens, model by model. Click it for the equivalents and how it was derived. It is an estimate with at least a factor of three of uncertainty, and it says so, with sources.

### And the rest

German and English, light and dark, responsive down to a phone.

## How it works

1. **Sign in with GitHub** at <https://andrasmarro.github.io/lord-of-the-tokens/>. One click, no password.
2. **Upload your logs.** Click *Choose folder* and select the log folder of your tool. The browser reads the files locally and uploads only the counters.

   | Tool | Log folder |
   |---|---|
   | Claude Code | `~/.claude/projects` (Windows: `%USERPROFILE%\.claude\projects`) |
   | Codex | `~/.codex/sessions` |
   | Antigravity | `~/.gemini/antigravity/brain` |
   | Grok Build | `~/.grok/sessions` |
   | Perplexity | no local logs: import a CSV (`date, model, input_tokens, output_tokens`) |

   The folders are hidden. Linux: <kbd>Ctrl</kbd>+<kbd>L</kbd> in the file dialog and type the path. macOS: <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>G</kbd>. Windows: paste the path into the address bar. The tour shows each of them.
3. **Watch your dashboard fill up** and see where you stand on the leaderboard.

### Optional: automatic sync

Prefer not to click every day? The app generates a one-line terminal command with your personal token. It does this:

1. Downloads a small Node.js script from this site and saves it to `~/.config/lott/` (no global install).
2. Stores your token and the project URL there, so the script can upload on your behalf.
3. Adds a Claude Code `SessionEnd` hook that syncs after each session.
4. Linux and macOS: also schedules a sync every minute (`crontab` / `launchd`).
5. Runs a first full sync.

It needs [Node.js](https://nodejs.org) 18 or newer and `curl`. Afterwards, run these any time:

```bash
node ~/.config/lott/lott.mjs report           # your usage as a table, with totals
node ~/.config/lott/lott.mjs daily            # today at a glance (--week for 7 days, --json for scripts)
node ~/.config/lott/lott.mjs limits           # 5-hour and weekly limits (Claude Code, Codex), where the tool reports them
node ~/.config/lott/lott.mjs sync --dry-run   # show exactly what would be uploaded
node ~/.config/lott/lott.mjs sync             # upload now
node ~/.config/lott/lott.mjs status           # config, hook and last error
```

The setup also writes a small `lott` launcher next to the script and copies it to `~/.local/bin` if that folder is already on your `PATH`, so `lott daily` works. It never edits your `PATH`. On Windows the hook syncs after each Claude Code session, but there is no background scheduler yet, and the Windows command has not been tested on a real Windows machine.

### Optional: Claude Code plugin

A tiny plugin puts the limits and today's tokens into the Claude Code status line (`Lott · 5 h 42 % ↻ 2 h 13 min · Woche 18 % · heute 1,2 Mio.`) and adds `/lott` for the details. It only runs the local `lott` script from above: no network, nothing stored. It needs the automatic sync setup first, because that installs the script.

```
/plugin install lott --marketplace AndrasMarro/lord-of-the-tokens
```

Limit values show up only where the tool reports them (Claude Code through its status line after `lott init --statusline`, Codex from its session files); otherwise the line shows just today's number. Try it from a checkout with `claude --plugin-dir plugin/lott`.

## What counts

**Score = input tokens + output tokens.** Cache is shown, but not counted.

*Cache tokens* are the context your tool sends along with every request (instructions, files, the conversation so far), which the provider keeps briefly so it does not need to process it again. A long session re-reads the same context again and again, so cache is often 80 to 90 % of all tokens. It measures how long your sessions are and how well a tool caches, not how much you asked or received. Tools also do not report it the same way. That is why it is not scored. We still store it per day, tool and model, so the dashboard can show it.

## Lord titles

| Title | Who holds it |
|---|---|
| Lord of the Day | first place today |
| Lord of the Week | first place over the last 7 days |
| Lord of the Month | first place over the last 30 days |
| Lord of the Tokens | first place of all time |

Score is input + output across all tools, as you see it on the leaderboard. Titles follow your visibility: someone who is *Private* or *Connections only* cannot win a title in the eyes of people who cannot see them. You can equip one title you currently hold (at the top of the leaderboard). It disappears again when you lose first place. Everyone sees every title you hold next to your name, the highest on the left, with a crown, and the one you wear has a ring.

## Daily flame

Every day with usage lights a flame. The dashboard shows your streak (days in a row), the last 30 days as flames and your best run; it also appears in profiles. Nothing is stored for it, it is counted from the daily counters you already upload. Nothing yet today keeps the streak alive until midnight (Zurich time).

## Privacy by design

- Logs are read **in your browser** (or by the small local script). Prompts, answers, file names and paths **never leave your computer**.
- Only counters are stored: tokens per **day, tool and model**, plus one counter per full hour (Zurich time) with input + output. No exact timestamps. The hourly counters can only be read by you and never appear on the leaderboard.
- No e-mail address in our own tables. We keep your GitHub id, user name and avatar. GitHub passes your e-mail to the sign-in service (Supabase), which holds it internally. We do not use it.
- You decide who sees your numbers: public, connections only, or private. Enforced in the database, not just in the interface.
- **Delete everything with one click**, or **download everything** (JSON or CSV), in the account settings.
- **Installable app:** use your browser's *Install* button (Chrome, Edge) or *Add to Home Screen*. A service worker keeps the app files so it opens at once, even offline. Numbers and sign-in data are never cached by it.
- **Maker marks and links:** every tool and model shows the colour of its maker and links to the maker's page.
- Data centre in the EU (Ireland). The privacy notice covers GDPR (EU) and FADP (Switzerland). You find it in the app's footer.

Numbers come from your computer, so a determined person can fake them. The database only rejects unknown tools and impossible dates. It cannot tell whether a token count is real. This is a leaderboard among friends, not a tamper-proof competition.

## FAQ

**Do you upload my prompts?**
No. We could not use them if we wanted to: the browser reads the files, adds up numbers and sends the numbers.

**Can I cheat?**
Yes. Edit a log, win a leaderboard among friends, live with it.

**Why is cache not counted?**
Because the person with the longest sessions would always win. See [What counts](#what-counts), or flip *Incl. cache* on the leaderboard and watch the order change.

**Does it work in Firefox and Safari?**
The folder picker works in Chrome, Edge, Firefox and Safari. Not on phones. Chrome, Edge and Opera also **remember the folder** on this device, so the next refresh is one click (the browser asks for permission once after a restart). Firefox, Safari and usually Brave cannot do that: pick the folder again, or set up the optional **auto-sync** (Sync tab, or the guide: the command is shown for Linux, macOS and Windows) to upload after every Claude Code session. On Windows that covers Claude Code only; remove it again with the steps in the guide.

**What about Perplexity, ChatGPT in the browser, or others without logs?**
Perplexity works through a CSV import (the *No local log?* box under the folder picker). A tool needs either a local log folder or an export with date, model and token counts.

**Can I see my credits?**
No tool writes credits into its logs, so we show an estimate in dollars instead: your tokens at public API prices. It is what the usage would cost per token, not what you pay. A flat subscription costs the same however much you use. It matched the cost Grok Build logs to the cent and Claude Code's within about 1 % in total on a sample, but models without a known price are left out, not guessed.

**Is the eco screen accurate?**
No. Providers do not publish per-model figures, so it scales published numbers by model size. Treat it as a number to be annoyed about, not to cite.

**Is it free?**
Yes. It runs on GitHub Pages and a free Supabase project.

## Run your own copy

| Part | Stack |
|---|---|
| `web/` | Vite, React, TypeScript, deployed to GitHub Pages |
| `cli/` | Zero-dependency Node.js script (ESM), also bundled as `web/public/setup.js` |
| `supabase/` | Postgres, row level security, GitHub sign-in. Migrations and SQL tests |

```bash
cd web
cp .env.example .env.local   # fill in your own Supabase URL and publishable key
npm install
npm run dev                  # add ?preview=demo to the URL for demo data without a login
```

Checks before every push:

```bash
cd cli && npm test
cd ../web && npx tsc -b && npx vitest run && npm run build
```

You need a Supabase project (apply the files in `supabase/migrations/` in order through the Supabase connector or SQL editor) and a GitHub OAuth app. Name, description and logo for that app are ready in [docs/branding/github-oauth-app.md](docs/branding/github-oauth-app.md).

Two people work on this repo at the same time. Please read [AGENTS.md](AGENTS.md) first: pull and read the other person's commits before every commit, how generated files and database migrations are handled, and the project rules. The original concept is in [KONZEPT.md](KONZEPT.md).

## License

MIT. See [LICENSE](LICENSE).

<p align="center">
  <a href="https://star-history.com/#AndrasMarro/lord-of-the-tokens&Date">
    <img src="https://api.star-history.com/svg?repos=AndrasMarro/lord-of-the-tokens&type=Date" width="560" alt="Star history">
  </a>
</p>

---

## Auf Deutsch

**Lord of the Tokens** zeigt dir die Token-Nutzung von Claude Code, Codex, Antigravity und Grok (Perplexity per CSV) in einem Live-Dashboard und vergleicht dich mit Freunden auf einer Rangliste.

1. Auf [andrasmarro.github.io/lord-of-the-tokens](https://andrasmarro.github.io/lord-of-the-tokens/) mit GitHub anmelden.
2. **Ordner auswählen** klicken und den Log-Ordner deines Tools wählen (Pfade in der Tabelle oben). Der Browser liest die Dateien lokal und lädt nur Zähler hoch.
3. Dashboard und Rangliste anschauen. Für automatischen Sync gibt es in der App einen Ein-Zeilen-Befehl mit Erklärung, was er tut.

**Tour:** Im Guide spielt *Tour als Video ansehen* ein kurzes Video direkt auf der echten Seite ab: Die Seite wird abgedunkelt, ein Mauszeiger zeigt, wo du klickst, und das Fenster deines Systems (Linux, macOS, Windows) wird samt Pfad für jedes Tool nachgespielt.

**Flamme:** Jeder Tag mit Nutzung zündet eine Flamme. Das Dashboard zeigt deine Serie, die letzten 30 Tage und deinen Rekord. Dafür wird nichts gespeichert, es wird aus den Tageszahlen gezählt.

**Wertung:** Eingabe + Ausgabe, **ohne Cache**. Mit dem Schalter *Inkl. Cache* in der Rangliste siehst du die Reihenfolge auch mit Cache, standardmäßig ist er aus. Cache ist der Kontext, den dein Tool bei jeder Anfrage mitschickt und den der Anbieter kurz zwischenspeichert. Er misst, wie lang deine Sitzungen sind, nicht wie viel du gefragt hast, und wird deshalb nur angezeigt.

**Titel:** Wer in der Rangliste auf Platz 1 steht, ist *Lord des Tages*, *der Woche*, *des Monats* oder *Lord of the Tokens* (insgesamt). In den Konto-Einstellungen unter *Auszeichnungen* rüstest du einen davon aus, dann sehen ihn alle neben deinem Namen.

**Geheimnis:** Irgendwo versteckt sich eine Seite, die grob schätzt, wie viel Strom, Wasser und CO₂ hinter deinen Tokens stecken. Es ist eine Schätzung mit mindestens Faktor drei Unsicherheit, mit Quellenangaben.

**Datenschutz:** Gespeichert werden nur Zähler pro Tag, Tool, Modell und volle Stunde. Nie Prompts, Antworten oder Pfade. Du wählst *Öffentlich*, *Nur Kontakte* oder *Privat* und löschst alles mit einem Klick. Rechenzentrum in der EU. Die Datenschutzerklärung nach DSGVO und DSG steht im Footer der App.

**Lizenz:** MIT, siehe [LICENSE](LICENSE).
