export type CommunityItem = { tool: string; model: string | null; tokens: number; users: number };
export type CommunityUsage = { tools: CommunityItem[]; models: CommunityItem[] };

/** Rows of get_community_usage: one per tool and one per tool+model. Anything malformed is dropped, the biggest comes first. */
export function parseCommunity(data: unknown): CommunityUsage {
  const out: CommunityUsage = { tools: [], models: [] };
  if (!Array.isArray(data)) return out;
  for (const r of data) {
    if (!r || typeof r !== "object") continue;
    const { kind, tool, model, total_tokens, users } = r as Record<string, unknown>;
    const tokens = Number(total_tokens);
    const people = Number(users);
    if (typeof tool !== "string" || !Number.isFinite(tokens) || tokens <= 0 || !Number.isFinite(people)) continue;
    if (kind === "tool") out.tools.push({ tool, model: null, tokens, users: people });
    else if (kind === "model" && typeof model === "string") out.models.push({ tool, model, tokens, users: people });
  }
  out.tools.sort((a, b) => b.tokens - a.tokens);
  out.models.sort((a, b) => b.tokens - a.tokens);
  return out;
}
