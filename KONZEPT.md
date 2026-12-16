# Lord of the Tokens: Konzept und Landkarte

Stand 2026-12-16. Dies ist der Einstieg. Die Details stehen in den Teil-Dokumenten unter „Verzweigungen“. Die verbindlichen Arbeitsregeln für beide Entwickler und ihre Agenten stehen in [`AGENTS.md`](AGENTS.md).

## Vision

Dashboard und Rangliste für KI-Token-Nutzung. Man sieht die eigene Nutzung (Tokens pro Tag, Tool und Modell), vergleicht sich mit Freunden und kann Titel gewinnen („Lord des Tages, der Woche, des Monats, of the Tokens“). Die Logs werden auf dem eigenen Rechner gelesen, gespeichert werden nur Zähler. Dazu kommt, was sich aus den Zählern ehrlich ableiten lässt: der Wert zu API-Preisen, grobe Strom-, Wasser- und CO₂-Schätzungen und Sparhinweise.

Zielgruppe: Freunde, Teams und Hackathon-Gruppen auf GitHub, die KI-Coding-Werkzeuge nutzen (siehe [`PRODUCT.md`](PRODUCT.md)).

## Aktuelle Entscheidungen

| Thema | Entscheidung |
|---|---|
| Name | **Lord of the Tokens**, CLI-Befehl `lott`. Zur Namensfrage (Anspielung auf Tolkien, bisher nicht rechtlich geprüft) siehe [`docs/marketing-konzept.md`](docs/marketing-konzept.md), Abschnitt 7. |
| Login | GitHub OAuth über Supabase Auth (kein Google) |
| Backend | Supabase (Postgres + RLS), Region EU (Irland, `eu-west-1`), kein eigener Server. Oberfläche, README und `PRODUCT.md` nennen einheitlich Irland. |
| Frontend | Vite + React, statisch, GitHub Pages (Hash-Routing wegen SPA), installierbar als App (PWA) |
| Datenquelle | Logs werden lokal gelesen und zu Zählern verdichtet: im Browser per Ordnerauswahl (Standardweg, ohne Installation) oder per kleinem Node-Skript (`setup.js`, optional) |
| Auto-Sync (optional) | Hooks für Claude Code (`Stop`, `SessionEnd`) und unter Linux/macOS ein Timer im Minutentakt. Unter Windows nur der Hook. |
| Datenschutz | DSGVO (EU) und DSG/nDSG (CH), Datenschutzseite im Footer. Entwurf, keine Rechtsberatung, vor dem öffentlichen Start prüfen. |
| Lizenz | MIT, Urheber „Lord of the Tokens contributors“ |

## Datenschutz-Grundsätze

Das ist der Teil des Konzepts, der sich nicht ändern soll. Er hat kein eigenes Teil-Dokument, die Regeln stehen hier und in `AGENTS.md` (Abschnitte „Projektregeln“ und „Datenbank“).

- **Nur Zähler.** Gespeichert werden Tokens pro Tag, Tool und Modell (Eingabe, Ausgabe, Cache) und pro volle Stunde (Zürcher Zeit) ein Zähler mit Eingabe + Ausgabe. Keine genauen Zeitstempel. Nie Prompts, Antworten, Projektnamen, Dateipfade oder E-Mail-Adressen.
- **Stundenzähler nur für den Besitzer.** Sie sind durch RLS auf den eigenen Nutzer beschränkt und erscheinen nie in der Rangliste.
- **Sichtbarkeit in drei Stufen:** `public` (alle Angemeldeten), `connections` (nur GitHub-Kontakte, die der Besitzer freigibt), `private`. Durchgesetzt in der Datenbank über `_can_view_profile`, nicht nur in der Oberfläche. Jede neue Funktion, die Zahlen anderer Nutzer ausgibt, muss sie verwenden.
- **Lokal zuerst.** Das Lesen und Verdichten der Logs passiert auf dem Rechner. `sync --dry-run` zeigt vorher, was gesendet würde.
- **Kontrolle beim Nutzer.** Konto und alle Daten mit einem Klick löschen, alle eigenen Daten als JSON oder CSV herunterladen (Konto-Einstellungen).
- **Nichts Neues speichern, wenn es lokal geht.** Neuer lokaler Browser-Speicher braucht eine Zeile in der Datenschutzseite („Browser-Speicher“). Der Service Worker fasst nie fremde Origins und keine Zahlen an.
- **Bekannte Schwäche:** Zahlen kommen vom Client und sind fälschbar. Die Datenbank lehnt nur unbekannte Tools, unplausible Daten und überlange Modellnamen ab (`0011`), Mengen begrenzt sie nicht. Für Freunde okay, vor einem öffentlichen Start zu prüfen (siehe Marketing-Konzept, Abschnitt 7).

## Wertung

