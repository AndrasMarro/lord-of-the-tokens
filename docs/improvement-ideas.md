# Verbesserungsideen / Improvement Ideas

Stand 2026-12-16. Gesammelt nach Abschluss von `P1` (Kosten), `P2` (Coach v1) und `P7` (Playbook/Berater-Tab) als Bewertungsgrundlage für Andras und seinen Agenten. Alle Fundstellen wurden direkt im Repo oder im CI-Log geprüft.

---

## 1. Quick Wins (geringes Risiko, jeweils < 1 Std.)

### 1.1 GitHub Actions Node-20-Deprecation beheben
- **Fundstelle:** `.github/workflows/pages.yml` (`node-version: 20` in `test-cli` und `build`), plus veraltete Runner-Warnung bei `actions/checkout@v4` / `actions/setup-node@v4`.
- **Beobachtung:** GitHub Actions wirft bei jedem Deploy eine Deprecation-Annotation (*„Node.js 20 is deprecated … forced to run on Node.js 24“*).
- **Vorschlag:** `node-version: 22` (oder `24`) testen und auf aktuelle Action-Majors heben, sobald verfügbar.

### 1.2 Lazy-Chunk-Leak bei `DayDetail.tsx` schließen
- **Fundstelle:** `web/src/components/TodayHours.tsx` (Zeile 4) importiert `HourChart` und `HoursState` statisch aus `./DayDetail`.
- **Beobachtung:** Vite warnt beim Build (`[plugin vite:reporter]`), dass `DayDetail.tsx` sowohl dynamisch in `App.tsx` als auch statisch über `TodayHours.tsx` (und `ProfileModal.tsx`) importiert wird — der Code-Split für `DayDetail` greift dadurch nicht mehr.
- **Vorschlag:** `HourChart` und `HoursState` in eine eigene Datei `web/src/components/HourChart.tsx` auslagern.

### 1.3 `.DS_Store` in `.gitignore` aufnehmen
- **Fundstelle:** `.gitignore` (enthält bisher nur `node_modules/`, `dist/`, `*.tsbuildinfo`, `.env*`, `*.local`, `.agent/`, `.agents/`).
- **Vorschlag:** `.DS_Store` (und `**/.DS_Store`) ergänzen, damit macOS-Arbeitsordner bei beiden Entwicklern sauber bleiben.

### 1.4 90-Tage-Prüfhinweis im Playbook & Coach (`spar-konzept.md` § 5.3)
- **Fundstelle:** `web/src/playbook.ts` (`PLAYBOOK_CHECKED`), `web/src/coach.ts` (`TIPS[].checked`), `web/src/components/CoachModal.tsx`.
- **Beobachtung:** Alle Einträge tragen jetzt ein Prüfdatum (`checked`). Im `spar-konzept.md` ist vorgesehen, dass Daten älter als 90 Tage automatisch mit „Bitte prüfen“ markiert werden.
- **Vorschlag:** Hilfsfunktion `isStale(checked, today, 90)` ergänzen, die bei Bedarf im Coach- und Berater-Tab einen ruhigen Hinweis anzeigt.

### 1.5 Geschätzte API-Kosten auch am Ende von `lott report`
- **Fundstelle:** `cli/src/report.js` und das neu erzeugte `cli/src/cost.js`.
- **Vorschlag:** Da `cli/src/cost.js` jetzt ohne zweite Wahrheit aus `web/src/cost.ts` generiert wird, kann auch `lott report` am Tabellenende optional eine kurze Kostenzeile (nur für Modelle mit Preisregel) ausgeben — konsistent zu `lott daily` und `lott brief`.

---

## 2. Architektur & Konfliktvermeidung bei Parallelarbeit

