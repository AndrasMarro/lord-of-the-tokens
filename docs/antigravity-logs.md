# Antigravity – Lokale Nutzungsdaten (Phase-0-Check)

Ergebnis der Prüfung unter macOS (`~/.gemini/antigravity/`): Antigravity speichert lokale Token-Nutzungsdaten pro Konversationsschritt im Klartext als JSONL. Eine Unterstützung in Phase 4 ist damit ohne Reverse-Engineering binärer Protokolle möglich.

## Gefundene Speicherorte

| Pfad | Format | Relevanz für Nutzungszahlen |
|---|---|---|
| `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` | JSONL (eine Zeile pro Schritt) | **Ja** – enthält Modell, UTC-Zeitstempel und Token-Felder je Modellantwort |
| `~/.gemini/antigravity/brain/<conversation-id>/.system_generated/logs/transcript_full.jsonl` | JSONL (vollständige Nutzlast bei gekürzten Feldern) | Optional – gleiche Struktur, falls `transcript.jsonl` `truncated_fields` enthält |
| `~/.gemini/antigravity/conversation_summaries.db` | SQLite (`conversation_summaries`, `conversations_fts`, `conversation_parents`) | Nein – nur Metadaten (`conversation_id`, `step_count`, `last_modified_time`, Volltextindex), keine Token-Zähler |
| `~/.gemini/antigravity/conversations/<conversation-id>.db` | SQLite (`trajectory_meta`, `steps`, `gen_metadata`, …) | Nein – binäre Protobuf-Blobs, nicht nötig solange `transcript.jsonl` vorliegt |

## Relevantes JSONL-Schema (`transcript.jsonl`)

Jede Zeile ist ein JSON-Objekt mit u. a. folgenden Top-Level-Feldern:

- `step_index`: `number` (eindeutige Schrittnummer innerhalb einer Konversation)
- `source`: `string`
- `type`: `string` (beobachtete Werte: `"USER_INPUT"`, `"PLANNER_RESPONSE"`, `"GENERIC"`)
- `status`: `string` (z. B. `"DONE"`)
- `created_at`: `string` (ISO-8601-UTC-Zeitstempel, Format `YYYY-MM-DDTHH:MM:SSZ`)

Auf Zeilen mit `type: "PLANNER_RESPONSE"` (und `status: "DONE"`) sind zusätzlich die Token-Felder vorhanden:

- `model`: `string` (Modellkennung)
- `input_tokens`: `number`
- `output_tokens`: `number`
- `cache_read_tokens`: `number`
- `tool_calls`: `array` (optional)

## Hinweise für Phase 4 (Parser-Integration)

- **UTC-Tag-Bucket:** `created_at.slice(0, 10)` liefert direkt `YYYY-MM-DD`.
- **Deduplizierung:** `<conversation-id>:<step_index>` identifiziert jeden Schritt eindeutig (kein Streaming-Snapshot-Rauschen wie bei Claude Code, solange nur `status === "DONE"` gezählt wird).
- **Mapping auf `daily_usage`:**
  - `tool = "antigravity"`
  - `input_tokens = entry.input_tokens ?? 0`
  - `output_tokens = entry.output_tokens ?? 0`
  - `cache_tokens = entry.cache_read_tokens ?? 0`
- **Datenschutz:** Nur `created_at`, `model`, `step_index` und die drei Token-Zahlen auswerten; `content`, `thinking`, `tool_calls` und `conversation-id` werden verworfen.
