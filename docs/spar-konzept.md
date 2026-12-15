# Lord of the Tokens – Spar-Konzept: Coach, Berater, Router, Lernpfad

Stand 2026-12-13. Ergänzung zu `docs/marketing-konzept.md`. Entwurf für Andras und Oleh, keine Rechtsberatung.

Kennzeichnung wie im ersten Konzept: **[geprüft]** = in dieser Sitzung an einer Quelle oder im Code nachgesehen. **[Annahme]** = meine Einschätzung, vor dem Handeln prüfen.

---

## 1. Kurzantwort

**Ist es eine gute Idee?** Ja, und sie löst ein Problem, das ich im ersten Konzept als Risiko genannt habe: den Vorwurf „Tokens verbrennen als Wettbewerb ist Verschwendung“. Mit einem Spar-Teil wird aus dem Spiel ein Werkzeug: **Messen (Lord of the Tokens) → Verstehen (Coach) → Besser machen (Berater, Lernpfad).**

**Ein eigenes Projekt?** Noch nicht. Du hast recht, es würde jetzt ablenken: Lord of the Tokens ist noch nicht gestartet (Impressum leer, keine eigene Domain, Fälschungsschutz ungeprüft). Meine Empfehlung:

| Ebene | Wo | Wann |
|---|---|---|
| **Inhalt** (Tipps, Lernpfad) | LinkedIn-Serie und eine Textseite, kein Code | **jetzt**, parallel zum Launch |
| **Coach** (Regeln auf deinen eigenen Zählern) | als Tab in Lord of the Tokens | nach dem Launch, klein anfangen |
| **Playbook + Berater** (Aufgabe → bester und günstigster Weg) | Daten und Skill in einem **eigenen kleinen Ordner/Repo**, in der App nur angezeigt | danach |
| **Router** | **keinen Proxy bauen.** Nur Routing-Tabelle und Konfigurationsvorlagen | spät, optional |
| **Eigene Marke/Projekt** | erst entscheiden, wenn der Coach mehr Besucher bringt als die Rangliste | später |

Warum diese Reihenfolge: Der Inhalt kostet nichts, bringt Reichweite und zeigt, ob das Thema zieht. Der Coach nutzt Daten, die ihr schon habt, und passt zum Namen. Alles, was Prompts liest oder Anfragen weiterleitet, widerspricht eurem wichtigsten Versprechen („nie Prompts“) und kommt deshalb nur lokal oder gar nicht.

---

## 2. Warum das gut passt

1. **Messen ohne Folgen ist ein Spielzeug.** Wer sieht, dass 80 % seiner Kosten vom teuersten Modell kommen, will wissen, was er tun kann. Der Coach beantwortet das mit den Zahlen, die ihr schon habt.
2. **Neue Zielgruppe für LinkedIn.** Die Rangliste spricht Entwickler an. Spar-Tipps und der Weg vom Chat zum Werkzeugkasten sprechen auch Leute an, die KI nur im Chatfenster kennen. Das ist die größere Gruppe auf LinkedIn und die, die du erreichen willst. Lord of the Tokens ist dann der Beweis, dass du es kannst, der Lernpfad ist der Reichweitenmotor.
3. **Sparsamkeit ist ein eigener Gewinn:** weniger Kosten, weniger Strom (der Eco-Screen zeigt das schon), weniger Wartezeit. Das ist ein ehrliches, messbares Argument, kein Hype.
4. **Ihr habt die Bausteine:** `cost.ts` (Listenpreise mit Quelle und Datum), `eco.ts` (Strom, Wasser, CO₂), Stundenzähler, Jahreskalender, Datenexport, Marken-Zuordnung von Tools und Modellen.

---

## 3. Baustein A – Spar-Tipps (Inhalt, sofort machbar)

Die Wirkung steht je Tipp. Quellen: Die offizielle Seite „Manage costs effectively“ von Claude Code nennt als Hebel Kontextverwaltung, Modellwahl, Einstellungen für erweitertes Denken und Vorverarbeitung per Hooks, außerdem `/usage` zum Nachsehen **[geprüft]**. Vieles darunter stammt aus Blogs, die nicht offiziell sind **[geprüft]**. Alle Tipps mit Stand und Link versehen, bevor sie veröffentlicht werden.

### 3.1 Der richtige Motor für die Aufgabe

