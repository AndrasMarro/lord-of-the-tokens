# Lord of the Tokens – Marketing- und Launch-Konzept

Stand 2026-12-12. Entwurf für Andras. Keine Rechts-, Steuer- oder Anlageberatung; Rechtliches vor dem Start prüfen lassen.

Kennzeichnung: **[geprüft]** = in dieser Sitzung an einer Quelle oder am Projekt nachgesehen. **[Annahme]** = meine Einschätzung oder Allgemeinwissen, vor dem Handeln selbst prüfen.

---

## 1. Kurzantworten

| Frage | Antwort |
|---|---|
| Auf LinkedIn posten? | **Ja, aber erst nach einer kurzen Vorbereitung** (Abschnitt 3). Das Projekt ist ein starkes Portfolio-Stück: Full-Stack, Datenschutz als Konzept, Tests, CI, PWA, zweisprachig. Es gibt ein bekanntes Konkurrenzprodukt (Tokscale), also nie „erstes“ behaupten. |
| Bester Weg? | Eine **Serie von 5 Beiträgen in 3 Wochen** statt eines einzelnen Posts. Erster Beitrag als Dokument (Karussell) oder kurzes natives Video mit der Demo, Link in den ersten Kommentar und in den „Featured“-Bereich. Dazu Hacker News und Reddit für echte Nutzer (Abschnitt 4). |
| Usage von ChatGPT/Gemini im Browser? | **Per API-Schlüssel geht das nicht.** Die Chat-Oberflächen haben weder Token-Anzeige noch API. Machbar ist ein **lokaler Import des Datenexports** mit geschätzten Tokens (Abschnitt 5). |
| Geld verdienen? | Direkt wenig. Der echte Ertrag ist **Reichweite, Jobs und Aufträge**. Danach Sponsoring, dann eventuell ein Team-Tarif (Abschnitt 6). Nie Werbung oder Datenverkauf, das zerstört das Datenschutz-Argument. |
| Vertrauenswürdiger? | **Vor dem Post:** Impressum füllen, eigene Domain, Plausibilitätsgrenzen prüfen, Datenschutztext korrigieren. Supabase Pro und anderes Hosting sind **nicht** vor dem Post nötig, aber vor echten Einnahmen (Abschnitt 7). |
| Besser als Betly? | Betly kenne ich nicht, es steht nicht im Repo. Ich kann nur Kriterien liefern (Abschnitt 3.3). |

---

## 2. Ausgangslage (aus dem Repo)

Was das Projekt heute stark macht:

- Echtes Produkt, live, mit Demo-Modus, Tour, Startseite mit SEO-Tags, Social-Bild, PWA, DE/EN.
- Datenschutz ist belegbar und kein Versprechen: Parsing im Browser, nur Zähler, `--dry-run`, RLS, drei Sichtbarkeitsstufen, Löschfunktion, Datenexport, MIT-Lizenz, offener Code.
- Gute Geschichte: zwei Entwickler und zwei KI-Agenten arbeiten parallel am selben `main` (`AGENTS.md`). Das ist ein Thema, das andere Entwickler gerade selbst beschäftigt.
- Das Thema ist aktuell: Token-Verbrauch, Kosten und Strom/Wasser/CO₂ (Eco-Screen) interessieren Entwickler und Teamleiter.

Was heute fehlt oder falsch ist (alles **[geprüft]**):

1. **Impressum ist leer.** `web/src/imprint.ts` hat überall `""`, deshalb gibt es weder Seite noch Footer-Link.
2. **Adresse ist `andrasmarro.github.io/lord-of-the-tokens/`.** Wirkt wie ein Hobbyprojekt, ist nicht übertragbar und gehört GitHub.
3. **Widerspruch zur Region:** `PRODUCT.md` sagt „EU Frankfurt“. Die Datenbank liegt laut Supabase in `eu-west-1` (Irland), wie Oberfläche und README es sagen. `PRODUCT.md` korrigieren.
4. **Zahlen sind fälschbar.** Die Bremse existiert in Teilen (Migration `0011_harden_upsert_usage_rows.sql`), ich habe aber nicht geprüft, wie streng sie ist. Sobald Fremde um die Krone konkurrieren, wird jemand 10 Milliarden Tokens hochladen. Das schadet der Marke mehr als jeder andere Fehler.
5. **Konkurrenz:** Tokscale hat bereits ein Multi-Tool-Tracking mit öffentlicher Rangliste **[geprüft]**; ccusage ist der bekannte Claude-Code-Kostenzähler. Unterscheidung: Datenschutz (nur Zähler, Browser-Parsing ohne Installation), Sichtbarkeitsstufen, Lord-Titel, Eco und Kosten.

