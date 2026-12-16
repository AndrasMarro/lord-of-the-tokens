# Security & Abuse Reporting / Sicherheit & Missbrauch melden

## Reporting a Vulnerability (English)

If you discover a security vulnerability, RLS bypass, token-validation issue, or privacy flaw in **Lord of the Tokens**, please do **not** open a public issue.

- **Security Advisories:** Report privately via [GitHub Security Advisories](https://github.com/AndrasMarro/lord-of-the-tokens/security/advisories/new).
- **Bugs & Abuse Reports:** For non-sensitive bugs or suspected leaderboard abuse, open an issue in [GitHub Issues](https://github.com/AndrasMarro/lord-of-the-tokens/issues).

### Scope & Architecture Notes
- Logs are parsed locally on the user's device; the backend (Supabase EU Ireland, `eu-west-1`) only stores daily `(date, tool, model)` counters, owner-only `hourly_usage` counters, public/connection profile metadata (`github_id`, `username`, `avatar_url`, `visibility`, `equipped_title`), `connections`, and hashed `sync_tokens`.
- No prompts, responses, file paths, or email addresses are stored.
- Account owners can delete their account and all associated rows at any time in Account Settings.

---

## Sicherheitslücken & Missbrauch melden (Deutsch)

Wenn du eine Sicherheitslücke, ein RLS-Problem, eine Schwachstelle bei der Token-Validierung oder ein Datenschutzproblem in **Lord of the Tokens** findest, erstelle bitte **kein** öffentliches Issue.

- **Sicherheitslücken:** Bitte vertraulich über [GitHub Security Advisories](https://github.com/AndrasMarro/lord-of-the-tokens/security/advisories/new) melden.
- **Fehler & Missbrauch:** Nicht-vertrauliche Fehler oder Hinweise auf Missbrauch in der Rangliste bitte über [GitHub Issues](https://github.com/AndrasMarro/lord-of-the-tokens/issues) melden.

### Hinweise zu Umfang & Architektur
- Logs werden lokal auf dem Gerät ausgewertet; im Backend (Supabase EU Irland, `eu-west-1`) liegen nur Tageszähler je `(date, tool, model)`, Stundenzähler (`hourly_usage`, nur für den Besitzer lesbar), Profilangaben (`github_id`, `username`, `avatar_url`, `visibility`, `equipped_title`), eigene Kontakte (`connections`) und gehashte `sync_tokens`.
- Es werden keine Prompts, Antworten, Dateipfade oder E-Mail-Adressen gespeichert.
- Kontoinhaber können ihr Konto samt allen Daten jederzeit selbst in den Konto-Einstellungen löschen.
