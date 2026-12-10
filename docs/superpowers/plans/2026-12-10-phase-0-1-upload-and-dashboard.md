# Lord of the Tokens – Phase 0 + 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Man liest die eigene Claude-Code-Tagesnutzung lokal aus, lädt sie per Token zu Supabase hoch und sieht sie nach GitHub-Login im Web-Dashboard.

**Architecture:** Ein Null-Abhängigkeiten-Node-CLI (`lott`) parst `~/.claude/projects/**/*.jsonl`, aggregiert pro UTC-Tag und Modell und ruft die Postgres-Funktion `upload_usage` per PostgREST auf. Das Token dafür erzeugt der eingeloggte Nutzer im Web (nur der Hash wird gespeichert). Das Web ist eine statische Vite-React-App, die nur über RLS die eigenen Zeilen liest.

**Tech Stack:** Node ≥18 (ESM, `node --test`, kein Build-Schritt), Supabase (Postgres, Auth, RLS), Vite + React + TypeScript, vitest, `@supabase/supabase-js`.

**Spec:** `KONZEPT.md`

## Global Constraints

- Gespeichert werden nur: `github_id`, `username`, `avatar_url`, `visibility` sowie Tageszahlen `date, tool, model, input_tokens, output_tokens, cache_tokens`. Nie E-Mail, Prompts, Antworten, Projektnamen, Pfade.
- Supabase-Region EU (Frankfurt). Kein eigener Server.
- CLI: Node ≥18 (installiert ist 18.19.1), ESM, keine Runtime-Dependencies, `fetch` aus Node.
- Tag-Buckets sind UTC (`timestamp.slice(0,10)`). `tool` ist in Phase 1 immer `"claude-code"`.
- `cache_tokens` = `cache_creation_input_tokens + cache_read_input_tokens`.
- Der Sync-Hook darf eine Claude-Session nie stören: `sync --quiet` beendet immer mit Exit-Code 0.
- Ordner: CLI in `cli/`, DB in `supabase/`, Web in `web/`.

## Review Focus

1. `~/.claude/projects` fehlt oder ist leer → `report` zeigt "keine Logs gefunden", Exit 0 (Task 1).
2. Halb geschriebene oder kaputte JSONL-Zeile (Datei wird gerade beschrieben) → Zeile überspringen, nicht abstürzen (Task 1).
3. Gleiche API-Antwort mehrfach im Log (Streaming-Snapshots, in einer echten Session ~1800 Duplikate) → nur einmal zählen (Task 1).
4. Netzwerk weg oder Token ungültig → `sync --quiet` Exit 0 ohne Ausgabe, `sync` ohne `--quiet` Exit 1 mit Meldung (Task 3).
5. Fremdes oder falsches Token bzw. negative Zahlen → nichts wird geschrieben, und kein Nutzer liest fremde `daily_usage`-Zeilen (Task 2).

---

## Aufteilung

| Task | Owner | Phase |
|---|---|---|
| 0 Konten einrichten | Du | 1 |
| 1 Log-Parser + `report` | Claude Code | 0 |
| 2 Schema, RLS, RPCs | Claude Code | 1 |
| 3 `login` + `sync` | Claude Code | 1 |
| 4 `init` (Hook) | Claude Code | 1 |
| 5 Web-App | Antigravity | 1 |
| 6 End-to-End-Check | Du + Claude Code | 1 |

Phase-0-Zusatzaufgabe für Antigravity (parallel, kein Code): Prüfen, ob und wo Antigravity lokale Nutzungsdaten ablegt, und das Format in `docs/antigravity-logs.md` festhalten (Pfad, Beispiel-Feldnamen, keine Inhalte).

### Task 0: Konten einrichten (Andras)

