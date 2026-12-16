export type UsageTool = "claude-code" | "antigravity" | "codex" | "grok" | "perplexity";

export const TOOL_LABELS: Record<string, string>;
export const TOOL_IDS: UsageTool[];
export const TOOL_ANSI_COLORS: Record<string, string>;
export function toolLabel(tool: string): string;
export function canonModel(model: string): string;