---

## 3. LinkedIn: Ist das eine gute Idee?

### 3.1 Ja, mit drei Bedingungen

1. **Du kannst jede Zeile erklären.** Das Projekt entstand mit KI-Agenten. Sag das offen, es ist sogar der Punkt. Aber in einem Gespräch musst du Architektur, RLS, Sync-Token und Parser-Entscheidungen selbst erklären können. Plane einen Abend: Architektur auf einer Seite aufschreiben und die Fragen „Warum Supabase? Wie verhinderst du Betrug? Was passiert, wenn der Parser falsch ist?“ beantworten.
2. **Oleh wird genannt und ist einverstanden.** 36 der 71 Commits stammen von ihm (deine: 35) **[geprüft]**. Vor dem Post: Absprache zu Nennung, Verlinkung und was mit Einnahmen passiert (Abschnitt 6.5).
3. **Die Vertrauens-Basics stehen** (Abschnitt 7, Teil A). Wer deinen Namen und dein Gesicht zum Projekt stellt, wird geprüft.

### 3.2 Was LinkedIn bringt und was nicht

- Bringt: Personalvermittler, Teamleiter, Kolleginnen und Kollegen, Auftraggeber. Genau dein Ziel „Ansehen und Jobangebote“.
- Bringt kaum: viele Nutzer. Dafür sind Hacker News, Reddit (r/ClaudeAI, r/ChatGPTCoding) und GitHub besser, siehe Abschnitt 4.4.
- Risiko: Kritik „Tokens verbrennen als Wettbewerb ist Verschwendung“. Gegenmittel: Humor im Ton, der Eco-Screen, und die geplante Sparsamkeits-Rangliste (steht in [`code-roadmap.md`](code-roadmap.md) unter „Später“) als Antwort bereit halten.

### 3.3 Betly-Vergleich

Ich kenne Betly nicht. Entscheidend sind diese Fragen, nicht das Bauchgefühl:

| Kriterium | Frage |
|---|---|
| Thema | Spricht es Leute an, die dich einstellen oder beauftragen? KI-Entwicklerwerkzeuge sind 2026 ein heißes Thema. |
| Tiefe | Zeigt es Backend, Datenbank, Sicherheit, Tests, CI? Lord of the Tokens ja. |
| Demo | Kann jemand es in 30 Sekunden ausprobieren, ohne Konto? Der Demo-Modus kann das. |
| Image | Falls Betly mit Wetten oder Glücksspiel zu tun hat (der Name legt das nahe, ich weiß es nicht): in einem Bewerbungs-Umfeld wirkt das eher riskant als ein Datenschutz-Projekt. |
| Geschichte | Gibt es eine ehrliche Lern- und Entscheidungsgeschichte? Hier: ja (Datenschutz, Parser-Fehler, Sperre für alte Sync-Tokens). |

Empfehlung: Lord of the Tokens als Hauptprojekt zeigen, Betly höchstens als zweites. Wenn du mir Betly beschreibst, vergleiche ich konkret.

---

## 4. Der beste Weg: Launch-Plan

### 4.1 Vorbereitung (Woche 0, vor dem ersten Post)

Siehe Abschnitt 8 (Checkliste). Ohne diese Punkte nicht posten.

### 4.2 Was aktuell auf LinkedIn funktioniert

