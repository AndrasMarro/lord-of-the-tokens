import {
  formatCompactTokens,
  formatExactTokens,
  TOOL_LABELS,
} from "./UsageChart";

export type LeaderboardEntry = {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_tokens: number;
  total_tokens: number;
  tools: string[];
};

export type TimeframeDays = 1 | 7 | 30 | null;

const TIMEFRAMES: Array<{ label: string; days: TimeframeDays }> = [
  { label: "Heute", days: 1 },
  { label: "7 Tage", days: 7 },
  { label: "30 Tage", days: 30 },
  { label: "Gesamt", days: null },
];

type LeaderboardPageProps = {
  entries: LeaderboardEntry[];
  currentUserId: string;
  days: TimeframeDays;
  onChangeDays: (days: TimeframeDays) => void;
  visibility: "private" | "group" | "public" | undefined;
  savingVisibility: boolean;
  onToggleVisibility: () => void;
  realtimeLive: boolean;
  lastSynced: Date | null;
};

export function LeaderboardPage({
  entries,
  currentUserId,
  days,
  onChangeDays,
  visibility,
  savingVisibility,
  onToggleVisibility,
  realtimeLive,
  lastSynced,
}: LeaderboardPageProps) {
  const maxTokens = Math.max(
    1,
    ...entries.map((entry) => Number(entry.total_tokens) || 0)
  );

  return (
    <section className="card lb-card">
      <div className="lb-header">
        <div className="lb-title-group">
          <div className="lb-title-row">
            <h2>Rangliste</h2>
            <div className="live-status">
              <span
                className={`live-dot ${realtimeLive ? "live-dot-on" : ""}`}
                aria-hidden="true"
              />
              <span>{realtimeLive ? "Live" : "Auto-Refresh"}</span>
              {lastSynced && (
                <span className="live-time">
                  · {lastSynced.toLocaleTimeString("de-DE")}
                </span>
              )}
            </div>
          </div>
          <p className="muted">Alle angemeldeten Teilnehmenden</p>
        </div>

        <div className="lb-controls">
          <div className="segmented" role="group" aria-label="Zeitraum">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.label}
                className={`seg-btn ${days === tf.days ? "seg-btn-active" : ""}`}
                onClick={() => onChangeDays(tf.days)}
              >
                {tf.label}
              </button>
            ))}
          </div>
          <button
            className="btn btn-secondary btn-xs"
            onClick={onToggleVisibility}
            disabled={savingVisibility}
            title="Eigene Sichtbarkeit in der Rangliste umschalten"
          >
            {visibility === "private" ? "Privat" : "Öffentlich"}
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="empty-state">
          <p>Noch keine Einträge in der Rangliste.</p>
        </div>
      ) : (
        <ol className="lb-list">
          {entries.map((entry, idx) => {
            const total = Number(entry.total_tokens) || 0;
            const pct = total > 0 ? Math.max(3, (total / maxTokens) * 100) : 0;
            const isMe = entry.user_id === currentUserId;

            return (
              <li
                key={entry.user_id}
                className={`lb-row ${isMe ? "lb-row-me" : ""}`}
              >
                <span className={`lb-rank ${idx < 3 ? `lb-rank-${idx + 1}` : ""}`}>
                  {idx + 1}
                </span>

                <div className="lb-user">
                  {entry.avatar_url ? (
                    <img
                      className="avatar"
                      src={entry.avatar_url}
                      alt={entry.username || "Teilnehmende Person"}
                    />
                  ) : (
                    <span className="avatar avatar-fallback" aria-hidden="true">
                      {(entry.username || "?")[0].toUpperCase()}
                    </span>
                  )}

                  <div className="lb-user-meta">
                    <div className="lb-name-row">
                      <span className="lb-name">
                        {entry.username || "Unbekannt"}
                      </span>
                      {isMe && <span className="lb-badge">Du</span>}
                      {entry.tools?.map((t) => (
                        <span key={t} className="lb-tool-pill">
                          {TOOL_LABELS[t] || t}
                        </span>
                      ))}
                    </div>
                    <div className="lb-bar-track" aria-hidden="true">
                      <div className="lb-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="lb-score">
                  <span className="lb-total">{formatExactTokens(total)}</span>
                  <span className="lb-breakdown">
                    {formatCompactTokens(Number(entry.input_tokens) || 0)} in ·{" "}
                    {formatCompactTokens(Number(entry.output_tokens) || 0)} out ·{" "}
                    {formatCompactTokens(Number(entry.cache_tokens) || 0)} cache
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