| Tipp | Warum es spart | Beleg |
|---|---|---|
| **Das kleinste Modell, das die Aufgabe schafft.** Planen und schwere Fehler mit dem großen Modell, Alltag mit dem mittleren, Suchen und Zusammenfassen mit dem kleinsten. | Preis pro Million Ausgabe-Tokens: Fable 5.2 40 $, Opus 5.5 20 $, Sonnet 5.5 10 $. 10 Mio. Ausgabe-Tokens kosten damit 400 $, 200 $ oder 100 $. | `cost.ts`, Listenpreise, Stand 2026-12-10 **[geprüft]** |
| **Denkaufwand an die Aufgabe anpassen.** Einfache Änderungen ohne langes Nachdenken. | Denk-Tokens zählen als Ausgabe und sind die teure Sorte. | Offizielle Seite nennt die Einstellung, Details Blogs **[teils geprüft]** |
| **Nicht eilige Massenarbeit über die Batch-Schnittstelle.** | 50 % Rabatt auf Eingabe und Ausgabe, läuft asynchron. | Anthropic-Preisseite **[geprüft]** |
| **Lokale Modelle für Massenarbeit.** Hunderte kleine Bilder beschreiben, Texte sortieren, Logs zusammenfassen, Texte in Vektoren verwandeln. | Kostet Strom statt Tokens, die Daten bleiben auf dem Rechner. Das passt auch zu eurem Datenschutz-Auftritt. | Prinzip, Qualität je Aufgabe testen **[Annahme]** |

### 3.2 Kontext sauber halten (das größte Sparpotenzial in langen Sitzungen)

| Tipp | Warum es spart |
|---|---|
| **`/clear` zwischen unabhängigen Aufgaben**, `/compact` mit klarer Anweisung, was bleiben soll. | Jeder Zug schickt den ganzen bisherigen Verlauf erneut mit. Alter, unnötiger Kontext kostet jedes Mal. |
| **Kurze `CLAUDE.md`/`AGENTS.md`.** Wissen, das nur manchmal gebraucht wird, in Skills oder getrennte Dateien. | Die Datei wird jede Sitzung geladen. Eine Quelle nennt 200 Zeilen als Richtwert, offiziell bestätigt habe ich das nicht **[offen]**. |
| **Nur die MCP-Server und Skills aktiv lassen, die du wirklich brauchst.** | Beschreibungen und Werkzeugdefinitionen landen im Startkontext **[Annahme, in den Claude-Code-Docs prüfen]**. Auch hilfreiche Skills sind nicht gratis. |
| **Dateien gezielt nennen** (`@datei`, Zeilenbereich) statt den Agenten suchen lassen. | Weniger Suchschritte, weniger gelesener Müll. |
| **Große Dateien erst als Gliederung lesen** (z. B. Skill `headroom:peek`). | Nur die nötigen Teile werden geladen. |
| **Laute Erkundung in Unteragenten mit kleinem Modell.** | Ihre Ausgaben landen nicht im Hauptverlauf. Aber: Agenten-Teams vervielfachen den Verbrauch, weil jedes Mitglied ein eigenes Kontextfenster hat, und sind standardmäßig aus **[geprüft, Costs-Seite]**. |
| **Pausen kennen:** Der Zwischenspeicher gilt 5 Minuten (Schreiben 1,25-fach, Lesen 0,1-fach des Eingabepreises, bei neueren Modellen 0,05-fach). Wer nach 10 Minuten Kaffee weitermacht, zahlt den Verlauf neu. | Anthropic-Preis- und Caching-Seite **[geprüft]**. Die 1-Stunden-Variante kostet mehr beim Schreiben und lohnt erst bei zwei Treffern **[geprüft]**. |

### 3.3 Weniger Ausgabe und weniger Schleifen

| Tipp | Warum es spart |
|---|---|
| **Erst planen lassen, dann bauen** (Skills `superpowers:brainstorming`, `writing-plans`). | Einen Plan zu korrigieren ist billiger als fertigen Code zu verwerfen. |
| **Kurzer Code, kurze Antworten** (Skill `ponytail`, kurze Ausgabestile). | Ausgabe-Tokens sind die teurere Sorte, und kürzerer Code ist schneller zu prüfen. Die gemessene Wirkung des Skills nicht behaupten, bevor sie jemand nachmisst. |
| **Fehler systematisch suchen** (Skill `superpowers:systematic-debugging`, `mattpocock-skills:diagnosing-bugs`) statt wiederholt „probier mal“. | Raten erzeugt Schleifen. |
| **Gutes Design gleich beim ersten Mal** (Skill `impeccable`, `vectorlab-ux-skills`) statt zehn Anpassungsrunden. | Wirkung hängt von der Aufgabe ab, nicht messen, nicht versprechen. |
| **Deterministisches nicht von der KI machen lassen:** Umbenennen in 200 Dateien, Format prüfen, Tests laufen lassen → Skript, Suchen-und-Ersetzen, Linter. | Ein Skript kostet einmal Tokens, nicht bei jedem Aufruf. Preprocessing-Hooks sind dafür offiziell vorgesehen **[geprüft]**. |
| **Kleine Änderungen als Diff statt ganze Dateien neu schreiben.** | Weniger Ausgabe. |