Die Quellen sind überwiegend Anbieter-Blogs, keine Bestätigung durch LinkedIn **[geprüft]**. Mehrere Quellen sehen übereinstimmend:

- **Dokument-Karussells (PDF) und natives Video** erreichen mehr als Text mit externem Link.
- **Externe Links im Beitrag** senken die Reichweite (Schätzungen 50 bis 60 %, nicht belegt).
- **Kommentare** zählen stärker als Likes. Ein Beitrag, der eine echte Frage stellt, schlägt „Gefällt dir das? Kommentiere!“. Letzteres wird sogar abgestraft.
- „Link im ersten Kommentar“ ist umstritten. Ich empfehle: Link in den ersten Kommentar **und** in „Featured“ auf dem Profil, und im Beitrag selbst nur „Link unten“.

Wann posten, wie oft: Dienstag bis Donnerstag morgens ist die gängige Empfehlung **[Annahme]**. Zwei bis drei Beiträge pro Woche, in den ersten zwei Stunden auf jeden Kommentar antworten.

### 4.3 Beitragsserie (5 Beiträge, 3 Wochen)

| # | Thema | Format | Haken (erste Zeile) |
|---|---|---|---|
| 1 | **Launch:** Was ist es, 20-Sekunden-Demo | Natives Video (aus `demo.gif` / Tour) | „Wer verbrennt in deinem Team die meisten KI-Tokens? Ich habe ein Leaderboard gebaut, das nur Zähler speichert.“ |
| 2 | **Datenschutz als Architektur:** Was ich nicht speichere und wie du es prüfst | Karussell (6 Folien) | „Mein Tool kennt deine Prompts nicht. Und das ist technisch erzwungen, nicht versprochen.“ |
| 3 | **Betrug:** Wie ich verhindere, dass jemand 10 Mrd. Tokens fälscht | Text mit Grafik | Nur posten, wenn die Bremse wirklich gut ist. Sonst ehrlich: „So wurde es angegriffen, so habe ich reagiert.“ |
| 4 | **Zahlen:** „Mein Wert zu API-Preisen“, Eco-Screen (Strom/Wasser/CO₂) | Bild + Zahlen | „Ich habe diesen Monat X Millionen Tokens verbraucht. Das entspricht Y Dollar und Z Litern Wasser.“ |
| 5 | **Zusammenarbeit:** Zwei Entwickler, zwei KI-Agenten, ein `main` | Text, Auszug aus `AGENTS.md` | „Wie wir verhindern, dass zwei KI-Agenten sich gegenseitig überschreiben.“ Spricht Tech-Leads direkt an. |

Regeln für jeden Beitrag: eine Idee, erste Zeile entscheidet, keine Hashtag-Wand (höchstens 3), Oleh in Beitrag 1 und 5 nennen, UTM-Parameter im Link (`?utm_source=linkedin&utm_campaign=post1`), damit du siehst, was wirkt. Hash-Routing stört das nicht, solange die Parameter vor `#` stehen.

### 4.4 Außerhalb von LinkedIn (für Nutzer und Sterne)

- **Show HN** auf Hacker News (Titel nüchtern, Demo-Link ohne Anmeldung, Datenschutz-Argument in die ersten zwei Sätze).
- **Reddit:** r/ClaudeAI, r/ChatGPTCoding, r/commandline. Regeln der Subreddits zu Eigenwerbung lesen.
- **GitHub:** Topics setzen (`claude-code`, `ccusage`, `token-usage`, `leaderboard`), Release schreiben, in „awesome“-Listen zu Claude Code eintragen lassen.
- **dev.to / Hashnode:** Beitrag 2 oder 5 als Langtext.

### 4.5 Ein Entwurf für Beitrag 1 (deutsch, du passt ihn an deine Stimme an)