### 2.1 `web/src/i18n.ts` und `web/src/App.tsx` aufteilen
- **Fundstelle:** `web/src/i18n.ts` (~2.300 Zeilen) und `web/src/App.tsx` (~1.650 Zeilen).
- **Problem:** Beide Dateien sind Monolithen und laut `AGENTS.md` die häufigsten Merge-Konfliktstellen zwischen zwei parallelen Agenten.
- **Vorschlag:**
  - `i18n.ts` in `web/src/i18n/types.ts`, `web/src/i18n/de.ts`, `web/src/i18n/en.ts` + Barrel-Re-Export `web/src/i18n.ts` aufteilen (bestehende Imports bleiben unverändert).
  - Demo-Daten und Demo-Hilfsfunktionen aus `App.tsx` nach `web/src/demo.ts` sowie Supabase-Abfragen (`fetchUsageRows`, `fetchHourlyRows`, RPC-Wrapper) nach `web/src/api.ts` auslagern.

---

## 3. Produkt- und Feature-Feinschliff

### 3.1 Rechenbeispiel (`whatIf` / `movedRows`) für alle Anbieter
- **Fundstelle:** `web/src/coach.ts` (`ANTHROPIC`, `MID_MODEL`, `movedRows`).
- **Beobachtung:** Das „Was-wäre-wenn“-Rechenbeispiel verschiebt bisher nur teure Anthropic-Modelle (`opus`, `fable`) auf `claude-sonnet-5-5`. Wer hauptsächlich Codex (`gpt-6-2-astra`, `gpt-5-5`) oder Antigravity (`gemini-4-carbon`) nutzt, sieht keinen `whatIf`-Betrag.
- **Vorschlag:** Eine klare Mapping-Tabelle je Hersteller (`anthropic -> claude-sonnet-5-5`, `openai -> gpt-6-1-sol` bzw. `gpt-5-4-mini`, `google -> gemini-4-hydrogen`) mit denselben strengen Preisregeln aus `cost.ts`.

### 3.2 Lokaler Skill `lott-coach` (`P7` letzter offener Punkt)
- **Fundstelle:** `docs/code-roadmap.md` (§ 11) und `plugin/lott/`.
- **Vorschlag:** Als nächsten Schritt einen schlanken Claude-Code-Befehl/Skill `/lott-coach` in `plugin/lott/` anlegen, der nur lokal prüft, wie lang `CLAUDE.md`/`AGENTS.md` ist, welche MCP-Server aktiv sind und ob Unteragenten auf kleinen Modellen laufen — komplett ohne Upload.

### 3.3 Bestehende `[impeccable@1]`-Design-Hinweise in `web/src/coach.css` klären
- **Fundstelle:** `web/src/coach.css` Zeile 7 (`border-top: 3px solid` auf `border-radius: 10px`, Regel `border-accent-on-rounded`) und Zeile 19 (`border-left: 4px solid` auf `border-radius: 10px`, Regel `side-tab`).
- **Beobachtung:** Beide Stellen wurden im Stop-Hook gemeldet, stammen aber aus früheren Commits und wurden bewusst nicht ungefragt geändert.
- **Vorschlag:** Entscheiden, ob die abgerundeten Karten statt dicker Teilränder einen durchgehenden dezenten Rahmen + Tönung bekommen (die Karten haben bereits eigene `CoachIcon`-Kacheln) oder die Ausnahme bewusst im Hook hinterlegt wird.

---

## 4. Vor dem öffentlichen Launch / DB-Abstimmung (`0021`)

### 4.1 Migrationsnummer `0021` abstimmen & Lasttest mit Rollback ergänzen
- **Fundstelle:** `docs/code-roadmap.md` (§ 2 & § 14) und `docs/marketing-konzept.md` (§ 7 Teil A #5 & #8).
- **Vorschlag:** Vor Migration `0021` gemeinsam festlegen, was zuerst kommt:
  1. **Mengen-Plausibilitätsgrenzen** in `_upsert_usage` (Fälschungsschutz vor dem LinkedIn-Launch),
  2. **Profil-Badge** (`badge_public` + `get_badge` + Edge Function), oder
  3. **Neue Tool-Enum-Werte** (`P3`, sobald echte Beispiel-Logs vorliegen).
- Zusätzlich lohnt sich ein Rollback-SQL-Test in `supabase/tests/`, der ~5.000 synthetische Profile erzeugt und `get_leaderboard` sowie `get_community_usage` mit `explain analyze` misst, um Engpässe unter Last früh zu erkennen.