- [ ] **Step 1:** Supabase-Projekt `lord-of-the-tokens`, Region Frankfurt (eu-central-1) anlegen.
- [ ] **Step 2:** GitHub → Settings → Developer settings → OAuth Apps → neu. Callback-URL: `https://<project-ref>.supabase.co/auth/v1/callback`. Homepage `http://localhost:5173`.
- [ ] **Step 3:** In Supabase → Authentication → Providers → GitHub aktivieren, Client-ID und Secret eintragen. Unter URL Configuration `http://localhost:5173` als Site-URL erlauben.
- [ ] **Step 4:** `web/.env.local` mit `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` (publishable key) anlegen. Das Secret nirgends committen.

### Task 1: Log-Parser und `lott report`

**Files:**
- Create: `cli/package.json` (`"name":"lord-of-the-tokens"`, `"type":"module"`, `"bin":{"lott":"src/index.js"}`, `"engines":{"node":">=18"}`, Script `"test":"node --test"`)
- Create: `cli/src/parse.js`, `cli/src/index.js`
- Test: `cli/test/parse.test.js`, `cli/test/fixtures/projects/a/s1.jsonl`

**Interfaces:**
- Produces: `parseClaudeLogs(root: string): Promise<UsageRow[]>` mit `UsageRow = {date: string, tool: "claude-code", model: string, input_tokens: number, output_tokens: number, cache_tokens: number}`, sortiert nach `date`, dann `model`. Fehlendes `root` → `[]`.
- Produces: `defaultLogRoot(): string` = `~/.claude/projects`.

- [ ] **Step 1: Fixture und Test schreiben.** Fixture `s1.jsonl` enthält: zwei Zeilen `type:"assistant"` mit `message.id:"m1"`, `requestId:"r1"`, `model:"claude-opus-5-5"`, `timestamp:"2026-12-02T08:00:00Z"`, Usage 1: `{input_tokens:10, output_tokens:5, cache_creation_input_tokens:100, cache_read_input_tokens:50}`, Usage 2 (selbe IDs): `output_tokens:20`, sonst gleich. Dazu `m2/r2` am `2026-12-03T01:00:00Z` mit `input_tokens:1, output_tokens:2`, Cache 0. Dazu eine Zeile mit `model:"<synthetic>"` und Usage `{input_tokens:999,...}`, eine `type:"user"`-Zeile, eine kaputte Zeile `{"type":"assist`. Tests:
  - `deduplicates streaming snapshots and keeps max per field`: Zeile 2026-12-02 ist exakt `{date:"2026-12-02", tool:"claude-code", model:"claude-opus-5-5", input_tokens:10, output_tokens:20, cache_tokens:150}`.
  - `buckets by UTC day`: Ergebnis hat genau 2 Zeilen, zweite `date:"2026-12-03"`, `input_tokens:1`, `output_tokens:2`, `cache_tokens:0`.
  - `skips synthetic, non-assistant and malformed lines`: Summe aller `input_tokens` ist 11.
  - `returns [] for missing root`: `parseClaudeLogs("/nonexistent")` → `[]`.
- [ ] **Step 2:** `cd cli && npm test` ausführen. Erwartet: FAIL (`parseClaudeLogs` nicht definiert).
- [ ] **Step 3:** `parseClaudeLogs` in `cli/src/parse.js` implementieren. Rekursiv `*.jsonl` unter `root` lesen (`fs.readdir` mit `recursive:true` gibt es in Node 18.17+, sonst eigene Rekursion). Dedupe-Schlüssel `message.id + ":" + requestId` global über alle Dateien. Pro Schlüssel das Feld-Maximum der Usage behalten. Danach nach `(timestamp.slice(0,10), model)` summieren. Sidechain-Einträge (`isSidechain:true`) zählen mit.
- [ ] **Step 4:** `npm test` ausführen. Erwartet: alle 4 Tests PASS.
- [ ] **Step 5:** `cli/src/index.js` mit Shebang und Befehl `report`: gibt pro Tag eine Zeile `YYYY-MM-DD  <model>  in/out/cache` aus. Ohne Zeilen: "keine Logs gefunden", Exit 0.
- [ ] **Step 6:** Gegenprobe von Hand: `node cli/src/index.js report` mit `npx ccusage daily` vergleichen. Erwartet: Token-Summen pro Tag gleich (kleine Abweichung durch UTC-/Lokalzeit am Tagesrand ist okay).
- [ ] **Step 7:** Commit `feat(cli): parse claude code logs into daily usage rows`.

