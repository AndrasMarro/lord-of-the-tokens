# Verbesserungsideen / Improvement Ideas

Stand 2026-12-16. Gesammelt nach Abschluss von `P1` (Kosten), `P2` (Coach v1) und `P7` (Playbook/Berater-Tab) als Bewertungsgrundlage für Andras und seinen Agenten. Alle Fundstellen wurden direkt im Repo oder im CI-Log geprüft.

---

## 1. Quick Wins — erledigt am 2026-12-16

- [x] **1.1 GitHub Actions Node-20-Deprecation:** `.github/workflows/pages.yml` auf `actions/checkout@v7`, `actions/setup-node@v7` (`node-version: 24`), `actions/upload-pages-artifact@v5` und `actions/deploy-pages@v5` angehoben.
- [x] **1.2 Lazy-Chunk-Leak bei `DayDetail.tsx`:** `HourChart` und `HoursState` nach `web/src/components/HourChart.tsx` ausgelagert und `DayDetail` auch in `ProfileModal.tsx` lazy geladen.
- [x] **1.3 `.DS_Store` in `.gitignore`:** ergänzt.
- [x] **1.4 90-Tage-Prüfhinweis im Playbook & Coach:** `isStale(checked, today, 90)` in `web/src/playbook.ts` samt Hinweis im Coach- und Berater-Tab (`web/src/components/CoachModal.tsx`) und Tests.
- [x] **1.5 Geschätzte API-Kosten in `lott report`:** nutzt jetzt `cli/src/cost.js` und zeigt `· ca. $... zu API-Preisen` auf der `Gesamt`-Zeile (nur für Modelle mit Preisregel).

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