### 3.4 Das richtige Werkzeug außerhalb des Sprachmodells (der „Gratis-Upgrade“-Gedanke)

Das Sprachmodell soll **planen und steuern**, nicht alles selbst erzeugen:

- **Video:** Higgsfield über MCP erzeugen lassen. Das Modell schreibt Drehbuch und Prompts.
- **3D:** Blender über MCP steuern, statt Geometrie als Text zu beschreiben.
- **UI:** Figma-MCP für Design-Kontext, `impeccable` für die Umsetzung.
- **Datenbank:** Supabase-MCP für Migrationen, Tests mit Rollback statt Rätselraten.
- **Dokumente und Tabellen:** Skills für `docx`/`xlsx`/`pdf`, die fertige Dateien schreiben.
- **Viele kleine Bilder:** lokales Vision-Modell (z. B. über Ollama oder LM Studio) und nur Auffälliges an ein großes Modell.

Das ist der Kern des Beraters (Baustein C).

### 3.5 Abo oder API?

Wer ein Pauschal-Abo hat, sieht den Wert seiner Nutzung am Listenpreis. Das zeigt `cost.ts` schon („Wert zu API-Preisen“). Ein Feld „Mein Abo kostet X pro Monat“ (lokal gespeichert) macht daraus **„Lohnt sich mein Abo?“**. Das ist ein guter LinkedIn-Haken und hilft bei der Entscheidung zwischen Abo und API.

---

## 4. Baustein B – Coach im Dashboard (regelbasiert, aus euren Zählern)

### 4.1 Idee

Ein Tab „Coach“ im Dashboard (neben dem Wert zu API-Preisen und dem Eco-Screen) zeigt **3 bis 5 Beobachtungen zu deiner eigenen Nutzung**, jeweils mit „Was bedeutet das?“ und einem Tipp aus Baustein A. Alles im Browser, aus den Zählern, die sowieso da sind. **Nichts Neues wird gespeichert.**

### 4.2 Was die Zähler hergeben (und was nicht)

Vorhanden **[geprüft]**: pro Tag, Tool und Modell Eingabe, Ausgabe, Cache; pro volle Stunde Eingabe + Ausgabe (nur Besitzer). Preise und Eco-Faktoren je Modell.

**Grenzen, die ich im Code gefunden habe:**

- Cache-Lesen und Cache-Schreiben sind in einem Zähler verbunden (`CACHE_WRITE_SHARE = 0.03` in `cost.ts` ist eine Schätzung). Die Regel „du schreibst zu oft neu in den Cache“ lässt sich also **nicht** zuverlässig erkennen. Nicht vortäuschen.
- Es gibt **keine Sitzungslängen** und keine Prompts. „Deine Sitzungen sind zu lang“ lässt sich nicht aus den Zählern lesen. Dazu gibt es nur den allgemeinen Tipp.

### 4.3 Regeln für Version 1 (jede mit Quelle, Datum und Schwelle im Code, wie bei `cost.ts`)

| Regel | Berechnung | Ausgabe |
|---|---|---|
| **Modell-Mix** | Anteil des Werts (Listenpreis) je Modell | „78 % deines Wertes kommen von einem Modell der obersten Preisklasse.“ + Tipp „Modellwahl“ |
| **Was-wäre-wenn** | Anteil X der Ausgabe-Tokens zum Preis des mittleren Modells statt des teuren | „Wenn ein Drittel davon mit dem mittleren Modell gelaufen wäre: etwa N $ weniger zu Listenpreisen.“ Ausdrücklich als **Rechenbeispiel**, nicht als Versprechen, weil die Qualität sich ändern kann. |
| **Ausgabe pro Eingabe** | Ausgabe / (Eingabe + Ausgabe) | Hinweis, wenn sehr wenig Ausgabe für sehr viel Eingabe gebraucht wird (Kontext wird häufig neu gesendet) |
| **Cache-Anteil** | Cache / Gesamt | Nur als Information, kein Urteil (siehe 4.2) |
| **Abo-Wert** | Wert zu Listenpreis / Abo-Preis | „Lohnt sich mein Abo?“, nur wenn du den Preis eingibst |
| **Eco-Sicht** | `eco.ts` auf die Was-wäre-wenn-Rechnung | „Das wären X Wh und Y g CO₂ weniger.“ Mit den bestehenden Quellen und Warnhinweisen |

