# Lord of the Tokens: Code-Roadmap

Stand 2026-12-13. Nur Programmierung, kein Marketing (siehe [`marketing-konzept.md`](marketing-konzept.md)) und keine Spar-Inhalte (siehe [`spar-konzept.md`](spar-konzept.md)). Einstieg und Landkarte: [`../KONZEPT.md`](../KONZEPT.md). Aufwände sind grobe Schätzungen für eine Person mit Agent.

Kennzeichnung: **[geprüft]** = in einer Sitzung an Quelle, Code oder Git-Historie nachgesehen. **[Annahme]** = noch nicht belegt, vor dem Bauen prüfen.

Aufbau: 1 Erledigt, 2 Regeln, 3 Überblick, 4 bis 11 offene Phasen P0 bis P7, 12 Aufteilung, 13 Offene Fragen, 14 Später, 15 Quellen.

---

## 1. Erledigt

### 1.1 Die ursprünglichen Phasen 0 bis 4 **[geprüft]**

Geprüft an den Migrationen `0001` bis `0020`, `cli/src`, `web/src`, `.github/workflows/pages.yml` und den Commits. Alle Migrationen sind laut `AGENTS.md` (Stand 2026-12-10) in der Live-Datenbank angewendet; das habe ich hier nicht neu abgefragt.

- [x] **Phase 0, Spike:** Log-Parser für Claude Code; Antigravity-Format dokumentiert in [`antigravity-logs.md`](antigravity-logs.md).
- [x] **Phase 1, Auth + Upload:** Supabase (EU), GitHub-Login, Schema mit RLS, Upload per Funktion (`0003`), CLI mit `sync`, `--dry-run`, `report`, `status`, `init`, `setup`, Hook-Einrichtung, Dashboard.
- [x] **Phase 2, Rangliste:** Rangliste mit Zeiträumen und Tool-Filter (`0005`, `0008`), Wertung ohne Cache (`0009`). **Abweichung:** Gruppen mit Invite-Code wurden nie gebaut. Stattdessen gibt es die Sichtbarkeit „Nur Kontakte“ (`0013`, `connections`). Gruppen stehen unter „Später“.
- [x] **Phase 3, Datenschutz + Launch:** Konto löschen (`0010`), Sichtbarkeit serverseitig, Datenschutzseite, Deploy auf GitHub Pages. **Offen aus dieser Phase:** das Impressum (die Seite ist gebaut, die Angaben in `web/src/imprint.ts` sind leer, deshalb gibt es weder Seite noch Link) und der Auftragsverarbeitungsvertrag mit Supabase (nicht prüfbar, liegt bei Andras). Beides steht in [`marketing-konzept.md`](marketing-konzept.md), Abschnitt 7.
- [x] **Phase 4, Optional:** Antigravity und Codex im CLI und im Browser, Browser-Upload als Weg ohne Installation, tägliche Flamme. **Nur teilweise:** Plausibilitätsgrenzen (`0011` lässt nur bekannte Tools, plausible Daten und begrenzte Modellnamen zu, Mengen werden nicht begrenzt). **Nicht gebaut:** Badges (Plan unter „Später“).

### 1.2 Releases und spätere Commits **[geprüft]**

Alle drei Tags stammen vom 2026-12-10.

| Stand | Inhalt (nach Commit-Betreff) |
|---|---|
| `v1.0.0` (`e44e3a5`) | Lord-Titel, Schalter „Inkl. Cache“, Stundenzähler (`0012`), Sichtbarkeit „Nur Kontakte“ (`0013`), Startseite mit SEO, Guide mit Systemerkennung |
| `v1.1.0` (`6d397c5`) | Grok Build und Perplexity per CSV (`0016`), Eco-Anzeige, geführte Tour, README, MIT-Lizenz |
| `v1.2.0` (`e8a591d`) | Geschätzter Wert zu API-Listenpreisen je Modell (`cost.ts`) |
| danach, 13 Commits bis `a5af01b` (2026-12-11) | Titel und Tages-Detail mit Stunden, Fußabdruck-Knopf, Ordner merken (Chromium), Titel-Embleme, tägliche Flamme, Tour als Video, Zeitraum-Schalter, „Meistgenutzt“ (`0017`), Rangliste als Hero-Seite, Gruppierung nach Woche und Monat, Impressum-Seite, Windows-sicherer Hook, Antigravity-Sperre (`0019`), Modellnamen zusammengeführt (`0020`), Jahres-Kalender, Datenexport, installierbare App mit Service Worker, Marken-Symbole |

Zusammenarbeit: 71 Commits, 36 von Oleh Hnatkovskyi, 35 von AndrasMarro (`git log`, Stand 2026-12-13).

---

## 2. Regeln für alle Phasen (aus `AGENTS.md`)