> Wer in deinem Team verbrennt die meisten KI-Tokens?
>
> Ich wollte das wissen, ohne dass jemand seine Prompts hergibt. Also habe ich zusammen mit Oleh **Lord of the Tokens** gebaut: eine Rangliste für Claude Code, Codex, Antigravity und mehr.
>
> Das Besondere: Die Logs werden im Browser gelesen. Hochgeladen werden nur Zähler pro Tag, Tool und Modell. Keine Prompts, keine Pfade, keine E-Mail-Adresse. Wer will, sieht vorher, was gesendet wird.
>
> Der Rest ist Spiel: Wer heute, diese Woche oder diesen Monat vorne liegt, bekommt einen Lord-Titel.
>
> Gebaut mit React, Supabase (Row Level Security) und KI-Agenten. Wie wir zu zweit mit zwei Agenten auf demselben Branch arbeiten, schreibe ich nächste Woche.
>
> Link im ersten Kommentar. Und ehrliche Frage: Würdest du in deinem Team öffentlich vergleichen, wer wie viel nutzt, oder wäre das für euch ein No-Go?

Englische Fassung für ein internationales Publikum parallel anbieten, die App ist zweisprachig.

### 4.6 Profil vorbereiten

- Überschrift mit Nutzen statt nur Titel („Software Engineer · baut datensparsame KI-Werkzeuge“).
- Projekt in „Featured“ und unter „Projekte“, Link auf die eigene Domain.
- Für Jobs: „Open to work“ **nur für Recruiter sichtbar** schalten, nicht öffentlich, wenn du angestellt bist.
- Das README ist die Fallstudie. Eine Folie „Was ich gelernt habe“ ist mehr wert als eine Funktionsliste.

### 4.7 Ziele nach 4 Wochen (Vorschläge, keine Prognosen)

50 bis 200 Anmeldungen, 50 GitHub-Sterne, 3 bis 5 Gespräche mit Recruitern oder Teamleitern, 1 größerer Beitrag (HN oder Newsletter). Wichtiger als Zahlen: Rückmeldungen aus echten Teams.

---

## 5. Usage von ChatGPT, Gemini, Claude.ai im Browser

### 5.1 Antwort auf die API-Frage

Nein, ein API-Schlüssel hilft für die Chat-Oberflächen nicht. Das sind getrennte Welten:

- **OpenAI:** Die Usage- und Costs-Schnittstellen laufen über einen **Admin-API-Schlüssel** und zeigen Verbrauch der **API-Plattform** einer Organisation. In den Unterlagen, die ich gefunden habe, steht nichts zur ChatGPT-App **[geprüft, nur durch Fehlen]**.
- **Anthropic:** Die Usage-and-Cost-Schnittstelle braucht einen Admin-Schlüssel (`sk-ant-admin…`) und eine **Organisation**. Quellen sind sich über Einzelkonten nicht einig. Claude Enterprise nutzt einen eigenen Analytics-Schlüssel **[geprüft]**. Für claude.ai-Chats auf einem normalen Abo gibt es nichts.
- **Google:** Für die Gemini-API gibt es Cloud-Monitoring-Metriken, im AI Studio fehlt laut einem Forenbeitrag die Gesamtzahl der Tokens **[geprüft, nur ein Nutzerbericht]**. Die Gemini-App hat nichts.

Und: Einen API-Schlüssel eines Nutzers an **deinen** Server zu schicken ist ein Sicherheitsrisiko und widerspricht deinem Versprechen. **Nie** auf der Seite abfragen.

### 5.2 Was stattdessen geht (nach Nutzen sortiert)

| Weg | Aufwand | Qualität | Passt zum Konzept? |
|---|---|---|---|
| **A. Import des Datenexports** (ChatGPT „Daten exportieren“, claude.ai-Export, Google Takeout für Gemini). Im Browser lesen, Tokens **schätzen**, nur Zähler hochladen. Gleiches Muster wie der Perplexity-CSV-Import. | mittel | geschätzt, ohne verborgene Denk-Tokens und Systemprompts | **Ja**, wenn der Wert klar als „geschätzt“ markiert und getrennt von der Wertung bleibt |
| **B. Mehr lokale Tools** (Cursor, Copilot, Gemini CLI, OpenCode) | je Tool klein bis mittel | exakt, wo Logs Tokens enthalten | **Ja**, und wichtiger für das Entwickler-Publikum als ChatGPT im Browser |
| **C. API-Nutzung per lokalem CLI** (Admin-Schlüssel nur lokal, nie hochgeladen) | mittel | exakt | Nur für Nutzer mit Organisation, kleine Zielgruppe |
| **D. Browser-Erweiterung**, die die Chat-Seite mitliest | hoch, Store-Prüfung | geschätzt | **Nein**: braucht weitreichende Rechte, widerspricht dem Datenschutz-Auftritt |
| **E. Manuelle Eingabe** | klein | unsicher | Notlösung |