Regeln, die zur Marke passen: **keine erfundenen Prozente**, **keine Wertung der Person** („du verschwendest“), Tonalität „hier ist ein Hebel“. Kein Tipp, wenn die Datenlage dünn ist (weniger als 7 Tage Nutzung).

### 4.4 Erfolgskontrolle ohne neue Datenbank

Ein Knopf „Tipp ausprobiert“ setzt im Browser (`localStorage`) ein Datum. Das Dashboard zeigt dann Vorher/Nachher für die betroffene Kennzahl (z. B. Anteil des teuersten Modells). Hinweis: **Korrelation, kein Beweis** (andere Aufgaben, andere Woche). Das gibt euch ehrliche Belege, die ihr auf LinkedIn zeigen könnt, ohne Zahlen zu erfinden.

### 4.5 Die Effizienz-Wertung (Idee „Sparsamkeits-Rangliste“, siehe [`code-roadmap.md`](code-roadmap.md), „Später“) neu gedacht

Eine Rangliste für „am wenigsten verbraucht“ belohnt Nichtstun und widerspricht der Hauptrangliste. Besser:

- **Nicht** nach Menge, sondern nach einer **Gewohnheits-Punktzahl** (0 bis 100) aus offenen Regeln, z. B. Modell-Mix und Ausgabe pro Eingabe. Die Formel steht in der Oberfläche.
- Zuerst **nur privat** (Coach), später optional als eigene, freiwillige Rangliste mit eigenem Titel, nie in die Lord-Titel mischen (die Regel „Wertung = Eingabe + Ausgabe“ in `AGENTS.md` bleibt unberührt).
- Offene Frage, die Andras und Oleh entscheiden: überhaupt eine öffentliche Effizienz-Wertung? Ich würde sie erst nach dem Coach entscheiden.

### 4.6 Umsetzung nach den Projektregeln

Neue Datei `web/src/coach.ts` mit reinen Funktionen (Eingabe: die geladenen Zeilen, Ausgabe: Liste von Hinweisen) plus `coach.test.ts`; Texte DE und EN in `i18n.ts`; Styles in `layout.css`; ein `data-tour`-Ziel und ein Tour-Schritt, falls der Tab in die Tour soll; Datenschutzseite braucht nur dann eine Zeile, wenn etwas lokal gespeichert wird (`localStorage` für „Tipp ausprobiert“ und Abo-Preis, bei „Browser-Speicher“ ergänzen). Geschätzter Aufwand für Version 1: ein bis zwei Tage.

---

## 5. Baustein C – Aufgaben-Berater (der „Prompt/Projekt-Analyser“)

### 5.1 Was er leistet

Eingabe: **was willst du erreichen** und **welche Randbedingungen** (Budget, Datenschutz, Hardware, Zeit, Qualitätsanspruch). Ausgabe: **der beste und günstigste Weg**: Modellklasse, Werkzeuge (MCP, Skills, lokales Modell, Batch), ein grober Kostenrahmen (aus `cost.ts`) und die Strom-Sicht (`eco.ts`), dazu **warum** und **wo die Grenzen sind**.

### 5.2 Wichtigste Entscheidung: Prompts nie an euch

Ein Berater, der eure Server auf Prompts schickt, bricht „nie Prompts, Antworten, Pfade“. Deshalb drei Wege, **alle ohne dass ein Prompt euch erreicht**:

| Weg | Wie | Aufwand | Qualität |
|---|---|---|---|
| **1. Fragebogen (Wizard) im Browser** | 5 bis 7 Fragen (Aufgabentyp, Menge, Qualität, Datenschutz, Hardware, Budget) gegen das Playbook (5.3). Läuft ohne Server. | klein | gut für Standardfälle |
| **2. Kopiervorlage** | Der Wizard erzeugt einen fertigen Text, den du in **deiner eigenen** KI einfügst („Analysiere mein Vorhaben nach diesem Schema, nenne Alternativen mit Kosten“). Die Analyse läuft in deinem Konto. | sehr klein | hängt von deiner KI ab |
| **3. Skill `lott-coach`** | Ein Skill für Claude Code, der lokal Projektordner und `CLAUDE.md` ansieht und vorschlägt: Datei kürzen, ungenutzte MCP-Server abschalten, Modell je Unteragent setzen, Skripte statt Prompts. Läuft komplett in der Sitzung des Nutzers. | mittel | gut für Projekte |