- Vor jeder Phase `git fetch`, neue Commits lesen, `git pull --rebase`. Oleh pusht parallel auf `main`.
- **Zwei Parser, ein Ergebnis:** `web/src/parseLogs.ts` und `cli/src/parse.js` müssen auf denselben Logs dieselben Zeilen liefern. Danach `cd cli && npm run build:setup`, `CACHE_VERSION` in `cli/src/cache.js` erhöhen, wenn sich die Ausgabe ändert.
- **Neues Tool = vier Stellen** (`_upsert_usage` per neuer Migration vom neuesten Stand, `UsageTool` in `parseLogs.ts`, `TOOL_LABELS` in `UsageChart.tsx`, `logPaths` in `os.ts`; im CLI zusätzlich `parse.js` und das `TOOL_LABELS` in `report.js`). Dazu `brands.ts` für Symbole. Tests setzen `LOTT_<TOOL>_ROOT` auf einen Temp-Ordner.
- Migrationen nur als neue Datei, Nummer vorher auf `origin/main` prüfen. Die nächste freie Nummer ist `0021` (Stand 2026-12-13), die geplante Badge-Migration (siehe „Später“) trägt dieselbe Nummer: **vorher mit Oleh klären**. Einspielen über den Supabase-Connector, nicht per `db push`. **Das ändert die Live-Datenbank, deshalb jeweils kurz bei Andras nachfragen.**
- Texte immer DE und EN (`web/src/i18n.ts`). Nichts Neues in der Datenbank speichern, wenn es lokal geht. Neuer lokaler Speicher braucht eine Zeile in der Datenschutzseite („Browser-Speicher“).
- Vor jedem Push: `cd cli && npm test`, `cd ../web && npx tsc -b && npx vitest run && npm run build`.

---

## 3. Phasen im Überblick

| Phase | Was | Aufwand | Abhängigkeit | Stand |
|---|---|---|---|---|
| **P0** | Coach-Beta | gebaut | – | live (2026-12-15: Knopf über der Übersicht, großes Fenster mit Zahlen-Karten und 9 Tipp-Karten mit Schritten) |
| **P1** | `lott daily` (CLI) | 0,5 Tag | – | **fertig** (inkl. geteilter API-Preistabelle aus `web/src/cost.ts`) |
| **P2** | Coach v1 (Feinschliff, Tour, mehr Regeln) | 1 Tag | Rückmeldung zur Beta | **fertig** (Tour, Ausreißer-Tag, Nachtschicht aus Stundenzählern, nächste Stufe, Tipps zu lokalen Modellen und Spezialwerkzeugen, Modell-Anteil im Knopf, Datenschutz; offen nur die Grundsatzfrage zur öffentlichen Effizienz-Wertung) |
| **P3** | 16 neue Tools | 1 bis 2 Wochen, in Paketen | je Paket Beispiel-Logs | offen |
| **P4** | Limits (5 Stunden, Woche) und lokale Benachrichtigungen | 3 bis 4 Tage | P1, teils P3 | **fertig** (Claude Code und Codex; Windows-Benachrichtigung und andere Tools offen) |
| **P5** | Desktop-Mod / Plugin „Usage-Anzeige“ | 2 bis 3 Tage | P1, P4 | **gebaut, nicht in Claude Code ausprobiert** (Status-Zeile, `/lott`, Start-Hinweis; Fenster und Coach-Tipp offen) |
| **P6** | Offline-Funktion | 3 bis 4 Tage in Stufen | unabhängig | **fertig** (6a bis 6e; Offline-Upload mit echtem Login noch nicht durchgespielt) |
| **P7** | Playbook/Berater, Router-Anleitung | siehe [`spar-konzept.md`](spar-konzept.md) | P2 | **teils fertig** (12-Einträge-Playbook, Browser-Wizard, Kopiervorlage, R0/R1-Vorlagen, R3-Router-Hinweise im Tab „Berater“; offen: lokaler Skill `lott-coach`) |

Empfehlung: **P1 und P2 zuerst** (klein, sofort sichtbar), dann P4, dann P6, parallel P3 in Paketen, am Ende P5. Begründung: P5 baut auf P1 und P4 auf, P3 ist der größte Brocken und hängt an Beispiel-Logs.

---

## 4. P0: Coach-Beta

Lokal im Arbeitsordner, **nicht committet** (`git status` zeigt `web/src/App.tsx` und `web/src/i18n.ts` als geändert, die übrigen Dateien als neu). Der Stand „Tests grün: 122 Web-Tests, 38 CLI-Tests, `tsc` und Build ohne Fehler“ stammt aus der Vorgängerfassung dieses Dokuments und wurde hier nicht neu ausgeführt.

| Datei | Inhalt |
|---|---|
| `web/src/coach.ts` | Regeln (reine Funktionen): Modell-Mix, Rechenbeispiel „ein Drittel auf das mittlere Modell“ mit Kosten und Strom/CO₂, Abo-Wert, Vorher/Nachher, Tipp-Katalog. Alle Schwellen oben als Konstanten. |
| `web/src/coach.test.ts` | 8 Tests (zu wenig Daten, Modell-Mix, Rechenbeispiel erhält die Token-Summe, andere Anbieter bleiben unberührt, Abo, Vorher/Nachher) |
| `web/src/components/CoachModal.tsx`, `web/src/coach.css` | Dialog „Coach (Beta)“ |
| `web/src/i18n.ts` | Texte DE und EN, 8 Tipps mit Quelle |
| `web/src/App.tsx` | Knopf „✦ Coach · Beta“ neben dem Zeitraum-Schalter über der Übersicht (nicht mehr in der Kennzahlen-Spalte, die machte die Karte zu hoch), rechnet auf den letzten 30 Tagen unabhängig vom Zeitraum-Schalter |

Ausprobieren: `cd web && npm run dev`, dann `http://localhost:5173/lord-of-the-tokens/?preview=demo` öffnen und auf „Coach · Beta“ klicken.

Checkliste:

- [x] Regeln, Tests, Dialog, Texte DE/EN und Knopf gebaut
- [ ] Tests und Build vor dem Commit neu laufen lassen (Zahlen oben sind alt)
- [ ] Committen und pushen (macht der Mensch im Haupt-Chat; vorher `git fetch`, `i18n.ts` ist die häufigste Konfliktstelle)
- [ ] Rückmeldung von Andras und Oleh zur Beta einholen (Voraussetzung für P2)

**Bewusst noch nicht drin:** Cache-Hinweise (Lesen und Schreiben sind in einem Zähler vermischt, siehe `CACHE_WRITE_SHARE` in `cost.ts`), Sitzungslängen (nicht gespeichert), Tour-Schritt, Effizienz-Wertung, Berater/Playbook, lokale Modelle als Tipp.

---

## 5. P1: `lott daily`

**Stand 2026-12-15: gebaut** (`cli/src/daily.js`, `lott daily`, `--week` mit Balken, `--json`, `--date`, Farbe im Terminal, `--no-color` und `NO_COLOR` schalten sie ab). Der Installer legt zusätzlich das Skript `lott` (Linux/macOS) bzw. `lott.cmd` (Windows) neben `lott.mjs` ab und kopiert es nach `~/.local/bin`, wenn dieser Ordner schon im PATH ist. Der PATH selbst wird nie verändert. Die Streak zählt hier über die ganze Log-Historie, die Website sieht nur 30 Tage. `--json` liefert `days[]` (je Tool Eingabe, Ausgabe, Cache, `score`), `total`, `streak` und `atRisk`; P5 liest das.

Ziel: Ein Befehl, der in einer Sekunde zeigt, was heute verbraucht wurde. Funktioniert offline, liest nur lokale Logs (wie `lott report`). Aufwand 0,5 Tag.

```
$ lott daily
Heute, 13.12.2026

Claude Code   1.204.331   (Eingabe 312.004 + Ausgabe 892.327)   Cache 41,2 Mio. (nicht gewertet)
Codex           188.020
Gesamt        1.392.351   · ca. $14,20 zu API-Preisen

Serie: 12 Tage
```

(Die Zahlen sind ein Beispiel, keine Messung.)

Checkliste:

- [x] Neue Datei `cli/src/daily.js`, in `cli/src/index.js` als Befehl eintragen (dort stehen heute `report`, `login`, `sync`, `init`, `status`, `setup`)
- [x] Optionen `--week`, `--json` (maschinenlesbar, wird von P5 genutzt), `--date YYYY-MM-DD`
- [x] Wertung bleibt Eingabe + Ausgabe, Cache wird nur angezeigt (Projektregel)
- [x] Zeitzone Zürcher Zeit wie überall
- [x] Tests in `cli/test/daily.test.js` (8 Tests, Zeilen im Test selbst statt Log-Dateien)
- [x] **Abnahme:** gleiche Zahlen wie `lott report`, geprüft am 2026-12-14 für drei echte Tage (14., 10. und 9.12.: Eingabe, Ausgabe und Cache identisch)
- [x] Version 1 ohne Kosten (Variante B), siehe unten
- [x] Folgeschritt: Kosten per Variante A nachziehen (`cli/scripts/build-setup.js` erzeugt `cli/src/cost.js` aus `web/src/cost.ts`)

**Kosten im CLI:** Die Preistabelle liegt in `web/src/cost.ts`. Ein zweites Exemplar im CLI wäre eine zweite Wahrheit. Variante A (empfohlen als Folgeschritt): die Tabelle beim Bauen nach `cli/` erzeugen, genau wie `setup.js`. Variante B: Version 1 zeigt keine Kosten. Empfehlung: mit B starten und A als Folgeschritt machen.

---

## 6. P2: Coach v1

Aufwand 1 Tag, braucht die Rückmeldung zur Beta (P0).

- [x] Tour-Schritt „coach“ (nach der Flamme, Ziel `data-tour="coach"` am Knopf; ohne Klick, damit die Tour das Fenster nicht öffnet)
- [x] Regel Ausreißer-Tag (`outlierOf`: ab dem 3-Fachen des Medians und mindestens 100.000 Tokens, mindestens 5 Tage mit Nutzung; Karte mit Knopf „Tag ansehen“, öffnet das Tages-Detail), Tests in `coach.test.ts`. Sie sagt nur, dass der Tag auffiel, nicht warum
- [x] Regel Nachtschicht-Anteil aus den Stundenzählern (nur für den Besitzer sichtbar), mit Schwelle und Test
- [x] Regel Tool-Vielfalt „Deine nächste Stufe“ (`nextStepOf`: ein Tool → Skills und MCP mit Knopf zum Tab Erweiterungen, mehrere → Arbeit aufteilen; ohne Wertung), Test vorhanden
- [x] Tipps zu lokalen Modellen und „Werkzeug statt Text“ (Higgsfield, Blender, Figma), jeweils mit Quelle und Prüfdatum
- [x] Knopf im Dashboard zeigt den Modell-Anteil („69 % Spitzenklasse“) statt nur „Sparhinweise“
- [x] Datenschutzseite: Der Absatz „Browser-Speicher“ nennt den Coach (was du ausprobiert hast, Abo-Preis), seit Commit `bb5df36`; die Schlüsselnamen stehen dort bewusst nicht
- [ ] Entscheidung offen: öffentliche Effizienz-Wertung. Empfehlung: hier **nicht** bauen (siehe [`spar-konzept.md`](spar-konzept.md), 4.5)

---

## 7. P3: Neue Tools