Empfehlung: **B vor A.** Erst Cursor/Copilot/Gemini CLI (das Publikum benutzt sie), dann den Export-Import als „geschätzt“. Das Format der Export-Dateien vor dem Bauen an einer echten Datei prüfen **[Annahme]**: Die ChatGPT-Datei `conversations.json` enthält nach meinem Wissen Zeitstempel, Modellnamen und Nachrichten, aber keine Token-Zahlen. Die Nachrichtentexte dürfen den Browser nie verlassen, genau wie bei den Logs.

Für die Wertung gilt dann: geschätzte Werte nicht in die Rangliste, oder nur mit eigenem Schalter, sonst können Zahlen nicht mehr verglichen werden.

---

## 6. Geld verdienen

### 6.1 Ehrliche Einschätzung

Eine kostenlose Rangliste unter Freunden verdient praktisch nichts. Die Zielgruppe (Entwickler) zahlt ungern für Tracker, und es gibt kostenlose Alternativen (ccusage, Tokscale). Der **größte Hebel bist du selbst**: Das Projekt ist deine Visitenkarte.

### 6.2 Reihenfolge (von realistisch zu spekulativ)

1. **Karriere und Aufträge** (heute möglich): Festanstellung, Freelance, Beratung zu „KI-Kosten sichtbar machen“, Vorträge. Das ist der wahrscheinlichste Ertrag und kostet nichts extra.
2. **Spenden und Sponsoring** (Wochen): GitHub Sponsors, Ko-fi. Erwartung: klein, eher Anerkennung als Einkommen.
3. **Team-Tarif** (Monate, nur wenn Nachfrage da ist): Private Gruppen (steht in [`code-roadmap.md`](code-roadmap.md) unter „Später“), längerer Verlauf, Wochenbericht per Slack/Teams, Team-Dashboard mit Kosten und Eco-Zahlen. Preis ist eine Hypothese: prüfe ihn mit 5 bis 10 Interviews, bevor du etwas baust. Ein einfacher Test: Knopf „Team-Version? Trag dich ein“ und zählen, wer klickt.
4. **Partnerschaften** mit Tool-Anbietern: kollidiert mit deiner Neutralität, nur mit klarer Kennzeichnung.

**Nie:** Werbung, Tracking, Verkauf oder Auswertung der Zähler für Dritte. Das wäre das Ende deines wichtigsten Arguments.

### 6.3 Wichtig für einen Team-Tarif (Schweiz)

Wer Nutzung von Mitarbeitenden auswertet, kommt schnell in den Bereich der **Verhaltensüberwachung am Arbeitsplatz**, die in der Schweiz stark eingeschränkt ist **[Annahme, prüfen]**. Verkaufbar ist nur: freiwillig, Opt-in je Person, Team-Aggregate statt Einzelranglisten, kein Bericht an Vorgesetzte über Einzelne. Das passt zu deinem Datenschutz-Auftritt, du musst es nur von Anfang an so bauen.

### 6.4 Recht und Steuer (vor dem ersten Franken)

- Einnahmen sind in der Regel steuerbares Einkommen, auch kleine. Mit Steueramt und Ausgleichskasse klären, ob eine Einzelfirma/Anmeldung als Selbständigerwerbender nötig ist **[Annahme, prüfen]**.
- **Bist du angestellt?** Dann Arbeitsvertrag prüfen (Nebenbeschäftigung, Rechte an Erfindungen und Software). Das Projekt ist in deiner Freizeit entstanden, der Vertrag kann es trotzdem betreffen.
- GitHub Pages ist nach meinem Wissen nicht für kommerzielle Dienste gedacht **[Annahme, in den GitHub-Bedingungen prüfen]**. Bei Einnahmen auf anderes Hosting wechseln (Abschnitt 7.3).