Wichtig und ehrlich zu sagen: **Der Berater selbst kostet Tokens.** Er soll kurz sein (Einmal-Analyse, kein Dauerbetrieb), und der Skill beschränkt sich auf wenige Dateien.

### 5.3 Das Playbook (Datenformat, die eigentliche Arbeit)

Eine Datei `playbook.json` (oder ein Ordner mit Markdown-Einträgen), versioniert und mit der gleichen Disziplin wie `cost.ts`: **jeder Eintrag hat Quelle und Prüfdatum, Modelle ohne Regel bleiben ohne Empfehlung.**

```json
{
  "id": "viele-kleine-bilder",
  "aufgabe": "Viele Bilder in niedriger Auflösung beschreiben oder sortieren",
  "signale": ["Anzahl > 200", "Auflösung niedrig", "Details nicht entscheidend"],
  "weg": ["Lokales Vision-Modell (Ollama / LM Studio) für den Massenlauf",
          "Nur unklare Fälle an ein großes Modell"],
  "werkzeuge": ["lokales Modell"],
  "kosten": "Strom statt Tokens; große Modelle nur für Ausnahmen",
  "grenzen": ["Braucht ausreichend GPU/RAM", "Qualität an 20 Beispielen vorher testen"],
  "quelle": "…",
  "geprueft": "2026-12-13"
}
```

Erste Einträge (Beispiele von dir und ergänzt):

| Aufgabe | Empfohlener Weg | Werkzeuge |
|---|---|---|
| Viele Bilder in niedriger Auflösung | Lokales Vision-Modell, Ausnahmen an großes Modell | Ollama/LM Studio |
| Längeres Video | Das Sprachmodell schreibt Drehbuch und Prompts, ein Video-Dienst erzeugt | Higgsfield per MCP |
| 3D-Modell | Blender steuern, nicht Geometrie als Text erzeugen | Blender MCP |
| Große Umbenennung/Umbau im Code | Skript oder Codemod, KI nur für Sonderfälle | Linter, Skripte, Unteragent mit kleinem Modell |
| Neue Funktion in bestehendem Projekt | Plan zuerst, mittleres Modell, Tests | `superpowers:writing-plans`, Sonnet-Klasse |
| Schwerer Fehler | Erst systematisch eingrenzen, dann das große Modell mit kleinem Kontext | `superpowers:systematic-debugging` |
| Recherche mit vielen Quellen | Mehrere Suchen parallel in Unteragenten mit kleinem Modell, Ergebnis vom mittleren zusammenfassen | Unteragenten, `deep-research` |
| Massenhafte Textklassifikation, nicht eilig | Batch-Schnittstelle (50 % Rabatt) oder lokales Modell | Batch API |
| UI-Entwurf | Design-Kontext aus Figma, Umsetzung mit Design-Skills | Figma MCP, `impeccable` |
| Datenbank-Änderung | Migration + Test mit Rollback, nicht „mal ausprobieren“ | Supabase MCP |
| Dokument, Tabelle, Folien | Fertige Dateien über Skills statt Text kopieren | `docx`, `xlsx`, `pptx`-Skills |
| Sensible Daten | Lokales Modell oder Modell mit Datenresidenz | lokal |

Pflege: Alles ändert sich monatlich (Modelle, Preise, Funktionen). Deshalb **zwei Schichten**:

- **Dauerhafte Grundsätze** (kleinstes ausreichendes Modell, Kontext sauber, Deterministisches in Skripte, Spezialwerkzeug statt Textumweg): ändern sich kaum.
- **Flüchtige Daten** (Preise, Modellnamen, Funktionen): mit Prüfdatum, und die Oberfläche zeigt „Älter als 90 Tage, bitte prüfen“.

Das Playbook als **eigenes Repo/Ordner unter MIT-Lizenz** macht es für Beiträge offen (Pull Requests für neue Einträge). Die Web-App liest es beim Build.

---

## 6. Baustein D – Router