Die Liste aus dem Screenshot von Andras: Claude Code, Codex, OpenCode, Amp, Droid, Codebuff, Cline, Hermes Agent, pi-agent, Goose, OpenClaw, Kilo, Kimi, Qwen, GitHub Copilot CLI, Gemini CLI, Antigravity, Grok Build CLI, ZCode, DeepSeek Harness.

Schon drin: Claude Code, Codex, Antigravity, Grok. **Neu: 16** (Perplexity läuft separat über den CSV-Import).

**Bestandsaufnahme 2026-12-15 (Rechner von Andras, geprüft mit `find` und `ls`):** Von den 16 neuen Tools liegt **kein** Log-Ordner vor. Vorhanden sind nur `~/.claude`, `~/.codex`, `~/.grok`, `~/.gemini/antigravity*` (schon abgedeckt) und `~/.copilot`. Letzteres ist die Copilot-Desktop-App mit einer großen SQLite-Datei (`data.db`, u. a. eine Tabelle `session_context_usage`), keine JSONL-Sitzungen mit Token-Zählern wie beim CLI. Ich habe keine Token-Zähler darin gefunden und baue dafür nichts. `~/.gemini/antigravity-cli` hat 0 Dateien `transcript.jsonl`, dort ist also nichts zu lesen. **Ohne echte Logs von dir oder Oleh gibt es keinen Parser.** Siehe „Offene Fragen“ am Ende.

**Ehrlich vorweg:** Für jedes Tool braucht es das **echte Log-Format**, und für die meisten ist es nicht geprüft. Ohne Beispiel-Logs wird kein Parser gebaut, sonst entstehen Zahlen, die nicht stimmen. Wege zu Formaten: (1) die Dokumentation des Tools, (2) anonymisierte Beispiel-Dateien von Andras oder Oleh, (3) als Orientierung für **Ort und Aufbau** der Dateien offene Projekte wie Tokscale oder ccusage anschauen (Lizenz vorher prüfen, Code nicht einfach kopieren, die Zähl-Regeln von uns gelten: Eingabe, Ausgabe, Cache getrennt).

Die Zuordnung der Namen ist eine **[Annahme]** (Droid = Factory, Amp = Sourcegraph Amp, Kilo = Kilo Code, Qwen = Qwen Code, Kimi = Kimi CLI), bitte bestätigen. Vorgeschlagene Kennungen: `opencode`, `amp`, `droid`, `codebuff`, `cline`, `hermes`, `pi`, `goose`, `openclaw`, `kilo`, `kimi`, `qwen`, `copilot-cli`, `gemini-cli`, `zcode`, `deepseek`.

Pakete nach Wahrscheinlichkeit, dass ein Format bekannt und leicht ist:

| Paket | Tools | Hinweis |
|---|---|---|
| **3a** | Gemini CLI, Qwen Code, Kimi CLI | Verwandte Werkzeugfamilien, vermutlich JSON/JSONL-Sitzungen **[Annahme]** |
| **3b** | OpenCode, Goose | Speichern vermutlich in einer Datenbank **[Annahme]**. Im Browser bräuchte das SQLite im Browser (neue Abhängigkeit), im CLI geht das mit Node. Entscheidung nötig, siehe unten. |
| **3c** | Cline, Kilo | Erweiterungen im Editor, Daten liegen im Editor-Speicher (je Betriebssystem anders) **[Annahme]** |
| **3d** | Amp, Droid, Codebuff, GitHub Copilot CLI | Format prüfen, teils eigene Konten/Server, dann evtl. gar keine lokalen Zähler |
| **3e** | Hermes Agent, pi-agent, OpenClaw, ZCode, DeepSeek Harness | **Format unbekannt**, nur mit Beispielen oder Doku |

Fortschritt je Paket:

- [ ] 3a Gemini CLI, Qwen Code, Kimi CLI
- [ ] 3b OpenCode, Goose (erst die SQLite-Entscheidung treffen)
- [ ] 3c Cline, Kilo
- [ ] 3d Amp, Droid, Codebuff, GitHub Copilot CLI
- [ ] 3e Hermes Agent, pi-agent, OpenClaw, ZCode, DeepSeek Harness
- [ ] Namenszuordnung bestätigt (offene Frage 1)

Definition of Done, pro Tool:

- [ ] Beispiel-Log als Fixture, Test für Browser **und** CLI mit gleichem Ergebnis
- [ ] `parseLogs.ts`, `parse.js`, `logPaths` (alle drei Betriebssysteme), `LOTT_<TOOL>_ROOT` für Tests
- [ ] `TOOL_LABELS` (Web und CLI), `brands.ts` (Symbol, Farbe, Link, Prüfdatum), Tool-Filter, Tour-Animation (`OsDialog.tsx` nutzt `logPaths` von selbst)
- [ ] `cost.ts`-Regel nur mit Quelle und Prüfdatum, sonst „kein Preis“
- [ ] `eco.ts`-Zuordnung prüfen (Modellgröße)
- [ ] Eine Migration pro Paket mit der erweiterten Tool-Liste in `_upsert_usage` (neuester Stand beachten, Antigravity-Sperre aus `0019` nicht verlieren), Test mit Rollback, danach Einspielen nach Rückfrage
- [ ] `npm run build:setup`, `CACHE_VERSION` erhöhen, README und Startseite (`landing` in `i18n.ts`, „works with N tools“-Abzeichen) anpassen