### 6.5 Mit Oleh klären (vor dem Post, nicht danach)

- Wer ist im Impressum? Wer ist Anbieter und Vertragspartner bei einem späteren Tarif?
- Teilung von Einnahmen und von Aufwand.
- Die Lizenz ist MIT mit „Lord of the Tokens contributors“. Jeder darf den Code weiterverwenden, auch kommerziell. Wenn eure Marke geschützt sein soll, braucht es dafür eine eigene Regel (Name und Logo, nicht Code).

---

## 7. Vertrauen: Was die Seite glaubwürdiger macht

### Teil A: Vor dem ersten Post (Pflicht)

| # | Aufgabe | Warum | Aufwand |
|---|---|---|---|
| 1 | **Impressum füllen** (`web/src/imprint.ts`: Name, Straße, Ort, Land, E-Mail) | Schweizer UWG Art. 3: Wer im elektronischen Geschäftsverkehr Identität und Kontaktadresse weglässt oder falsch angibt, handelt unlauter **[geprüft]**. Ob eine kostenlose Gratis-App darunter fällt, ist grau. Sobald du mit LinkedIn wirbst und später Einnahmen planst, aber besser sauber. Für Deutschland und Österreich gelten strengere Regeln (Anschrift). Eine Postadresse ist sicherer als nur eine E-Mail. | 15 Min |
| 2 | **Eigene E-Mail für das Projekt** (z. B. `hello@deinedomain`) statt der privaten | Fürs Impressum und Kontakt, Weiterleitung beim Registrar reicht | 15 Min |
| 3 | **Eigene Domain** (7.2) | Wirkt seriös, überlebt einen Wechsel des Hostings | 1 Std. |
| 4 | **Datenschutztext korrigieren und lesen lassen** | Region ist Irland; `PRODUCT.md` korrigieren. Dort stehen weitere Aussagen, die nach `0001`–`0020` nicht mehr stimmen (z. B. „Account-Löschung zurückgestellt“, „Datenschutzseite und Impressum zurückgestellt“). Einmal gegen die Wirklichkeit lesen. | 1 Std. |
| 5 | **Fälschungsschutz prüfen**: Grenzen pro Tag und Stunde, Ausreißer in der Datenbank ansehen, Konto sperren können | Die Krone ist dein Produkt. Ein gefälschter Spitzenreiter am Tag 1 ruiniert den Post. | 2–4 Std. |
| 6 | **Meldeweg** (Seite „Kontakt/Missbrauch melden“, GitHub-Issues, `SECURITY.md`) | Wer Fragen oder Sicherheitslücken hat, muss dich erreichen | 30 Min |
| 7 | **Backup**: einmal `pg_dump` ziehen und sicher ablegen | Der Free-Tarif hat nach meinem Wissen keine täglichen Backups **[Annahme, in der Supabase-Preisliste prüfen]** | 30 Min |
| 8 | **Sicherheitscheck**: `get_advisors` (Sicherheit und Leistung) laufen lassen, Lasttest der Ranglisten-Abfragen mit z. B. 5.000 Test-Konten | Die Rangliste rechnet beim Abruf. Viral heißt: viele Abrufe gleichzeitig. | 2 Std. |
| 9 | **Oleh abstimmen** (6.5) | Streit nach dem Post ist teurer als vorher | 30 Min |
| 10 | **Name und Marke prüfen:** „Lord of the Tokens“ spielt auf „Lord of the Rings“ an, dessen Name und Figuren geschützt sind **[Annahme, nicht geprüft]**. Für ein kostenloses Open-Source-Projekt meist unkritisch, bei Einnahmen oder Werbung steigt das Risiko. Keine Tolkien-Figuren oder Film-nahen Logos verwenden. | Besser vor dem öffentlichen Auftritt klären als danach umbenennen | 1 Std. Recherche, bei Zweifel Anwalt |