Du schreibst richtig: schwieriger und nerviger. Stufen von einfach zu aufwendig:

| Stufe | Was | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| **R0** | **Routing-Tabelle** („Aufgabe → Modellklasse“) als Seite und als Block für `CLAUDE.md` | klein | keins | **Ja, mit dem Playbook** |
| **R1** | **Konfigurationsvorlage** (Modell je Unteragent, abgeschaltete MCP-Server, Denkaufwand), die man kopiert | klein | keins, wenn nichts mit Schlüsseln drin ist | **Ja** |
| **R2** | **Hinweis-Hook:** ein lokales Skript prüft Länge und Dateiart eines Auftrags und schlägt ein Modell vor, schaltet aber nichts um. Opt-in. | mittel | stört, wenn er falsch rät | Später, erst nach Nutzerfeedback |
| **R3** | **Fertigen Router einsetzen**, nicht bauen: LiteLLM (Open Source, selbst gehostet) hat einen Auto-Router; OpenRouter ist ein verwalteter Dienst mit etwa 5 bis 5,5 % Aufschlag **[geprüft]** | Anleitung schreiben | Fremder Dienst sieht Anfragen | Als **Anleitung** statt eigener Code |
| **R4** | **Eigener Router/Proxy** | hoch | **hoch** | **Nein** |

Warum R4 nicht: Ein Proxy muss API-Schlüssel und alle Anfragen sehen (widerspricht „nie Prompts“), Modelllisten und Preise ändern sich ständig, und die eigentliche Schwierigkeit ist die **Qualität der Entscheidung**, die man nur mit eigener Testreihe belegt. Die Einsparungen, die Anbieter nennen (z. B. 12.249 $ bei 270.000 Anfragen bei LiteLLM), sind Herstellerangaben und nicht unabhängig geprüft **[geprüft]**. Außerdem funktioniert ein Router nach meiner Kenntnis nur mit API-Schlüsseln, nicht mit Pauschal-Abos **[Annahme, vor Behauptung prüfen]**.

---

## 7. Baustein E – Lernpfad: vom Chat zum Werkzeugkasten

Das ist dein Punkt „viele sehen nur das Chatfenster“. Eine Stufenleiter, jeweils eine Seite mit **Nutzen, Einstieg in 10 Minuten, Beispiel, typischer Falle**:

| Stufe | Name | Kern |
|---|---|---|
| 0 | Chat | Fragen stellen. Grenze: kein Zugriff auf deine Dateien und Werkzeuge. |
| 1 | Gedächtnis und Projekte | Anweisungen, Projekte, gespeicherte Vorlieben. Weniger Wiederholung. |
| 2 | Dateien und Connectors | Mail, Kalender, Laufwerk, Datenbank anbinden. Die KI arbeitet mit deinen Daten. |
| 3 | Kommandozeile und Agenten | Die KI liest, ändert und testet selbst. Hier entstehen die Tokens, die ihr zählt. |
| 4 | Skills und MCP | Wiederverwendbares Wissen und Werkzeuge. „Gratis-Upgrade“: gleiches Modell, bessere Ergebnisse. |
| 5 | Unteragenten und Automatisierung | Aufgaben aufteilen, nachts laufen lassen. |
| 6 | Lokale Modelle, Router, eigene Abläufe | Für Masse, Datenschutz und Kostenkontrolle. |

Die Stufe lässt sich aus euren Zählern **grob ablesen** (nur claude.ai-Chat taucht nicht in den Logs auf, ein CLI-Tool schon, mehrere Tools sprechen für Fortgeschrittene). Möglich ist ein spielerisches „Deine nächste Stufe“ im Coach, ohne Wertung und ohne neue Daten.

Verwendung: LinkedIn-Serie (Abschnitt 9), eine statische Seite in der App (`#/learn`) und ein README-Abschnitt. Die Schwierigkeit: **konkrete Anleitungen veralten schnell**. Deshalb Grundsätze und Beispiele mit Datum, keine Menü-Anleitungen mit Klickpfaden.

---

## 8. Eigenes Projekt oder nicht