Überall (Dashboard, Rangliste, `lott report`) zählt **Eingabe + Ausgabe, ohne Cache**. Cache wird angezeigt, zählt aber nicht, weil er bis zu etwa 90 % der Rohsumme ausmacht und je Tool anders gezählt wird. Einzige Ausnahme ist der Schalter „Inkl. Cache“ in der Rangliste: standardmäßig aus, ändert nur die Ansicht und nie die Titel. Die Kosten-Schätzung zählt Cache mit, hat aber mit der Wertung nichts zu tun.

## Stand heute

Die ursprünglichen Phasen 0 bis 4 sind erledigt, bis auf zwei Punkte (Impressum füllen, Auftragsverarbeitungsvertrag). Die Liste dazu und alles Weitere steht in [`docs/code-roadmap.md`](docs/code-roadmap.md), Abschnitt 1.

Stand der Hauptzweige, geprüft an Git-Historie und Migrationen (`0001` bis `0020`):

- **Releases:** `v1.0.0` (Lord-Titel, „Inkl. Cache“-Schalter, Stundenzähler, Sichtbarkeit „Nur Kontakte“, Startseite), `v1.1.0` (Grok Build, Perplexity per CSV, Eco-Anzeige, Tour, README, MIT), `v1.2.0` (Wert zu API-Listenpreisen). Alle drei vom 2026-12-10.
- **Danach** (`P0`–`P2`, `P4`–`P7`): Tages-Detail mit Stunden, Titel-Embleme, tägliche Flamme, Zeitraum-Schalter, „Meistgenutzt“, Rangliste als eigene Seite, Impressum-Seite (Angaben noch leer), Jahres-Kalender, Datenexport, installierbare App (PWA) mit Offline-Cache für eigene Daten, Upload-Warteschlange und konto-freiem Lokal-Modus (`P6`), lokale 5h/Wochen-Limits für Claude Code und Codex (`P4`), `lott daily` und `lott brief` mit geteilter Preistabelle (`P1`), Claude-Code-Plugin `plugin/lott` (typgeprüft, `P5`), Coach v1 (`P0`–`P2`) und Playbook v1 mit Berater-Wizard, R0/R1-Vorlagen und R3-Router-Anleitung (`P7`).
- **Tools:** Claude Code, Codex, Antigravity, Grok Build; Perplexity über CSV-Import.
- **Offen:** Impressum (`web/src/imprint.ts`) und eigene Domain, Supabase-Auftragsverarbeitungsvertrag, Fälschungsschutz (Mengengrenzen), weitere Tools (`P3`), lokaler Skill `lott-coach` (`P7`), Live-Test des Claude-Code-Plugins (`P5`), Marketing und rechtliche Prüfung. Jeweils im passenden Teil-Dokument.

## Verzweigungen

| Teil | Dokument | Worum es geht |
|---|---|---|
| Code | [`docs/code-roadmap.md`](docs/code-roadmap.md) | Erledigtes, offene Bau-Phasen P0 bis P7 als Checkliste und „Später“ (Badge-Plan, weitere Ideen). Nur Programmierung. |
| Marketing | [`docs/marketing-konzept.md`](docs/marketing-konzept.md) | LinkedIn-Serie und Launch-Plan, Vertrauens-Basics vor dem Start (Impressum, Domain, Fälschungsschutz), Hosting und Kosten, Geld verdienen. |
| Sparen / Coach | [`docs/spar-konzept.md`](docs/spar-konzept.md) | Sparhinweise, Coach im Dashboard, Aufgaben-Berater, Router-Einordnung, Lernpfad „vom Chat zum Werkzeugkasten“. |
| Datenschutz | dieses Dokument, Abschnitt „Datenschutz-Grundsätze“ | Grundsätze und Sichtbarkeit; Umsetzung in `supabase/` und in `AGENTS.md`. Kein eigenes Dokument. |

Weitere Dokumente: [`docs/improvement-ideas.md`](docs/improvement-ideas.md) (gesammelte Verbesserungsideen und Refactorings), [`docs/antigravity-logs.md`](docs/antigravity-logs.md) (Log-Format von Antigravity), [`docs/branding/github-oauth-app.md`](docs/branding/github-oauth-app.md) (Angaben für die GitHub-OAuth-App), [`docs/superpowers/plans/`](docs/superpowers/plans/) (alter Bauplan für Phase 0 und 1).

## Zusammenarbeit zu zweit

Andras und Oleh arbeiten parallel, jeweils mit einem Agenten, und pushen beide auf `main`. Vor Arbeitsbeginn und vor jedem Commit gilt: `git fetch`, neue Commits lesen, `git pull --rebase`. Alle Regeln (generierte Dateien, Migrationen, Parser, Tests vor dem Push) stehen in [`AGENTS.md`](AGENTS.md) und werden hier nicht wiederholt. Ein Vorschlag zur Aufteilung der offenen Phasen steht in der Roadmap, Abschnitt 12.
