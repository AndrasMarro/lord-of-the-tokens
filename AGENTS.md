# AGENTS.md – Lord of the Tokens

Für alle KI-Agenten (Claude Code, Antigravity, …), die in diesem Repo arbeiten. Konzept und Hintergründe: `KONZEPT.md`.

## Das Wichtigste: zwei Personen arbeiten gleichzeitig
Andras und Oleh arbeiten parallel, jeweils mit einem Agenten, und pushen beide direkt auf `main`. Rechne immer damit, dass der andere gerade etwas gepusht hat.

**Vor Arbeitsbeginn und vor jedem Commit:**
1. `git fetch` und ansehen, was neu ist: `git log --format='%h %an %s' HEAD..origin/main`.
2. Die neuen Commits **lesen**, nicht nur mergen: `git diff HEAD...origin/main --stat`, bei Änderungen an Dateien, die du auch anfasst, den Diff ganz. Verstehe, was der andere gebaut hat, bevor du darauf aufbaust.
3. `git pull --rebase`. Gab es Änderungen oder Konflikte: den Merge-Stand prüfen (`git diff`, Tests laufen lassen), bevor du committest.
4. Vor dem Push noch einmal `git fetch`. Ist inzwischen etwas Neues da, wieder bei Schritt 2.

**Bei Konflikten:** nie blind `ours`/`theirs` nehmen. Beide Änderungen verstehen und so zusammenführen, dass beide Funktionen erhalten bleiben. Danach alle Tests laufen lassen.

**Vorbeugen:** kleine Commits, früh pushen, nicht gleichzeitig dieselbe Datei bearbeiten. Layout-Anpassungen gehören in `web/src/layout.css` statt in die große `App.css`.

## Generierte Dateien nie von Hand mergen
- `web/public/setup.js` wird aus `cli/src` erzeugt: `cd cli && npm run build:setup`, dann neu committen (Test und CI schlagen sonst fehl).
- `web/package-lock.json`: `npm install` neu erzeugen lassen.

## Datenbank (Supabase)
- Änderungen nur als neue Datei `supabase/migrations/NNNN_name.sql`. Nummer vorher auf `origin/main` prüfen, nie eine bestehende Migration ändern.
- Wer eine bestehende Funktion per `create or replace` ändert, startet immer vom **neuesten** Stand (z. B. `_upsert_usage`, zuletzt in `0012_hourly_usage.sql`), sonst gehen die Änderungen der anderen verloren.
- **Stand 2026-12-10:** Alle Migrationen `0001`–`0017` sind in der Live-Datenbank angewendet (geprüft mit `list_migrations`). Es gibt nichts nachzuholen.
- **Kein blindes `supabase db push`.** Die Migrationen wurden über den Supabase-Connector (`apply_migration`) eingespielt, die Live-Historie führt deshalb Zeitstempel-Versionen (`20261210…`) statt `0001`…`0011`. Die CLI hält die lokalen Dateien dann für neu und würde alles erneut ausführen. Neue Migrationen deshalb ebenfalls über den Connector einspielen (`apply_migration`) oder die Historie vorher mit `supabase migration repair` angleichen.
- Repo und Live-Datenbank müssen übereinstimmen. Tests liegen in `supabase/tests/` (`rls.sql`, `hourly.sql`, `visibility.sql`, `lords.sql`, `tools.sql`, `community.sql`), laufen in einer Transaktion mit Rollback und müssen nach jeder Änderung an den Upload-Funktionen alle durchlaufen. Nach jedem Pull prüfen, ob neue Migrationen fehlen (`list_migrations`), und diese einspielen. Jede neue Funktion braucht Zugriffsrechte (`revoke … from public, anon`, dann gezielt `grant`) und einen Test mit Rollback.