| Kriterium | In Lord of the Tokens | Eigenes Projekt |
|---|---|---|
| Ablenkung vor dem Launch | Hoch, wenn alles auf einmal | Niedriger, aber doppelte Pflege (Domain, Impressum, Datenschutz, Deploy) |
| Zielgruppe | Entwickler, die zählen und vergleichen | Breiter: alle, die KI nutzen |
| Marke | „Lord of the Tokens“ passt zu „zähle und gewinne“, weniger zu „spare“ | Eigener Name möglich |
| Technik | Coach braucht eure Zähler → gehört in die App | Playbook und Skill brauchen **keine** Datenbank → können eigenständig sein |
| Pflegeaufwand | Ein Deploy, ein Datenschutztext | Zwei |
| Zusammenarbeit mit Oleh | Mehr Dateien im selben Repo, Konfliktgefahr (`AGENTS.md`-Regeln beachten) | Sauber getrennte Zuständigkeit |

**Empfehlung:** Zerlegen, nicht verschieben.

1. **Coach** = Teil von Lord of the Tokens (braucht eure Zähler).
2. **Playbook + Skill + Lernpfad** = **eigener kleiner Ordner/Repo** (z. B. `lott-playbook`), MIT-lizenziert, ohne Server, ohne Nutzerdaten. Die App zeigt ihn an. So bleibt Lord of the Tokens schlank, und das Playbook darf wachsen, ohne dass jede Änderung einen App-Deploy braucht.
3. **Echte Trennung (eigene Marke, eigene Domain)** erst, wenn **zwei** Dinge zutreffen: mehr Besucher kommen wegen Playbook/Lernpfad als wegen der Rangliste, und ihr wollt etwas anbieten, das nichts mit Zählern zu tun hat (z. B. Beratung, Workshops).

Das ist auch eine geschäftliche Chance: **Workshops und Vorträge** („Vom Chat zum Werkzeugkasten“) sind realistischer als jede Software-Einnahme und verkaufen dich direkt (siehe Marketing-Konzept, 6.2).

---

## 9. LinkedIn: zweite Serie („Spar-Serie“)

Parallel zur Launch-Serie, mit dem größeren Publikum. Jeder Beitrag ein einzelner Tipp mit Zahl oder Beispiel, Dokument-Karussell oder kurzes Video:

| # | Thema | Haken |
|---|---|---|
| S1 | Modellwahl | „Dieselbe Aufgabe, drei Modelle: 400 $ gegen 100 $ für 10 Mio. Ausgabe-Tokens. Wann sich das große lohnt.“ (nur mit echten Beispielen, Preise mit Datum) |
| S2 | Kontext | „Warum dein Chat nach einer Stunde teurer wird, ohne dass du mehr fragst.“ (Verlauf wird jedes Mal mitgeschickt, Zwischenspeicher gilt 5 Minuten) |
| S3 | Werkzeug statt Text | „Mein KI-Agent hat nicht das Video gemacht. Er hat jemanden gebeten, der es besser kann.“ (Higgsfield/Blender per MCP) |
| S4 | Lernpfad | „Sieben Stufen von ‚ich nutze ChatGPT‘ bis ‚meine KI arbeitet, während ich schlafe‘. Auf welcher bist du?“ (gute Frage für Kommentare) |
| S5 | Abo oder API | „Lohnt sich mein Abo? Ich habe es nachgerechnet.“ (eigene Zahlen aus Lord of the Tokens) |
| S6 | Lokale Modelle | „300 Bilder beschrieben, 0 Tokens bezahlt.“ (nur, wenn du es getestet hast) |

Regel: **Nur veröffentlichen, was du selbst ausprobiert hast.** Das ist deine Glaubwürdigkeit.

---

## 10. Risiken und ehrliche Grenzen

