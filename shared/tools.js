/** Single source of truth for known AI coding tools and canonical model naming across CLI and Web. */

export const TOOL_LABELS = {
  "claude-code": "Claude Code",
  antigravity: "Antigravity",
  codex: "Codex",
  grok: "Grok",
  perplexity: "Perplexity",
};

export const TOOL_IDS = Object.keys(TOOL_LABELS);

/** ANSI 256-color codes for CLI terminal output per tool. */
export const TOOL_ANSI_COLORS = {
  "claude-code": "38;5;208",
  codex: "38;5;41",
  antigravity: "38;5;75",
  grok: "38;5;250",
  perplexity: "38;5;44",
};

export function toolLabel(tool) {
  return TOOL_LABELS[tool] ?? tool;
}

/**
 * Canonical model spelling: "claude-opus-5.5" and "claude-opus-5-5" merge into one model.
 * Keep in step with `get_community_usage` (migration 0020+).
 */
export function canonModel(model) {
  return model.toLowerCase().replace(/[._\s]+/g, "-");
}
