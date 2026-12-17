import type { CommunityUsage } from "./community";
import type { LeaderboardEntry, TimeframeDays } from "./components/LeaderboardPage";
import type { LimitReading } from "./limits";
import type { Lord, LordTitle } from "./lords";
import { todayZurichDate } from "../../shared/parseCore.js";
import type { DailyRow } from "./series";

export function isDevDemoMode(): boolean {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  return (
    window.location.search.includes("preview=demo") ||
    window.location.hash.includes("preview=demo")
  );
}

export function buildDemoRows(): DailyRow[] {
  const now = new Date();
  const rows: DailyRow[] = [];
  const pattern = [
    180_000, 420_000, 310_000, 0, 590_000, 740_000, 620_000, 210_000, 0, 480_000,
    920_000, 1_150_000, 840_000, 530_000, 0, 390_000, 1_420_000, 1_080_000,
    760_000, 610_000, 0, 890_000, 1_240_000, 1_680_000, 1_310_000, 940_000,
    470_000, 1_510_000, 1_890_000, 1_120_000,
  ];
  for (let i = 0; i < 30; i++) {
    const val = pattern[i];
    if (val === 0) continue;
    const d = new Date(now.getTime() - (29 - i) * 86_400_000);
    const date = todayZurichDate(d);
    const splits: [string, string, number][] = [
      ["claude-code", "claude-opus-5-5", 0.5],
      ["claude-code", "claude-sonnet-5-5", 0.14],
      ["codex", "gpt-5-codex", i % 3 === 0 ? 0.2 : 0.1],
      ["antigravity", "gemini-3-pro", 0.1],
      ["grok", "grok-4.6", 0.07],
    ];
    for (const [tool, model, share] of splits) {
      const part = val * share;
      rows.push({
        date,
        tool,
        model,
        input_tokens: Math.round(part * 0.04),
        output_tokens: Math.round(part * 0.14),
        cache_tokens: Math.round(part * 0.82),
      });
    }
  }
  return rows;
}

// Dev demo only: a stable, slightly different history per demo person.
export function buildDemoUsage(userId: string): DailyRow[] {
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const scale = 0.4 + (h % 7) / 6;
  return buildDemoRows()
    .filter((_, i) => (i + h) % 5 !== 0)
    .map((r) => ({
      ...r,
      input_tokens: Math.round(r.input_tokens * scale),
      output_tokens: Math.round(r.output_tokens * scale),
      cache_tokens: Math.round(r.cache_tokens * scale),
    }));
}

/** Demo only: a Codex reading with a 5 h and a weekly window plus recent session deltas, so the Limits card can be seen. */
export const DEMO_LIMITS: LimitReading = {
  updatedAt: Date.now() - 12 * 60_000,
  planType: "plus",
  windows: [
    { id: "primary", minutes: 300, usedPct: 42, resetsAt: Math.round(Date.now() / 1000) + 2 * 3600 + 13 * 60 },
    { id: "secondary", minutes: 10080, usedPct: 71, resetsAt: Math.round(Date.now() / 1000) + 3 * 86400 },
  ],
  sessions: [
    {
      startedAt: Date.now() - 95 * 60_000,
      endedAt: Date.now() - 12 * 60_000,
      windows: [
        { id: "primary", minutes: 300, usedPct: 14, endPct: 42 },
        { id: "secondary", minutes: 10080, usedPct: 4.5, endPct: 71 },
      ],
    },
    {
      startedAt: Date.now() - 26 * 3600_000,
      endedAt: Date.now() - 24 * 3600_000,
      windows: [
        { id: "primary", minutes: 300, usedPct: 22, endPct: 38 },
        { id: "secondary", minutes: 10080, usedPct: 6, endPct: 66.5 },
      ],
    },
  ],
};

export function buildDemoLeaderboard(days: TimeframeDays): LeaderboardEntry[] {
  const factor = days === 1 ? 0.14 : days === 7 ? 0.45 : days === 30 ? 1 : 2.3;
  const orderSwap = days === 1 || days === 7;
  const base: LeaderboardEntry[] = [
    {
      user_id: "demo-1",
      username: "ada",
      avatar_url: null,
      input_tokens: Math.round(1_240_000 * factor),
      output_tokens: Math.round(3_420_000 * factor),
      cache_tokens: Math.round(24_800_000 * factor),
      total_tokens: Math.round(29_460_000 * factor),
      tools: ["claude-code", "antigravity", "grok"],
      subscriptions: ["claude-max-20x", "gemini-ultra"],
    },
    {
      user_id: "demo-me",
      username: "alex",
      avatar_url: null,
      input_tokens: Math.round((orderSwap ? 1_900_000 : 980_000) * factor),
      output_tokens: Math.round((orderSwap ? 4_100_000 : 2_890_000) * factor),
      cache_tokens: Math.round((orderSwap ? 27_500_000 : 19_600_000) * factor),
      total_tokens: Math.round((orderSwap ? 33_500_000 : 23_470_000) * factor),
      tools: ["claude-code", "antigravity", "codex", "grok"],
      subscriptions: ["claude-max-5x", "chatgpt-plus"],
    },
    {
      user_id: "demo-3",
      username: "lena-dev",
      avatar_url: null,
      input_tokens: Math.round(740_000 * factor),
      output_tokens: Math.round(1_950_000 * factor),
      cache_tokens: Math.round(14_200_000 * factor),
      total_tokens: Math.round(16_890_000 * factor),
      tools: ["codex", "claude-code"],
      subscriptions: ["chatgpt-pro", "claude-pro"],
    },
    {
      user_id: "demo-4",
      username: "milan",
      avatar_url: null,
      input_tokens: Math.round(410_000 * factor),
      output_tokens: Math.round(1_120_000 * factor),
      cache_tokens: Math.round(8_900_000 * factor),
      total_tokens: Math.round(10_430_000 * factor),
      tools: ["claude-code"],
      subscriptions: ["api"],
    },
  ];
  return base.sort((a, b) => b.total_tokens - a.total_tokens);
}

export const DEMO_COMMUNITY: CommunityUsage = {
  tools: [
    { tool: "claude-code", model: null, tokens: 38_200_000, users: 5 },
    { tool: "codex", model: null, tokens: 9_100_000, users: 3 },
    { tool: "antigravity", model: null, tokens: 6_400_000, users: 2 },
    { tool: "grok", model: null, tokens: 3_000_000, users: 2 },
  ],
  models: [
    { tool: "claude-code", model: "claude-opus-5-5", tokens: 24_800_000, users: 4 },
    { tool: "claude-code", model: "claude-sonnet-5-5", tokens: 13_400_000, users: 5 },
    { tool: "codex", model: "gpt-5-codex", tokens: 9_100_000, users: 3 },
    { tool: "antigravity", model: "gemini-3-pro", tokens: 6_400_000, users: 2 },
    { tool: "grok", model: "grok-4.6", tokens: 3_000_000, users: 2 },
  ],
};

/** Demo titles: whoever leads each range of the demo leaderboard; "alex" is the demo user. */
export function buildDemoLords(myTitle: LordTitle | null): Lord[] {
  const ranges: Array<[LordTitle, TimeframeDays]> = [
    ["day", 1],
    ["week", 7],
    ["month", 30],
    ["tokens", null],
  ];
  return ranges.map(([title, days]) => {
    const top = buildDemoLeaderboard(days)[0];
    const mine = top.user_id === "demo-me";
    return {
      title,
      user_id: top.user_id,
      username: top.username,
      total_tokens: top.total_tokens,
      equipped: mine ? myTitle === title : title === "tokens",
    };
  });
}
