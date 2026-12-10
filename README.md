<div align="center">

<img src="web/public/img/logo.svg" alt="Lord of the Tokens logo" width="160" height="160" />

# Lord of the Tokens

**One leaderboard to count them all.**<br/>
Track your Claude Code, Codex and Antigravity token usage in a live dashboard and rank against your friends.

[**▶ Open the app**](https://andrasmarro.github.io/lord-of-the-tokens/) · [How it works](#how-it-works) · [Privacy](#privacy-by-design) · [Auf Deutsch](#auf-deutsch)

![Claude Code](https://img.shields.io/badge/Claude%20Code-supported-b45309)
![Codex](https://img.shields.io/badge/Codex-supported-b45309)
![Antigravity](https://img.shields.io/badge/Antigravity-supported-b45309)
![Data](https://img.shields.io/badge/stores-counters%20only-2f855a)
![Hosting](https://img.shields.io/badge/data%20centre-EU-2563eb)

<a href="https://andrasmarro.github.io/lord-of-the-tokens/"><img src="web/public/og-image.jpg" alt="Lord of the Tokens: a leaderboard of AI token usage" width="720" /></a>

</div>

## Why

You burn millions of tokens a week and have no idea how you compare. Lord of the Tokens turns the logs your AI tools already write into a dashboard and a leaderboard. Sign in with GitHub, pick a folder, done. Nothing to install, no terminal needed.

## What you get

- **Live dashboard.** Today's tokens, a 30-day history, split by tool, token type and model. Click any day for the details, including a 24-hour chart of when you were busiest (Zurich time).
- **Leaderboard.** Rank against everyone or only your GitHub connections, filtered by tool and time range. Click a profile for the details and a link to GitHub. An *Incl. cache* switch (off by default) re-ranks the view with cache counted.
- **Lord titles.** First place wins a crown: **Lord of the Day**, **Lord of the Week**, **Lord of the Month** and **Lord of the Tokens** (all time). Equip one in your account settings and everyone sees it next to your name.
- **Three visibility levels.** *Public* (every signed-in user), *Connections only* (only your GitHub followers and following who also use the app) or *Private*. Switch any time in the account settings.
- **Guide with system detection.** A skippable walkthrough that detects Linux, macOS or Windows and shows the matching paths and commands, plus fixes for common problems.
- **German and English**, light and dark.

<table>
  <tr>
    <td><img src="web/public/img/dashboard-light.jpg" alt="Dashboard with a 30-day history of token usage" /></td>
    <td><img src="web/public/img/leaderboard-light.jpg" alt="Leaderboard with Lord titles, tool and time range filters and an include-cache switch" /></td>
  </tr>
  <tr>
    <td><img src="web/public/img/awards.jpg" alt="Account settings with visibility and the four Lord awards to equip" /></td>
    <td><img src="web/public/img/profile.jpg" alt="Profile with a Lord title, a 30-day chart and a link to GitHub" /></td>
  </tr>
  <tr>
    <td><img src="web/public/img/day-detail.jpg" alt="Day detail with tokens by tool and model" /></td>
    <td><img src="web/public/img/leaderboard-dark.jpg" alt="The leaderboard in the dark theme" /></td>
  </tr>
</table>

## How it works

1. **Sign in with GitHub** at <https://andrasmarro.github.io/lord-of-the-tokens/>. One click, no password.
2. **Upload your logs.** Click *Choose folder* and select the log folder of your tool. The browser reads the files locally and uploads only the counters.

   | Tool | Log folder |
   |---|---|
   | Claude Code | `~/.claude/projects` (Windows: `%USERPROFILE%\.claude\projects`) |
   | Codex | `~/.codex/sessions` |
   | Antigravity | `~/.gemini/antigravity/brain` |

   The folders are hidden. Linux: <kbd>Ctrl</kbd>+<kbd>H</kbd> in the file dialog. macOS: <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>.</kbd>. Windows: paste the path into the address bar.
3. **Watch your dashboard fill up** and check where you stand on the leaderboard.

### Optional: automatic sync

Prefer not to click every day? The app generates a one-line terminal command with your personal token. It does this:

1. Downloads a small Node.js script from this site and saves it to `~/.config/lott/` (no global install).
2. Stores your token and the project URL there, so the script can upload on your behalf.
3. Adds a Claude Code `SessionEnd` hook that syncs after each session.
4. Linux and macOS: also schedules a sync every minute (`crontab` / `launchd`).
5. Runs a first full sync.

It needs [Node.js](https://nodejs.org) 18 or newer and `curl`. Afterwards, run these any time:

```bash
node ~/.config/lott/lott.mjs report     # your usage as a table, with totals
node ~/.config/lott/lott.mjs sync --dry-run   # show exactly what would be uploaded
node ~/.config/lott/lott.mjs sync       # upload now
node ~/.config/lott/lott.mjs status     # config, hook and last error
```

On Windows the hook syncs after each Claude Code session, but there is no background scheduler yet, and the Windows command has not been tested on a real Windows machine. The in-app guide lists fixes for common problems such as a missing `curl` or Node.js.

> There is no global `lott` command. The script lives in `~/.config/lott/`, which keeps your system clean.

## What counts

**Score = input tokens + output tokens.** Cache is shown, but not counted. If you want to see the ranking with cache, switch on *Incl. cache* on the leaderboard. It is off by default, only changes that view, and never changes the Lord titles.

*Cache tokens* are the context your tool sends along with every request (instructions, files, the conversation so far), which the provider keeps briefly so it does not need to process it again. A long session re-reads the same context again and again, so cache is often 80 to 90 % of all tokens. It measures how long your sessions are and how well a tool caches, not how much you asked or received. Tools also do not report it the same way. That is why it is not scored. We do store it per day, tool and model so you can still see it in the dashboard, but not per request.

## Lord titles

| Title | Who holds it |
|---|---|
| Lord of the Day | first place today |
| Lord of the Week | first place over the last 7 days |
| Lord of the Month | first place over the last 30 days |
| Lord of the Tokens | first place of all time |

Score is input + output across all tools, as you see it on the leaderboard. Titles follow your visibility: someone who is *Private* or *Connections only* cannot win a title in the eyes of people who cannot see them. You can equip one title you currently hold (account settings → *Awards*); it disappears again when you lose first place.

## Privacy by design

- Logs are read **in your browser** (or by the small local script). Prompts, answers, file names and paths **never leave your computer**.
- Only counters are stored: tokens per **day, tool and model**, plus one counter per full hour (Zurich time) with input + output. No exact timestamps. The hourly counters can only be read by you and never appear on the leaderboard.
- No e-mail address in our own tables. We keep your GitHub id, user name and avatar. GitHub passes your e-mail to the sign-in service (Supabase), which holds it internally. We do not use it.
- You decide who sees your numbers: public, connections only, or private. Enforced in the database, not just in the interface.
- **Delete everything with one click** in the account settings.
- Data centre in the EU (Ireland). The privacy notice covers GDPR (EU) and FADP (Switzerland); you find it in the app's footer.

Numbers come from your computer, so a determined person can fake them. The database only rejects unknown tools and impossible dates; it cannot tell whether a token count is real. This is a leaderboard among friends, not a tamper-proof competition.

## Tech

| Part | Stack |
|---|---|
| `web/` | Vite, React, TypeScript, deployed to GitHub Pages |
| `cli/` | Zero-dependency Node.js script (ESM), also bundled as `web/public/setup.js` |
| `supabase/` | Postgres, row level security, GitHub sign-in; migrations and SQL tests |

Run it locally:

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

To run your own copy you need a Supabase project (apply the files in `supabase/migrations/` in order through the Supabase connector or SQL editor) and a GitHub OAuth app. The name, description and logo for that app are ready in [docs/branding/github-oauth-app.md](docs/branding/github-oauth-app.md).

Two people work on this repo at the same time. Please read [AGENTS.md](AGENTS.md) first: pull and read the other person's commits before every commit, how generated files and database migrations are handled, and the project rules. The original concept is in [KONZEPT.md](KONZEPT.md).

---

## Auf Deutsch

**Lord of the Tokens** zeigt dir die Token-Nutzung von Claude Code, Codex und Antigravity in einem Live-Dashboard und vergleicht dich mit Freunden auf einer Rangliste.

1. Auf [andrasmarro.github.io/lord-of-the-tokens](https://andrasmarro.github.io/lord-of-the-tokens/) mit GitHub anmelden.
2. **Ordner auswählen** klicken und den Log-Ordner deines Tools wählen (Pfade in der Tabelle oben). Der Browser liest die Dateien lokal und lädt nur Zähler hoch.
3. Dashboard und Rangliste anschauen. Für automatischen Sync gibt es in der App einen Ein-Zeilen-Befehl mit Erklärung, was er tut.

**Wertung:** Eingabe + Ausgabe, **ohne Cache**. Mit dem Schalter *Inkl. Cache* in der Rangliste siehst du die Reihenfolge auch mit Cache, standardmäßig ist er aus. Cache ist der Kontext, den dein Tool bei jeder Anfrage mitschickt und den der Anbieter kurz zwischenspeichert. Er misst, wie lang deine Sitzungen sind, nicht wie viel du gefragt hast, und wird deshalb nur angezeigt.

**Titel:** Wer in der Rangliste auf Platz 1 steht, ist *Lord des Tages*, *der Woche*, *des Monats* oder *Lord of the Tokens* (insgesamt). In den Konto-Einstellungen unter *Auszeichnungen* rüstest du einen davon aus, dann sehen ihn alle neben deinem Namen.

**Datenschutz:** Gespeichert werden nur Zähler pro Tag, Tool, Modell und volle Stunde. Nie Prompts, Antworten oder Pfade. Du wählst *Öffentlich*, *Nur Kontakte* oder *Privat* und löschst alles mit einem Klick. Rechenzentrum in der EU. Die Datenschutzerklärung nach DSGVO und DSG steht im Footer der App.