Ergänzung zum Spar-Teil (Coach, Berater, Router, Lernpfad): siehe `docs/spar-konzept.md`.

### Teil B: In den ersten zwei Monaten

- Kurze **Nutzungsbedingungen** (Fairness-Regeln, Sperre bei Fälschung).
- **Datenschutz-freundliche Reichweitenmessung** (z. B. Plausible, Umami selbst gehostet oder Cloudflare Web Analytics), im Datenschutztext nennen. UTM-Links reichen für den Start.
- Regel gegen Betrug öffentlich erklären („So prüfen wir Ausreißer“).
- Drittanbieter-Audit: ein Skript, das die tatsächlich geladenen Fremd-Anfragen auflistet; Ergebnis im Datenschutztext (Supabase, GitHub, Schriften?).
- Einmal einen **unabhängigen Blick** auf RLS und Funktionen (Freund, Hackathon-Team, Bug-Bounty light).

### 7.2 Eigene Domain

Ja, und **vor** dem ersten Post. Danach ändert sich die Adresse und damit alles, was auf `github.io` gespeichert ist (Anmeldung, `lott_range`, installierte PWA). Alle Schritte:

1. Domain kaufen. `.ch`, `.com` oder `.dev`. Preise je nach Anbieter ungefähr 8 bis 15 pro Jahr (OVHcloud 7,50 € Verlängerung, Hostinger 8,99 €, Hostpoint nennt CHF 10 im ersten Jahr und CHF 20 danach, die Seite war nicht eindeutig) **[geprüft, selbst nachrechnen]**. Verfügbarkeit von `lordofthetokens.*` und `lott.*` zuerst prüfen. Marke bei Bedarf beim IGE recherchieren.
2. DNS: `CNAME` auf `andrasmarro.github.io`, im Repo unter Settings → Pages die eigene Domain eintragen, „Enforce HTTPS“ an (kostenlos).
3. Anpassen: `canonical`, `og:url`, `og:image`, JSON-LD und `sitemap.xml` in `web/index.html` und `web/public/`, `robots.txt`, `manifest.webmanifest` (`start_url`, `scope`), `sw.js` und `pwa.ts`, Links in `cli/src` und `setup.js` (`npm run build:setup`), README.
4. **Supabase Auth:** Site URL und Redirect URLs auf die neue Domain. Die GitHub-OAuth-Rückruf-URL bleibt die von Supabase und ändert sich nicht.
5. Alte Adresse testen. GitHub leitet nach meinem Wissen von der Projektseite auf die eigene Domain um **[Annahme, testen]**. Bestehende `lott`-Installationen kennen die alte Adresse nur für Updates, nicht für die Datenbank.

### 7.3 Hosting und Supabase

**GitHub Pages: für den Start in Ordnung.** Kostenlos, schnell, HTTPS. Grenzen: keine eigenen HTTP-Header (keine strenge CSP, kein HSTS), nach meinem Wissen nicht für kommerzielle Dienste gedacht **[Annahme]**. Bei den ersten Einnahmen oder wenn du Header brauchst: **Cloudflare Pages** (kostenlos, Header-Datei, eingebaute datenschutz-freundliche Statistik, EU-Optionen). Das ist ein halber Tag Arbeit, weil Hash-Routing und statische Dateien sich nicht ändern.

**Supabase Pro (25 USD im Monat):** **[geprüft]** Der Free-Tarif pausiert nach einer Woche ohne Aktivität, hat höchstens 2 aktive Projekte; Pro kostet 25 USD im Monat, enthält 8 GB Datenbank und 250 GB Datenverkehr und pausiert nicht. Dein Projekt hat heute wenig Daten (reine Zähler).

