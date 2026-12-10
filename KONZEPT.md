# Lord of the Tokens – Konzept

Rangliste für KI-Usage (Tokens pro Tag und Modell). Man sieht die eigene Nutzung im Web-Dashboard und vergleicht sich mit Freunden.
Tools: Claude Code (Start), Antigravity (Phase 4).

## Entscheidungen

| Thema | Entscheidung |
|---|---|
| Login | GitHub OAuth über Supabase Auth (kein Google) |
| Backend | Supabase (Postgres + RLS), Region EU (Irland, eu-west-1), kein eigener Server |
| Frontend | Vite + React, statisch, GitHub Pages (Hash-Routing wegen SPA) |
| Datenquelle | Lokales Sync-Tool liest Logs, aggregiert lokal, sendet nur Zähler pro Tag und Stunde |
| Auto-Sync | Claude-Code-Hook (`SessionEnd`) ruft `lott sync` auf, einmal einrichten |
| Fallback ohne CLI | Browser-Upload der Logs (File System Access API, nur Chromium), Parsing im Browser |
| Datenschutz | DSGVO (EU) + DSG/nDSG (CH), beides im Footer verlinkt |

## Gespeicherte Daten (nur das Nötige)

- `profiles`: `github_id`, `username`, `avatar_url`, `visibility` (private | group | public). **Keine E-Mail.**
- `daily_usage`: `user_id`, `date`, `tool`, `model`, `input_tokens`, `output_tokens`, `cache_tokens`.
- `groups`, `group_members`: Name, Invite-Code, Zugehörigkeit.
- Nie gespeichert: Prompts, Antworten, Projektnamen, Dateipfade.

## Datenschutz

- Lokales Aggregieren vor dem Upload, `sync --dry-run` zeigt vorher, was gesendet wird.
- RLS: Schreiben nur in eigene Zeilen, Lesen nur eigene plus Gruppe bzw. öffentlich je nach `visibility`.
- Button "Konto und alle Daten löschen" (Art. 17 DSGVO, Art. 32 DSG).
- Footer: Link auf eigene Datenschutzerklärung (nennt beide Rechtsrahmen) plus Links auf die Gesetzestexte:
  - DSGVO: https://eur-lex.europa.eu/eli/reg/2016/679/oj
  - DSG (CH): https://www.fedlex.admin.ch/eli/cc/2022/491/de
- Auftragsverarbeitungsvertrag (DPA) mit Supabase, Impressum.
- Hinweis: Entwurf, keine Rechtsberatung. Vor dem öffentlichen Start prüfen.
- Bekannte Schwäche: Zahlen kommen vom Client und sind fälschbar. Für Freunde okay, öffentlich später Plausibilitätsgrenzen.

## Phasen und Zuständigkeit

Legende: **CC** = Claude Code, **AG** = Antigravity, **Du** = manuell (Konten, Freigaben).

### Phase 0 – Spike (1 Abend)
Ziel: Eigene Tageszahlen aus den Logs korrekt auslesen.
- CC: Log-Parser (`~/.claude/projects/**/*.jsonl`, ggf. `ccusage --json` wiederverwenden), Test dagegen.
- AG: Prüfen, ob und wo Antigravity lokale Nutzungsdaten ablegt (Format dokumentieren). Ergebnis entscheidet über Phase 4.
- Du: Repo `lord-of-the-tokens` auf GitHub anlegen.

### Phase 1 – Auth + Upload
Ziel: Login, Upload, eigene Daten im Dashboard.
- Du: Supabase-Projekt (Region EU), GitHub OAuth App erstellen, Redirect-URL für GitHub Pages eintragen.
- CC: Schema und Migrationen, RLS-Policies (Skills `supabase`, `supabase-postgres-best-practices`), Upload-Funktion (RPC), CLI `login` / `sync` / `--dry-run`, Hook-Setup (`lott init`), Tests.
- AG: Vite-React-Grundgerüst, Login-Button, Seite "Meine Nutzung" mit Chart (Skill `dataviz`).

### Phase 2 – Rangliste + Freunde
Ziel: Du und ein Freund seht euch gegenseitig.
- CC: Views/RPCs für Leaderboard (Woche/Monat/Gesamt), Gruppen mit Invite-Code, RLS-Tests.
- AG: Leaderboard-UI, Gruppen-UI, Design-Feinschliff (Skills `impeccable`, `vectorlab-ux-skills`), leere und Fehlerzustände.

### Phase 3 – Datenschutz + Launch
Ziel: Ein Fremder kann es gefahrlos nutzen.
- CC: Konto-löschen-Funktion (Kaskade), Sichtbarkeits-Einstellung serverseitig, Security-Check (`get_advisors`).
- AG: Footer, Datenschutzerklärung und Impressum als Seiten, Einstellungs-UI, GitHub-Actions-Deploy auf Pages.
- Du: Texte juristisch gegenlesen, Impressum-Angaben liefern, DPA mit Supabase abschließen.