## Projektregeln
- **Wertung = Eingabe + Ausgabe, ohne Cache.** Im Dashboard, in der Rangliste und in `lott report`. Cache wird nur angezeigt ("nicht gewertet"). Einzige Ausnahme ist der Schalter "Inkl. Cache" in der Rangliste: standardmäßig aus, ändert nur die Ansicht (`web/src/ranking.ts`, im Browser) und nie die Titel.
- **Datensparsamkeit:** nur Zähler speichern: pro Tag, Tool und Modell die Tokens, dazu pro volle Stunde (Zürcher Zeit) ein Zähler mit Eingabe + Ausgabe (`hourly_usage`). Keine genauen Zeitstempel. Stundenzähler darf nur der Besitzer lesen (RLS), sie erscheinen nie in der Rangliste. Nie Prompts, Antworten, Pfade oder E-Mail-Adressen.
- **Neues Tool:** Die Liste der bekannten Tools steht an vier Stellen: `_upsert_usage` (neue Migration, vom neuesten Stand aus), `UsageTool` in `web/src/parseLogs.ts`, `TOOL_LABELS` in `web/src/components/UsageChart.tsx` und `logPaths` in `web/src/os.ts`; das CLI zusätzlich in `cli/src/parse.js`. Tests, die echte Log-Ordner lesen könnten, setzen `LOTT_<TOOL>_ROOT` auf einen Temp-Ordner. Perplexity hat keine lokalen Logs und kommt nur über den CSV-Import (`web/src/importCsv.ts`).
- **Zwei Parser, ein Ergebnis:** `web/src/parseLogs.ts` (Browser) und `cli/src/parse.js` (CLI) müssen auf denselben Logs identische Zeilen liefern. Ändert sich einer, immer den anderen mit anpassen, `setup.js` neu erzeugen und bei geänderter Ausgabe `CACHE_VERSION` in `cli/src/cache.js` erhöhen. Antigravity legt jede Unterhaltung vierfach ab: gelesen wird nur `transcript.jsonl`, nie `transcript_full.jsonl` oder `chunks/`. Ein Antigravity-Schritt ohne Cache-Lesen und mit mindestens 20.000 Eingabe-Tokens (kalter Cache, ganzer Kontext erneut gesendet) zählt als Cache statt als Eingabe, weil Claude Code dasselbe als Cache-Schreiben bucht (`resendAsCache` in `cli/src/parse.js`, `ANTIGRAVITY_RESEND_MIN` in `web/src/parseLogs.ts`).
- **Sichtbarkeit:** drei Stufen `public` (alle Angemeldeten), `connections` (nur GitHub-Kontakte, die der Besitzer freigibt), `private`. Durchgesetzt in der Datenbank über `_can_view_profile`. Jede neue Funktion, die Zahlen anderer Nutzer ausgibt, muss sie verwenden. Die Kontaktliste (`connections`) schreibt jeder nur für sich selbst und nur mit Treffern unter den Angemeldeten; GitHub-IDs, nie Logins.
- **Lord-Titel:** Platz 1 der Rangliste je Zeitraum (heute, 7 Tage, 30 Tage, insgesamt; Eingabe + Ausgabe, alle Tools) trägt "Lord des Tages/der Woche/des Monats/of the Tokens". `get_lords()` leitet sie aus `get_leaderboard` ab und beachtet damit die Sichtbarkeit. Ausrüsten schreibt nur `profiles.equipped_title` (Spaltenrecht wie `visibility`); angezeigt wird der Titel nur, solange man ihn hält. Alle gehaltenen Titel stehen in der Rangliste unter dem Namen, der höchste links (`LORD_RANK` in `web/src/lords.ts`: Tokens, Monat, Woche, Tag), der ausgerüstete mit Ring; dazu neben dem Namen, in der Kopfzeile und in den Konto-Einstellungen das Symbol des höchsten gehaltenen Titels (`LordMark`: Krone, Mond, Stern oder Sonne), nicht für alle dieselbe Krone.
- Texte immer in **Deutsch und Englisch** (`web/src/i18n.ts`).
- **Startseite und README:** Die Texte der Startseite stehen in `i18n.ts` unter `landing`, die SEO-Tags in `web/index.html`. Die Screenshots in `web/public/img/` stammen aus dem Demo-Modus (`?preview=demo`, Fantasienamen, nie echte Nutzer) und werden von der README und der Startseite genutzt. Das Social-Bild `og-image.jpg` muss ein JPG/PNG bleiben, SVG zeigen Netzwerke nicht an.
- **Tour:** Die Schritte stehen in `web/src/tour.ts`, die Texte in `i18n.ts` unter `tour`, die Ziele sind `data-tour`-Attribute im Markup. Wer ein Element umbenennt oder entfernt, passt den Schritt an. Die Tour läuft wie ein Video: jeder Schritt hat eine Dauer (`ms`) und eine Seite (`route`), der Fortschrittsbalken in `Tour.tsx` schaltet über `animationend` weiter, Pause hält ihn an, bei „reduzierter Bewegung“ startet sie pausiert. Ein neuer Schritt braucht Eintrag in `TOUR_STEPS`, Texte DE/EN und ein `data-tour`-Ziel. Die Animation des Systemfensters (`OsDialog.tsx`) nutzt `logPaths` aus `os.ts`, ein neues Tool erscheint dort also von selbst.
- **Eco-Screen:** `web/src/eco.ts` schätzt Strom, Wasser und CO₂ grob nach Modellgröße. Die Faktoren sind Schätzungen mit Quellen in der Oberfläche; neue Zahlen nur mit Quelle und ohne mehr Genauigkeit vorzutäuschen. Seit 2026-12-10 ist er fest eingebaut: ein Knopf mit Strom, Wasser und CO₂ unter dem Kostenwert im Dashboard (vorher nur als Geheimnis erreichbar). Fünf schnelle Klicks aufs Logo und das Tippen von „eco“ bleiben als Abkürzung.
- **Kosten:** `web/src/cost.ts` schätzt den Wert der Nutzung zu API-Listenpreisen (im Browser, aus den vorhandenen Zählern, nichts Neues gespeichert). Jede Preisregel braucht eine Quelle und ein Prüfdatum im Kommentar. Modelle ohne Regel bleiben ohne Preis und fließen nicht in die Summe, Preise werden nie geraten. Neue Preise gegen die Kosten prüfen, die Claude Code (`totalCostUSD`) und Grok Build (`costUsdTicks`, 1e10 je Dollar) selbst loggen. Mit der Wertung (Eingabe + Ausgabe) hat das nichts zu tun, die Kosten zählen Cache mit.
- **Tägliche Flamme:** `web/src/streak.ts` zählt aus den vorhandenen Tageszahlen (30 Tage, alle Tools), an wie vielen Tagen in Folge Nutzung war; heute noch leer heißt „gefährdet“, die Serie bleibt bis Mitternacht (Zürcher Zeit). Nichts wird gespeichert; bei 30 Tagen am Stück zeigt die Zahl ein „+“, weil mehr als das Fenster nicht bekannt ist.
- **Zeitraum der Übersicht:** Schalter Heute / 7 Tage / 30 Tage / Gesamt (`Range` in `web/src/series.ts`, gemerkt in `lott_range`). Geladen werden immer mindestens 30 Tage (die Flamme braucht sie), „Gesamt“ liest den ganzen Verlauf seitenweise, weil PostgREST höchstens 1.000 Zeilen je Anfrage liefert (`fetchUsageRows`). „Heute“ zeigt statt der Tagesbalken die Stunden von heute (Stundenzähler, nur für den Besitzer).
- **Meistgenutzt:** Unter der Rangliste. Community = `get_community_usage(p_days)` (Eingabe + Ausgabe, nur Profile, die der Aufrufer sehen darf, über `_can_view_profile`; Test `supabase/tests/community.sql`). Welt = `web/src/worldUsage.ts`, erzeugt mit `node scripts/update-world-usage.mjs` aus der öffentlichen OpenRouter-Rangliste: Tokens der Top-Modelle **eines Tages**, nur über OpenRouter vermittelter API-Verkehr, nicht „die Welt“. Datum und Quelle stehen in der Oberfläche; das Skript bricht ab, wenn sich das Seitenformat ändert, statt falsche Zahlen zu schreiben. Ab und zu neu laufen lassen und committen.
- **Lizenz:** MIT (`LICENSE`), Urheber "Lord of the Tokens contributors".
- Keine Secrets ins Repo oder in den Chat. `.env.local` bleibt lokal.
- Commit-Mail ist die GitHub-noreply-Adresse, nie die echte.
- **Keine `Co-Authored-By`- oder „Generated with“-Zeilen** in Commits und Pull Requests. Es steht nur die Person als Autor, die committet.

## Prüfen vor jedem Push
```bash
cd cli && npm test
cd ../web && npx tsc -b && npx vitest run && npm run build
```
Nach dem Push läuft der Deploy auf GitHub Pages automatisch (`.github/workflows/pages.yml`). Prüfe, dass er für deinen Commit grün ist.