1. **Veraltung.** Modelle, Preise, Funktionen ändern sich im Wochentakt. Ohne Prüfdatum und Pflege wird das Playbook schnell falsch. Ein Eintrag ohne Quelle gehört nicht hinein.
2. **Qualität vs. Preis.** Ein günstigeres Modell kann schlechtere Ergebnisse liefern. Der Berater muss **Qualität zuerst** sagen und Testen empfehlen, nicht „immer das billigste“.
3. **Versprochene Ersparnis.** Keine Prozentzahlen versprechen, die ihr nicht gemessen habt. Zeigt Rechenbeispiele und Vorher/Nachher aus echten Zählern.
4. **Der Berater verbraucht selbst Tokens.** Das offen sagen und klein halten.
5. **Ablenkung.** Der größte Fehler wäre, vor dem Launch drei Produkte gleichzeitig zu bauen. Nacheinander.
6. **Fehlentscheidungen durch Anreize.** Wer gegen Zähler optimiert, hört auf zu arbeiten. Deshalb Gewohnheits-Punktzahl statt „weniger ist besser“ (4.5).
7. **Überwachung am Arbeitsplatz.** Ein Coach für Teams, der einzelne Personen bewertet, wäre in der Schweiz heikel **[Annahme, prüfen]**. Nur freiwillig, nur persönlich oder als Team-Zusammenfassung.
8. **Name und Marke.** „Lord of the Tokens“ spielt auf „Lord of the Rings“ an, dessen Namen und Figuren geschützt sind **[Annahme, nicht geprüft]**. Ein kostenloses Open-Source-Projekt mit Wortspiel ist üblicherweise unproblematisch, bei Einnahmen oder Werbung steigt das Risiko. **Keine Tolkien-Figuren oder -Namen für den Berater verwenden** (z. B. „Gandalf“), kein Logo nahe an den Filmen, und den Namen vor kommerziellen Plänen rechtlich prüfen lassen. Ein neutraler Name für Coach und Playbook (z. B. „Lott Coach“) ist sicherer.
9. **Abhängigkeit von Quellen.** Offizielle Dokumente verschieben Seiten oder ändern Aussagen. Links mit Datum, bei Zahlen ein Screenshot oder Zitat im Playbook-Eintrag.

---

## 11. Reihenfolge und Aufwand

| Phase | Was | Aufwand | Abhängigkeit |
|---|---|---|---|
| **0** (jetzt, parallel zum Launch) | Spar-Serie S1 bis S3 als Text/Karussell, Lernpfad als Entwurf (eine Seite in `docs/`) | wenige Stunden je Beitrag | keine |
| **1** (nach dem Launch, 1 bis 2 Tage) | `coach.ts` mit 4 bis 5 Regeln, Tab, Tests, DE/EN, „Tipp ausprobiert“ | 1–2 Tage | Launch-Basics sind erledigt |
| **2** (2 bis 3 Tage) | Playbook v1 mit 12 bis 15 Einträgen, Wizard, Kopiervorlage | 2–3 Tage | Phase 0 zeigt, ob das Thema zieht |
| **3** (1 Tag) | Konfigurationsvorlagen (R1), Abo-Wert | 1 Tag | Phase 1 |
| **4** (2 bis 3 Tage) | Skill `lott-coach` (lokal) | 2–3 Tage | Phase 2 |
| **5** (nur bei Bedarf) | Hinweis-Hook (R2), Anleitung für LiteLLM/OpenRouter (R3) | 1–2 Tage | Nutzerfeedback |
| **Nie** | Eigener Proxy-Router (R4) | – | – |

Mit Oleh abstimmen, **wer was macht** (die Regeln in `AGENTS.md` gelten): z. B. Oleh `coach.ts` und Tab, du Playbook und Inhalte. Getrennte Dateien, kleine Commits, vor jedem Push `git fetch`.

---

## 12. Offene Entscheidungen

1. **Zuerst Inhalt oder zuerst Coach?** Meine Empfehlung: Inhalt zuerst (Phase 0), er kostet nichts und zeigt die Nachfrage.
2. **Öffentliche Effizienz-Wertung?** Erst nach dem Coach entscheiden, zuerst privat.
3. **Playbook als eigenes Repo?** Meine Empfehlung: ja, klein und MIT-lizenziert.
4. **Name** für Coach/Playbook (ohne Tolkien-Figuren).
5. **Wer pflegt das Playbook?** Eine Person mit festem Prüfrhythmus (z. B. am Monatsanfang), sonst gar nicht anfangen.
6. **Welche Hardware-Annahmen** für lokale Modelle (nicht jeder hat eine GPU)?

---

## Quellen

- Claude Code, Kosten verwalten: <https://code.claude.com/docs/en/costs.md> (offizieller Überblick), Tipps aus Blogs: <https://www.analyticsvidhya.com/blog/2026/05/tips-for-claude-code-token-saving/>, <https://composio.dev/content/ways-to-cut-token-consumption-in-claude-code>, <https://kdnuggets.com/7-practical-ways-to-reduce-claude-code-token-usage>
- Anthropic Preise, Caching und Batch: <https://platform.claude.com/docs/en/about-claude/pricing>, <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Router: <https://docs.litellm.ai/blog/auto-router-production-savings>, <https://www.digitalocean.com/resources/articles/best-llm-routers>, <https://www.mindstudio.ai/blog/best-ai-model-routers-multi-provider-llm-cost>
- Projekt: `web/src/cost.ts`, `web/src/eco.ts`, `web/src/series.ts`, `AGENTS.md`