### Phase 4 – Optional
- AG: Antigravity-Support im Sync-Tool (wenn Phase 0 Daten gefunden hat), Badges, Streaks.
- CC: Browser-Upload-Fallback, Plausibilitätsgrenzen.

## Verteilungsprinzip
- CC: alles mit Daten, Sicherheit und Tests (DB, RLS, CLI, Parser).
- AG: alles Sichtbare (UI, Texte, Deploy-Workflow).
- Du: alles, was Konten oder Freigaben braucht.
- Pro Phase nur eine Seite am selben Ordner arbeiten lassen (CLI/DB in `/cli` und `/supabase`, UI in `/web`), damit es keine Merge-Konflikte gibt.

## Vorgehen
Nach Freigabe dieses Konzepts: `superpowers:writing-plans` für Phase 0 und 1, dann bauen.

## Wertung
Überall (Dashboard, Rangliste, `lott report`) zählt **Eingabe + Ausgabe**. Cache wird angezeigt, zählt aber nicht, weil er bis zu ~90 % der Rohsumme ausmacht und je Tool anders gezählt wird.

## Zusammenarbeit
Die verbindlichen Regeln für beide Entwickler und ihre Agenten stehen in `AGENTS.md`.

## Ideen für später
Stand 2026-12-10, in dieser Reihenfolge gedacht. Schon gebaut: Jahres-Kalender (Übersicht, „Gesamt“) und „Meine Daten herunterladen“ (Konto-Einstellungen).

- **Profil-Badge fürs GitHub-README** (Plan unten).
- **Gruppen:** private Ranglisten für einen Freundeskreis, mit Einladungslink und eigenem Titel.
- **Sparsamkeits-Rangliste:** Wertung nach Ausgabe pro Eingabe oder nach Wert pro Tag, damit nicht nur Menge zählt (passt zur Cache-Frage).
- **Erfolge:** Serien von 7, 30 und 100 Tagen, „Nachteule“ aus den Stundenzählern (nur für den Besitzer sichtbar), „1-Mrd.-Club“.
- **Jahresrückblick** im Stil von Spotify, als teilbares Bild.
- **Budget-Linie:** monatliches Limit in Dollar mit Warnung im Dashboard, nur im Browser gespeichert.
- **Mehr Tools:** Parser für Cursor, Copilot, Gemini CLI. Jedes Tool ist die bekannte Änderung an vier Stellen (siehe `AGENTS.md`).
- **Hintergrundprogramm** für echten Auto-Sync auf allen Systemen (Installer für drei Systeme, deshalb groß).

### Plan: Profil-Badge
Ein Bild wie „Lord der Woche · 12 Tage in Folge“, das man ins eigene README setzt: `![](…/badge?u=<GitHub-ID>)`. Damit GitHub es Fremden zeigen kann, muss es ohne Anmeldung abrufbar sein. Das ist neu: bisher sieht jeden Zahlenwert nur, wer angemeldet ist.

1. **Entscheiden:** Das Badge ist ein Opt-in, standardmäßig aus. Es zeigt nur Titel und Serie, keine Token-Zahlen. Wir zeichnen das SVG selbst (kein shields.io, kein Dritter).
2. **Datenbank (Migration 0021):** `profiles.badge_public boolean not null default false`, Spaltenrecht wie bei `visibility`. Eine Funktion `get_badge(p_github_id)`, die an `anon` ausführbar sein darf (gewollt, die Sicherheitswarnung ist dann erwartet), liefert eine Zeile nur bei `badge_public` und Sichtbarkeit `public`. Für „unbekannt“ und „nicht freigegeben“ kommt dieselbe Antwort, damit niemand Namen abtasten kann. Test mit Rollback.
3. **Edge Function `badge`** (Deno, ohne Pflicht-Login, Deploy über den Supabase-Connector): liest `?u=`, ruft `get_badge` mit dem öffentlichen Schlüssel (nie mit der Service-Rolle), baut das SVG und sendet `image/svg+xml`, `Cache-Control: public, max-age=600` und eine strenge CSP. Die GitHub-ID steht in der URL, weil sie sich nicht ändert, wenn jemand seinen Namen wechselt.
4. **Oberfläche:** Schalter in den Konto-Einstellungen, dazu der fertige Markdown-Schnipsel zum Kopieren und eine Vorschau, DE und EN. Die Datenschutzseite nennt die neue öffentliche Ausgabe (Supabase bleibt der Auftragsverarbeiter).
5. **Prüfen:** nicht freigegebene Profile liefern nichts; Aufruf ohne Anmeldung; GitHub lädt Bilder über einen Proxy, das Badge ist also nicht sofort, sondern nach einigen Minuten aktuell.
6. **Grenzen:** Der Gratis-Tarif hat 500.000 Funktionsaufrufe im Monat (der Cache hilft). Aufwand grob ein halber bis ein ganzer Tag.