- **Zum Start reicht Free**, solange du ein Backup hast und die Rangliste unter Last getestet ist. Ein Projekt mit täglichen Nutzern pausiert nicht.
- **Pro wird sinnvoll**, wenn eine der Bedingungen eintritt: Free-Grenzen werden erreicht (Datenbankgröße, Datenverkehr), du brauchst tägliche Backups und Wiederherstellung, du nimmst Geld ein, oder du verlässt dich beruflich darauf. Rechne mit etwa CHF 25 im Monat, grob CHF 300 im Jahr.
- Vor Abschluss: Supabase-Auftragsverarbeitungsvertrag (DPA) prüfen und den Datenschutztext danach richten.

**Nicht nötig:** eigener Server, anderes Datenbank-Hosting. Das würde Aufwand ohne Gewinn bringen.

### 7.4 Gesamtkosten (Richtwerte)

| Posten | Kosten pro Jahr |
|---|---|
| Domain | etwa CHF 10–20 |
| E-Mail-Weiterleitung | meist inklusive |
| GitHub Pages / Cloudflare Pages | 0 |
| Supabase Free / Pro | 0 / etwa CHF 300 |
| Analytics (Cloudflare oder Selbsthosting) | 0 |
| Rechtsprüfung der Texte (einmalig, optional) | je nach Anwalt, vorher Angebot einholen |

---

## 8. Zeitplan

| Wann | Was |
|---|---|
| Tag 1–2 | Domain, Impressum, E-Mail, `PRODUCT.md` korrigieren, Backup, Oleh abstimmen |
| Tag 3–4 | Fälschungsschutz prüfen, `get_advisors`, Lasttest, Meldeweg, Datenschutztext lesen |
| Tag 5 | Karussell und Video für Beitrag 1 und 2 erstellen (aus `web/public/img/` und `demo.gif`), Entwurf von Oleh gegenlesen lassen |
| Tag 6 (Di–Do, morgens) | Beitrag 1 posten, zwei Stunden Kommentare beantworten |
| Woche 2 | Beitrag 2 (Datenschutz), Show HN, Reddit |
| Woche 3 | Beitrag 3/4, erste Auswertung der UTM-Daten |
| Woche 4 | Beitrag 5, Bilanz, entscheiden: Team-Tarif testen oder Tools erweitern (Cursor/Copilot) |

---

## 9. Offene Entscheidungen (deine)

1. **Domainname** und Endung.
2. **Wer steht im Impressum** und mit welcher Adresse (privat oder später Einzelfirma).
3. **Oleh:** Nennung, Einnahmen, gemeinsames Impressum?
4. **Angestellt oder nicht**, und was der Vertrag zu Nebenprojekten sagt.
5. **Supabase Pro ab Start oder erst später.** Meine Empfehlung: erst später, mit Backup und Lasttest vorher.
6. **Soll die Fälschungs-Bremse vor dem Post noch verschärft werden?** Meine Empfehlung: ja, mindestens prüfen.

---

## Quellen

- Supabase Preise: <https://supabase.com/pricing>
- OpenAI Admin-APIs: <https://developers.openai.com/api/docs/guides/admin-apis>
- Anthropic Usage and Cost API: <https://platform.claude.com/docs/manage-claude/usage-cost-api>
- Gemini Monitoring: <https://docs.cloud.google.com/gemini/docs/monitor-gemini>
- LinkedIn-Algorithmus 2026 (Anbieter-Blogs, nicht von LinkedIn): <https://buffer.com/resources/linkedin-algorithm/>, <https://metricool.com/linkedin-algorithm/>, <https://dataslayer.ai/blog/linkedin-algorithm-february-2026-whats-working-now>
- Impressum Schweiz (UWG Art. 3): <https://www.it-recht-kanzlei.de/impressum-schweiz.html>, <https://law.ch/lawinfo/ict-law-informations-und-kommunikationstechnologie/impressumspflicht-e-commerce/>
- Konkurrenz: <https://github.com/junhoyeo/tokscale>, <https://npmjs.com/package/ccusage>
- Domainpreise: <https://www.infomaniak.com/de/domains/preise/ch>, <https://support.hostpoint.ch/en/products/domain/swiss-domain-names/how-much-does-a-swiss-domain-cost-per-year>