### Task 2: Schema, RLS und RPCs

**Files:**
- Create: `supabase/migrations/0001_init.sql`
- Test: `supabase/tests/rls.sql`

**Interfaces:**
- Produces (Tabellen): `profiles(id uuid pk → auth.users on delete cascade, github_id text, username text, avatar_url text, visibility text not null default 'private' check in ('private','group','public'))`, `sync_tokens(user_id uuid pk → auth.users on delete cascade, token_hash text unique not null, created_at timestamptz default now())`, `daily_usage(user_id uuid → auth.users on delete cascade, date date, tool text, model text, input_tokens bigint, output_tokens bigint, cache_tokens bigint, primary key (user_id,date,tool,model), check alle Zahlen >= 0)`.
- Produces (Funktionen): `create_sync_token() returns text` (nur `authenticated`), `upload_usage(p_token text, p_rows jsonb) returns integer` (`anon` und `authenticated`; Anzahl upserteter Zeilen).
- Produces (Trigger): Beim Einfügen in `auth.users` entsteht eine `profiles`-Zeile aus `raw_user_meta_data` (`user_name`, `avatar_url`, `provider_id`). Die E-Mail wird nicht kopiert.

- [ ] **Step 1: `supabase/tests/rls.sql` schreiben** (`do $$ … assert … $$`-Blöcke, jeweils in `begin; … rollback;`): zwei Test-User A und B in `auth.users` einfügen. Prüfen:
  - Als A (`set local role authenticated; set local request.jwt.claims …`): `create_sync_token()` liefert einen Text mit 64 Zeichen. `upload_usage(token, '[{"date":"2026-12-02","tool":"claude-code","model":"m","input_tokens":1,"output_tokens":2,"cache_tokens":3}]')` liefert 1. Ein zweiter Aufruf mit anderen Zahlen überschreibt (immer noch 1 Zeile).
  - Als B: `select count(*) from daily_usage` = 0 (A's Zeilen nicht sichtbar). Direktes `insert into daily_usage` schlägt fehl.
  - Als `anon`: `upload_usage('falsch', '[]')` wirft `invalid token`. `select * from sync_tokens` liefert 0 Zeilen bzw. wirft.
  - `upload_usage` mit `input_tokens:-1` wirft, und es wird nichts geschrieben.
  - Neuer `auth.users`-Eintrag erzeugt eine `profiles`-Zeile ohne E-Mail-Spalte.
- [ ] **Step 2:** Test gegen das (noch leere) Supabase-Projekt ausführen (`execute_sql` über das Supabase-MCP oder `psql`). Erwartet: FAIL (Tabellen fehlen).
- [ ] **Step 3: Migration `0001_init.sql` schreiben.** RLS auf allen drei Tabellen aktivieren. Policies: `profiles` select und update nur `id = auth.uid()`, `daily_usage` select nur `user_id = auth.uid()`, keine Policies auf `sync_tokens` und keine Write-Policies auf `daily_usage` (Schreiben nur via RPC). Beide Funktionen `security definer`, `set search_path = ''`. Token = `replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')`. Hash = `encode(sha256(convert_to(token,'utf8')),'hex')`. `create_sync_token` ersetzt ein vorhandenes Token (`on conflict (user_id) do update`). `upload_usage` validiert Token, wirft `invalid token` und upsertet per `on conflict (user_id,date,tool,model) do update`. `revoke execute … from public` und danach gezielte `grant`.
- [ ] **Step 4:** Migration anwenden (`apply_migration`), dann `rls.sql` erneut ausführen. Erwartet: alle Assertions PASS.
- [ ] **Step 5:** `get_advisors` (security) ausführen. Erwartet: keine Warnung zu fehlender RLS.
- [ ] **Step 6:** Commit `feat(db): schema, rls and token-based upload rpc`.

### Task 3: `lott login` und `lott sync`

**Files:**
- Create: `cli/src/config.js`, `cli/src/sync.js`
- Modify: `cli/src/index.js` (Befehle `login`, `sync`)
- Test: `cli/test/sync.test.js`, `cli/test/config.test.js`

**Interfaces:**
- Consumes: `parseClaudeLogs`, `defaultLogRoot` (Task 1), RPC `upload_usage` (Task 2).
- Produces: `type Config = {url: string, anonKey: string, token: string}`. `configPath(): string` (`$LOTT_CONFIG` oder `~/.config/lott/config.json`), `loadConfig(path?: string): Promise<Config|null>`, `saveConfig(cfg: Config, path?: string): Promise<void>` (Dateirechte `0600`).
- Produces: `syncUsage(opts: {rows: UsageRow[], cfg: Config, dryRun?: boolean, fetchImpl?: typeof fetch}): Promise<{sent: number}>`. Sendet `POST {url}/rest/v1/rpc/upload_usage` mit Headern `apikey` und `Authorization: Bearer {anonKey}` und Body `{p_token, p_rows}`. Bei `!res.ok` wird mit dem Fehlertext geworfen. Bei `dryRun` wird die Payload ausgegeben und nichts gesendet.
- Befehle: `lott login --url <u> --key <k> --token <t>`, `lott sync [--dry-run] [--quiet]`.

- [ ] **Step 1: Tests schreiben.** `sync.test.js` mit einem Fake-`fetch`:
  - `posts rows to upload_usage with token`: Fake erfasst URL, Header, Body. Erwartet URL endet auf `/rest/v1/rpc/upload_usage`, Body `p_token` entspricht dem Token, `p_rows.length` ist 2, Rückgabe `{sent:2}`.
  - `dry run sends nothing`: Fake wird nie aufgerufen, Rückgabe `{sent:0}`.
  - `throws on http error`: Fake liefert 400 mit `invalid token`, `syncUsage` rejected mit einer Meldung, die `invalid token` enthält.
  - CLI-Test (`child_process.spawnSync`, `LOTT_CONFIG` auf eine Temp-Datei, ungültige URL `http://127.0.0.1:1`): `sync --quiet` → Exit 0 und leeres stdout/stderr. `sync` → Exit 1 und nicht leeres stderr.
  - `config.test.js`: `saveConfig` dann `loadConfig` ergibt dasselbe Objekt. Dateimodus ist `0600`.
- [ ] **Step 2:** `npm test` ausführen. Erwartet: FAIL.
- [ ] **Step 3:** `config.js`, `sync.js` und die Befehle in `index.js` implementieren. `sync` ohne Config: Meldung "erst `lott login` ausführen". `--quiet` unterdrückt jede Ausgabe und setzt Exit 0, auch bei Fehlern.
- [ ] **Step 4:** `npm test` ausführen. Erwartet: PASS.
- [ ] **Step 5:** Commit `feat(cli): login and sync commands`.

### Task 4: `lott init` (Claude-Code-Hook)

**Files:**
- Create: `cli/src/init.js`
- Modify: `cli/src/index.js` (Befehl `init`)
- Test: `cli/test/init.test.js`

**Interfaces:**
- Produces: `installHook(settingsPath: string, command: string): Promise<"added"|"exists">`. Legt `hooks.SessionEnd` mit einem `{"hooks":[{"type":"command","command":<command>}]}`-Eintrag an. Bestehende Einstellungen und Hooks bleiben unverändert. Zweiter Aufruf ändert nichts und liefert `"exists"`.
- Befehl `lott init`: ruft `installHook(~/.claude/settings.json, "node <absoluter Pfad zu cli/src/index.js> sync --quiet")` auf.

- [ ] **Step 1: Tests schreiben** (Temp-Datei):
  - `creates settings file with SessionEnd hook` (Datei existiert nicht vorher).
  - `preserves existing keys and other hooks` (vorhandenes `{"theme":"dark","hooks":{"SessionEnd":[{"hooks":[{"type":"command","command":"echo hi"}]}]}}` bleibt erhalten, unser Eintrag kommt dazu).
  - `is idempotent` (zweiter Aufruf liefert `"exists"`, Datei unverändert).
  - `refuses to overwrite invalid json` (kaputte Datei → wirft, Datei unverändert).
- [ ] **Step 2:** `npm test` ausführen. Erwartet: FAIL.
- [ ] **Step 3:** `installHook` implementieren und `init` verdrahten. Vor dem Schreiben eine Sicherung als `settings.json.bak` anlegen.
- [ ] **Step 4:** `npm test` ausführen. Erwartet: PASS.
- [ ] **Step 5:** Commit `feat(cli): init command installs SessionEnd hook`.

> Veröffentlichung auf npm ist bewusst nicht Teil dieser Phase. Der Hook zeigt vorerst auf den lokalen Pfad. Wer es nutzen will, klont das Repo.

### Task 5: Web-App (Antigravity)

**Files:**
- Create: `web/` (Vite React-TS-Template), `web/src/supabase.ts`, `web/src/series.ts`, `web/src/App.tsx`
- Test: `web/src/series.test.ts` (vitest)

**Interfaces:**
- Consumes: Tabellen und Funktionen aus Task 2 (`daily_usage`, `profiles`, `create_sync_token()`), Env `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- Produces: `type DailyRow = {date: string, model: string, input_tokens: number, output_tokens: number, cache_tokens: number}`, `toSeries(rows: DailyRow[], days: number, today: string): {date: string, tokens: number}[]`. Liefert genau `days` Einträge von `today-days+1` bis `today` (aufsteigend). Fehlende Tage sind `0`, mehrere Modelle am selben Tag werden summiert, `tokens = input + output + cache`.

- [ ] **Step 1: Test schreiben:** `toSeries` mit zwei Zeilen am 2026-12-01 (zwei Modelle: 1+2+3 und 10+0+0) und einer am 2026-12-03, `days:3`, `today:"2026-12-03"` → `[{date:"2026-12-01",tokens:16},{date:"2026-12-02",tokens:0},{date:"2026-12-03",tokens:<Summe>}]`.
- [ ] **Step 2:** `cd web && npx vitest run`. Erwartet: FAIL.
- [ ] **Step 3:** `toSeries` implementieren. Danach `App.tsx`: Button "Mit GitHub anmelden" (`supabase.auth.signInWithOAuth({provider:"github"})`). Eingeloggt: Avatar und Username, Button "Sync-Token erzeugen" (ruft `create_sync_token`, zeigt den Wert **einmalig** mit dem fertigen `lott login …`-Befehl), Balkendiagramm der letzten 30 Tage aus `daily_usage` (Skill `dataviz`), Leerzustand "Noch keine Daten. Führe `lott sync` aus.".
- [ ] **Step 4:** `npx vitest run` → PASS. `npm run build` → erfolgreich.
- [ ] **Step 5:** Von Hand: `npm run dev`, Login mit GitHub, Token erzeugen. Erwartet: Token erscheint, Reload zeigt den Leerzustand.
- [ ] **Step 6:** Commit `feat(web): github login, token and usage chart`.

### Task 6: End-to-End-Check

- [ ] **Step 1 (Du):** Im Web einloggen, Token erzeugen, den angezeigten `lott login`-Befehl ausführen.
- [ ] **Step 2:** `node cli/src/index.js sync --dry-run` zeigt die Zeilen. `node cli/src/index.js sync` meldet gesendete Zeilen.
- [ ] **Step 3:** Web neu laden. Erwartet: Diagramm zeigt die Tageszahlen, passend zu `lott report`.
- [ ] **Step 4:** `node cli/src/index.js init`, eine kurze Claude-Code-Session beenden. Erwartet: `daily_usage` aktualisiert sich ohne manuellen Befehl (Zeitstempel oder Zahl prüfen).
- [ ] **Step 5:** Commit und Phase 1 als fertig markieren (`git tag phase-1`).