**Offene Entscheidung SQLite:** Zwei Parser, ein Ergebnis gilt auch hier. Wenn OpenCode/Goose nur über SQLite lesbar sind, gibt es zwei Wege: im Browser `sql.js` (WebAssembly, ca. 1 MB, neue Abhängigkeit) oder das Tool zunächst **nur im CLI** anbieten und im Browser „nur über das CLI“ anzeigen. Empfehlung für Version 1: Zweiteres.

Hinweis: Cursor stand in den alten „Ideen für später“ und in [`marketing-konzept.md`](marketing-konzept.md) (Abschnitt 5.2, Weg B), ist aber nicht in der Liste oben. Bei Bedarf als eigenes Paket aufnehmen.

---

## 8. P4: Limits (5 Stunden, Woche) und Benachrichtigungen

Aufwand 3 bis 4 Tage, braucht P1 und teils P3.

### 8.1 Was die Anbieter hergeben **[geprüft]**

| Anbieter | Quelle der Limit-Daten | Stand |
|---|---|---|
| **Claude Code** (Abo) | Die Status-Zeile bekommt als JSON `rate_limits.five_hour` und `rate_limits.seven_day`, je mit `used_percentage` und `resets_at` (Unix-Sekunden). Jedes Fenster kann fehlen, und ein Fenster verschwindet nach dem Reset. Offiziell dokumentiert, ein Fehler in Version 2.1.96 war im April 2026 gemeldet und geschlossen. | gut |
| **Codex** | Die Sitzungsdateien enthalten in `token_count`-Ereignissen `rate_limits` mit `primary` (300 Minuten) und `secondary` (10.080 Minuten), je `used_percent` und `resets_at` oder `resets_in_seconds`. **Nicht offiziell dokumentiert**, Feldnamen in Quellen uneinheitlich. | brauchbar, Format am echten Log prüfen |
| Gemini CLI, Copilot, Antigravity, Grok, andere | **nicht geprüft** | offen |

Regel: **Wo es keine Daten gibt, steht „keine Daten“. Nie schätzen**, nie Prozente erfinden.

### 8.2 Datenschutz und Ort

Limit-Stände sind **persönlicher, flüchtiger Zustand**. Sie gehören **nicht** in die Datenbank (Prinzip: nur Zähler). Alles bleibt lokal:

- **Claude Code:** Die Limits stehen nicht in den Logs, nur in der Status-Zeile. Ein kleines Skript (`lott statusline`) liest das JSON von der Standardeingabe, schreibt den letzten Stand nach `~/.config/lott/limits.json` und druckt die Anzeige. So kennen auch `lott limits` und der Desktop-Mod (P5) den Stand.
- **Codex:** Der Parser liest das neueste `token_count`-Ereignis. Im Browser geht das ohne neue Rechte, weil dieselben Dateien schon geparst werden.

### 8.3 Anzeige

- `lott limits`: „5 h: 42 % · Reset in 2 h 13 min · Woche: 18 % · Reset Sa 09:00“ je Anbieter.
- Dashboard: Karte „Limits“ nur für Anbieter mit Daten (Codex im Browser, Claude über das CLI; wenn der Browser den Stand nicht lesen kann: Hinweis „im Terminal sichtbar“).
- Hinweis zum Alter: „Stand vor 12 Minuten“, denn Limit-Daten sind nur aktuell, solange das Tool läuft.

### 8.4 „Push-Nachricht, wann Reset ist oder war“

Drei Möglichkeiten, Empfehlung zuerst:

| Weg | Wie | Urteil |
|---|---|---|
| **Lokale Desktop-Benachrichtigung** | Das schon geplante Hintergrundprogramm (60-Sekunden-Timer über `launchd`/`crontab`) setzt beim Stand einen einmaligen Auslöser zum `resets_at`: „Dein 5-Stunden-Limit ist zurückgesetzt“. Zusätzlich optional bei 80 %. Linux: `notify-send`, macOS: `osascript`, Windows: Toast. | **Ja.** Kein Server, kein Datenschutzproblem. |
| **Beim Öffnen der App/Status-Zeile** | „Reset war um 14:05“ (also „war“) beim nächsten Blick | **Ja**, kostet fast nichts |
| **Web-Push aufs Handy** | Braucht einen Push-Server und gespeicherte Abo-Adressen **und** dort den Reset-Zeitpunkt, also persönliche Daten bei uns | **Nein**, widerspricht „nur Zähler“ |

Offen und **zu prüfen [Annahme]:** Auf Linux ohne Desktop-Umgebung gibt es kein `notify-send`. Windows hat ein anderes Planungssystem als `cron`. Laut `PRODUCT.md` deckt das Hintergrundprogramm von `setup.js` macOS und Linux ab; das README bestätigt, dass es unter Windows keinen Hintergrund-Timer gibt (nur den Hook nach jeder Claude-Code-Sitzung). Windows wäre also neu.

Checkliste:

- [x] Parser für beide Formate (Claude-Status-Zeile, Codex-`token_count`) mit Tests (`cli/src/limits.js`, `web/src/limits.ts`): Fenster fehlt, Fenster abgelaufen, `resets_at` und `resets_in_seconds`, Zeitberechnung mit festem Datum
- [x] `lott statusline` schreibt `~/.config/lott/limits.json`. Einrichten mit `lott init --statusline`: setzt `statusLine` in `~/.claude/settings.json` nur, wenn dort noch keine steht
- [x] **Reset-Benachrichtigung ohne Hintergrundprogramm:** Claude Code ruft die Status-Zeile auch auf, wenn ein Fenster `resets_at` erreicht (Doku, 2026-12-15 gelesen). Dabei fehlt das Fenster im JSON, `lott statusline` merkt das und meldet es einmal (Linux `notify-send`, macOS `osascript`). Gilt nur, solange eine Claude-Code-Sitzung offen ist. Ein Reset, der länger als 6 Stunden zurückliegt, löst nichts mehr aus.
- [x] `lott limits` zeigt je Anbieter Stand, Reset und Alter, sonst „keine Daten“ (`--json`, Farbe wie `lott daily`). Nach einem Reset steht „Reset war um …“ und das letzte Prozent als „zuletzt“
- [x] Dashboard-Karte „Limits“ (nur Codex, aus dem zuletzt importierten Ordner, nur im Browser gespeichert, Texte DE/EN, Hinweis auf `lott limits` für Claude Code)
- [x] Lokale Benachrichtigung zum Reset (Linux, macOS). **Windows: offen** (offene Frage 6)
- [x] Format der Codex-Felder am echten Log geprüft (2026-12-15): `payload.rate_limits.primary` mit `used_percent`, `window_minutes`, `resets_at`; `secondary` kann `null` sein. Bei einem kostenlosen Konto war das Fenster 43.200 Minuten (30 Tage). Das Ereignis kann ohne `info` kommen
- [x] Datenschutzseite ergänzt (Limit-Stand im Browser, entfernt beim Abmelden und Löschen)

---

## 9. P5: Desktop-Mod / Plugin (wie bei Ponytail)

Ziel: In Claude Code und der Desktop-App immer sichtbar, wie viel verbraucht ist, ohne ein Fenster zu öffnen. Aufwand 2 bis 3 Tage, braucht P1 und P4.

- [x] **Status-Zeile:** `Lott · 5 h 42 % ↻ 2 h 13 min · Woche 18 % · heute 1,2 Mio. ≈ $14,2` aus dem neuen `lott brief` (eine Zeile aus Limit-Datei, Codex-Sitzungen, Tageswert und erzeugter API-Preistabelle; im Plugin `plugin/lott/hooks/register.ts`, Aktualisierung alle 2 Minuten im Hintergrund). **Geteilte Wahrheit:** `cli/scripts/build-setup.js` erzeugt `cli/src/cost.js` beim Bauen direkt aus `web/src/cost.ts`
- [x] **Befehl `/lott`:** gibt `lott daily` und `lott limits` aus. Der Coach-Tipp des Tages fehlt noch (die Tipps liegen nur im Web, `i18n.ts`)
- [x] **Meldung beim Sitzungsstart:** einmal pro Sitzung dieselbe Zeile als Hinweis (Toast)
- [ ] Optional: Fenster oder Leiste in der Desktop-App (Anleitung des Skills `plugin-authoring` am 2026-12-15 gelesen: Fenster ginge als `ui.open` mit `Pane`, noch nicht gebaut)
- [x] Verteilung als Plugin im Repo (`plugin/lott/`, `.claude-plugin/marketplace.json`), Installationsanleitung im README
- [x] **Abnahme (teilweise):** Der Tageswert von `lott brief` stimmt mit `lott daily` überein (am 2026-12-15 geprüft). Das Plugin ist **nur typgeprüft** (gegen die Typen des Engines), noch nicht in Claude Code geladen und mit `claude plugin validate` geprüft, weil `claude` hier nicht im PATH liegt. Die Anzeige selbst kostet nichts, der Text wird im Hintergrund erneuert; ein Lauf von `lott brief` braucht rund 0,8 s CPU alle 2 Minuten. Zum Ausprobieren: `claude --plugin-dir plugin/lott`

---

## 10. P6: Offline-Funktion

**Was heute schon geht [geprüft]:** Die App ist installierbar (PWA) und der Service Worker (`web/public/sw.js`) lädt die Oberfläche aus dem Zwischenspeicher. `lott report` liest lokale Logs, braucht also kein Netz. **Was nicht geht:** die Daten, denn Dashboard und Rangliste kommen aus Supabase.

Die Umsetzung in Stufen, jede einzeln nützlich:

| Stufe | Was | Aufwand | Anmerkung |
|---|---|---|---|
| **6a** | **Prüfen**, dass die Oberfläche offline startet, und einen ruhigen „Du bist offline“-Hinweis | 0,5 Tag | Test im Browser mit „Offline“-Modus |
| **6b** | **Eigene Zeilen lokal zwischenspeichern** (IndexedDB), „Stand: vor 2 Std.“. Dashboard, Coach, Wert, Eco, Kalender laufen dann offline aus den zuletzt geladenen eigenen Zahlen. | 1 bis 1,5 Tage | **Nicht im Service Worker**, der darf laut Projektregel nie Zahlen cachen. Eigener Code in der App. Beim Abmelden und beim Löschen des Kontos wird der Speicher geleert. Datenschutzseite „Browser-Speicher“ ergänzen. |
| **6c** | **Upload-Warteschlange:** Wer offline Logs liest oder einen Ordner wählt, bekommt die Zähler vorgemerkt und beim Wiederkommen hochgeladen (`online`-Ereignis, kein Hintergrund-Sync, weil der nur in Chromium geht) | 1 Tag | Zähler sinken nie, Neusenden ist sicher (steht schon im CLI) |
| **6d** | **Lokaler Modus ohne Konto:** Ordner wählen, Dashboard und Coach aus den Logs, ohne Anmeldung und ohne Upload | 1 Tag | Gut für Neugierige und fürs Datenschutz-Argument. Rangliste bleibt dann aus. |
| **6e** | Rangliste offline: letzter Stand mit Hinweis, oder ausblenden | 0,5 Tag | **Sichtbarkeit beachten:** Zahlen anderer lokal zu speichern ist heikel (sie können später auf privat gestellt werden). Empfehlung: **nicht** speichern. |

