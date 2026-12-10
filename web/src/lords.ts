/** "Lord of the Day / Week / Month / Tokens": the first place of a leaderboard range (see get_lords in the DB). */
export type LordTitle = "day" | "week" | "month" | "tokens";

export const LORD_TITLES: readonly LordTitle[] = ["day", "week", "month", "tokens"];

/** Highest title first: this is the order they are shown in, left to right. */
export const LORD_RANK: readonly LordTitle[] = ["tokens", "month", "week", "day"];

export type Lord = {
  title: LordTitle;
  user_id: string;
  username: string | null;
  total_tokens: number;
  /** The holder chose to show this title next to their name. */
  equipped: boolean;
};

/** Reads the get_lords answer; unknown titles and malformed rows are dropped. */
export function parseLords(data: unknown): Lord[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const r = row as Partial<Record<keyof Lord, unknown>> | null;
    if (!r || !LORD_TITLES.includes(r.title as LordTitle) || typeof r.user_id !== "string") return [];
    return [
      {
        title: r.title as LordTitle,
        user_id: r.user_id,
        username: typeof r.username === "string" ? r.username : null,
        total_tokens: Number(r.total_tokens) || 0,
        equipped: r.equipped === true,
      },
    ];
  });
}

/** The title this user shows next to their name, if they hold it. */
export function equippedTitle(lords: Lord[], userId: string): LordTitle | null {
  return lords.find((l) => l.user_id === userId && l.equipped)?.title ?? null;
}

/** Every title this user holds right now, the highest first. */
export function titlesOf(lords: Lord[], userId: string): Lord[] {
  return lords.filter((l) => l.user_id === userId).sort((a, b) => LORD_RANK.indexOf(a.title) - LORD_RANK.indexOf(b.title));
}