Checkliste:

- [x] 6a Offline-Start (am 2026-12-13 in Chrome gegen die Live-Seite geprüft) und Hinweis „Offline“ (DE/EN, `PwaBar`); der Text sagt jetzt, dass der zuletzt geladene Stand zu sehen ist
- [x] 6b Eigene Zeilen und Profil in IndexedDB (`web/src/offlineCache.ts`), die Übersicht öffnet sofort mit dem gespeicherten Stand und aktualisiert dann; ohne Verbindung steht „Offline · zuletzt geladen vor …“ statt „Live“. Geleert beim Abmelden und bei Kontolöschung, Datenschutzseite ergänzt. Ein anderer Nutzer auf demselben Gerät bekommt den Speicher nie zu sehen (Schlüssel = Nutzer-ID)
- [x] 6c Upload-Warteschlange: ohne Verbindung (oder bei „Failed to fetch“) werden die Tageswerte in IndexedDB vorgemerkt (je Tag, Tool, Modell gewinnt der größere Zähler, `mergeQueue`), beim `online`-Ereignis und beim Start gesendet. Hinweis „X Tageswerte warten auf eine Verbindung“
- [x] 6d Lokaler Modus ohne Konto: auf der Startseite unter dem Kopf („Erst ausprobieren, ohne Konto“): Ordner wählen, Übersicht der letzten 30 Tage, Flamme, Aufschlüsselung und Coach nur in diesem Tab, nichts gespeichert, kein Upload (`web/src/components/LocalView.tsx`). Rangliste bleibt aus
- [x] 6e Entschieden: Die Rangliste wird **nicht** gespeichert. Ohne Verbindung steht ein ruhiger Hinweis statt eines Netzwerkfehlers (Zahlen anderer können jederzeit auf privat gestellt werden)

Risiken: Veraltete Zahlen müssen klar als „Stand“ erkennbar sein. Mehrere Tabs, mehrere Geräte: immer neu laden, wenn online. Speicher auf einem gemeinsam genutzten Gerät: Abmelden leert alles.

---

## 11. P7: Playbook, Berater, Router-Anleitung

Die Inhalte und Entscheidungen stehen in [`spar-konzept.md`](spar-konzept.md) (Bausteine C und D, Abschnitt 11 „Reihenfolge und Aufwand“). Hier nur die Codeteile, grob nach der dortigen Reihenfolge. Abhängig von P2.

- [x] Entscheidung: Playbook als eigener Ordner/Repo (`lott-playbook`, MIT) oder im selben Repo (offene Entscheidung 3 im Spar-Konzept) → für Version 1 in diesem Repo (`web/src/playbook.ts`), Auslagerung später jederzeit möglich
- [x] `playbook.json` / `web/src/playbook.ts` mit Quelle und Prüfdatum je Eintrag, 12 Einträge für Version 1
- [x] Wizard im Browser (5 Fragen) und Kopiervorlage, ohne dass ein Prompt den Server erreicht (Tab „Berater“ im Coach)
- [x] Konfigurationsvorlagen (R0/R1) und Abo-Wert („Lohnt sich mein Abo?“, schon als Coach-Regel in P0 angelegt)
- [ ] Skill `lott-coach` (lokal)
- [x] Anleitung für LiteLLM/OpenRouter (R3), **kein eigener Proxy** (R4 ausdrücklich nicht)

---

## 12. Aufteilung mit Oleh (Vorschlag)

| Wer | Was | Dateien |
|---|---|---|
| Andras | P1, P2, P4 (CLI-Teil), P5 | `cli/src/daily.js`, `coach.*`, `plugin/` |
| Oleh | P3 (Tools), P6 (Offline) | `parseLogs.ts`, `parse.js`, `os.ts`, `sw.js`, neue Offline-Dateien |
| Gemeinsam | Migrationen und Nummern, `i18n.ts` (große Datei, kleine Commits, früh pushen) | `supabase/migrations/` |

Nur ein Vorschlag, die Aufteilung entscheiden die beiden. Wichtig laut `AGENTS.md`: nicht gleichzeitig dieselbe Datei bearbeiten, `i18n.ts` ist die häufigste Konfliktstelle.

---

## 13. Offene Fragen

1. **Namen im Screenshot:** stimmen die Zuordnungen (Droid, Amp, Kilo, Qwen, Kimi)? Gibt es Beispiel-Logs?
2. **SQLite:** Tools mit Datenbank zuerst nur im CLI?
3. **Kosten im CLI:** Version 1 ohne Kosten, oder gleich die Preistabelle mitbauen?
4. **Benachrichtigungen:** reicht „lokal auf dem Rechner“ (empfohlen), oder sollen sie aufs Handy?
5. **Migrationsnummer `0021`:** Badge-Plan oder Tools zuerst?
6. **Windows:** Soll das Hintergrundprogramm und die Benachrichtigung dort mit?

---

## 14. Später

Stand 2026-12-10 aus der alten `KONZEPT.md` übernommen, in dieser Reihenfolge gedacht. Schon gebaut und deshalb gestrichen: Jahres-Kalender (Übersicht, „Gesamt“) und „Meine Daten herunterladen“ (Konto-Einstellungen).

- [ ] **Profil-Badge fürs GitHub-README** (Plan unten).
- [ ] **Gruppen:** private Ranglisten für einen Freundeskreis, mit Einladungslink und eigenem Titel. In der ersten Fassung des Konzepts vorgesehen, nie gebaut; die Sichtbarkeit „Nur Kontakte“ deckt einen Teil ab.
- [ ] **Sparsamkeits-Rangliste:** Wertung nach Ausgabe pro Eingabe oder nach Wert pro Tag, damit nicht nur Menge zählt (passt zur Cache-Frage). Zur Einordnung siehe [`spar-konzept.md`](spar-konzept.md), 4.5: besser als Gewohnheits-Punktzahl, zuerst nur privat.
- [ ] **Erfolge:** Serien von 7, 30 und 100 Tagen, „Nachteule“ aus den Stundenzählern (nur für den Besitzer sichtbar), „1-Mrd.-Club“.
- [ ] **Jahresrückblick** im Stil von Spotify, als teilbares Bild.
- [ ] **Budget-Linie:** monatliches Limit in Dollar mit Warnung im Dashboard, nur im Browser gespeichert.
- [ ] **Mehr Tools:** Parser für Cursor, Copilot, Gemini CLI. Jedes Tool ist die bekannte Änderung an vier Stellen (siehe Abschnitt 2). Copilot CLI und Gemini CLI stehen schon in P3.
- [ ] **Hintergrundprogramm** für echten Auto-Sync auf allen Systemen (Installer für drei Systeme, deshalb groß). Gehört zu P4 (Benachrichtigungen) und zur Windows-Frage.
- [ ] **Plausibilitätsgrenzen für Mengen** (pro Tag und Stunde), siehe [`marketing-konzept.md`](marketing-konzept.md), 7 Teil A, Punkt 5. Bisher begrenzt `0011` nur Tools, Daten und Modellnamen **[geprüft]**.
- [ ] **Technik für den Start** (Domain-Wechsel mit Anpassung von `canonical`, `og:url`, `manifest.webmanifest`, `sw.js`, `cli/src`, Supabase-Redirect-URLs; `PRODUCT.md` korrigieren; Datenschutzseite gegen den Ist-Stand lesen): Einzelschritte in [`marketing-konzept.md`](marketing-konzept.md), Abschnitt 7.2 und Teil A.

### Plan: Profil-Badge

Ein Bild wie „Lord der Woche · 12 Tage in Folge“, das man ins eigene README setzt: `![](…/badge?u=<GitHub-ID>)`. Damit GitHub es Fremden zeigen kann, muss es ohne Anmeldung abrufbar sein. Das ist neu: bisher sieht jeden Zahlenwert nur, wer angemeldet ist.

- [ ] **1. Entscheiden:** Das Badge ist ein Opt-in, standardmäßig aus. Es zeigt nur Titel und Serie, keine Token-Zahlen. Wir zeichnen das SVG selbst (kein shields.io, kein Dritter).
- [ ] **2. Datenbank (Migration 0021, Nummer vorher klären):** `profiles.badge_public boolean not null default false`, Spaltenrecht wie bei `visibility`. Eine Funktion `get_badge(p_github_id)`, die an `anon` ausführbar sein darf (gewollt, die Sicherheitswarnung ist dann erwartet), liefert eine Zeile nur bei `badge_public` und Sichtbarkeit `public`. Für „unbekannt“ und „nicht freigegeben“ kommt dieselbe Antwort, damit niemand Namen abtasten kann. Test mit Rollback.
- [ ] **3. Edge Function `badge`** (Deno, ohne Pflicht-Login, Deploy über den Supabase-Connector): liest `?u=`, ruft `get_badge` mit dem öffentlichen Schlüssel (nie mit der Service-Rolle), baut das SVG und sendet `image/svg+xml`, `Cache-Control: public, max-age=600` und eine strenge CSP. Die GitHub-ID steht in der URL, weil sie sich nicht ändert, wenn jemand seinen Namen wechselt.
- [ ] **4. Oberfläche:** Schalter in den Konto-Einstellungen, dazu der fertige Markdown-Schnipsel zum Kopieren und eine Vorschau, DE und EN. Die Datenschutzseite nennt die neue öffentliche Ausgabe (Supabase bleibt der Auftragsverarbeiter).
- [ ] **5. Prüfen:** nicht freigegebene Profile liefern nichts; Aufruf ohne Anmeldung; GitHub lädt Bilder über einen Proxy, das Badge ist also nicht sofort, sondern nach einigen Minuten aktuell.
- [ ] **6. Grenzen beachten:** Der Gratis-Tarif hat 500.000 Funktionsaufrufe im Monat (der Cache hilft). Aufwand grob ein halber bis ein ganzer Tag.

---

## 15. Quellen

- Claude Code Status-Zeile (`rate_limits`): <https://code.claude.com/docs/en/statusline>, Fehlerbericht: <https://github.com/anthropics/claude-code/issues/45133>
- Codex Sitzungsdateien, `rate_limits` (inoffiziell, Formate prüfen): <https://lin-guanguo.github.io/llm-memory-research/agent-cli/codex-session-file-schema/>, <https://codex.danielvaughan.com/2026/03/30/codex-cli-session-analytics-jsonl-rollout>
- Projekt: `AGENTS.md`, `PRODUCT.md`, `cli/src/index.js`, `cli/src/report.js`, `web/src/coach.ts`, `supabase/migrations/`
