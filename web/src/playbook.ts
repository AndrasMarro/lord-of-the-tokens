import type { Lang } from "./i18n";

/**
 * Playbook v1, browser-only Advisor wizard, routing snippet (R0/R1), and router guide (R3).
 * No prompts ever leave the browser; no custom proxy/router (R4) is built.
 * Every entry carries a source URL and check date (PLAYBOOK_CHECKED).
 */
export const PLAYBOOK_CHECKED = "2026-12-16";
export const STALE_DAYS = 90;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** True when `checked` is more than `maxDays` days before `today` (both ISO YYYY-MM-DD). */
export function isStale(checked: string, today: string, maxDays = STALE_DAYS): boolean {
  if (!ISO_DAY.test(checked) || !ISO_DAY.test(today)) return false;
  const c = Date.parse(`${checked}T00:00:00Z`);
  const t = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(c) || Number.isNaN(t)) return false;
  return (t - c) / 86_400_000 > maxDays;
}

export type TaskKind =
  | "code-feature"
  | "bugfix"
  | "refactor-bulk"
  | "research"
  | "images-bulk"
  | "text-bulk"
  | "video"
  | "three-d"
  | "ui-design"
  | "database"
  | "documents"
  | "sensitive";

export type PrivacyLevel = "normal" | "sensitive";
export type UrgencyLevel = "now" | "batch";
export type HardwareLevel = "cloud" | "local-gpu";
export type QualityLevel = "balanced" | "max";

export type WizardInput = {
  task: TaskKind;
  privacy: PrivacyLevel;
  urgency: UrgencyLevel;
  hardware: HardwareLevel;
  quality: QualityLevel;
};

export type ModelClass = "small" | "mid" | "large" | "local" | "specialist";

export type PlaybookEntry = {
  id: TaskKind;
  modelClass: ModelClass;
  tools: readonly string[];
  link: string;
  checked: string;
};

export const PLAYBOOK: readonly PlaybookEntry[] = [
  { id: "code-feature", modelClass: "mid", tools: ["superpowers:writing-plans", "Sonnet-class"], link: "https://code.claude.com/docs/en/costs", checked: PLAYBOOK_CHECKED },
  { id: "bugfix", modelClass: "large", tools: ["superpowers:systematic-debugging", "Opus-class"], link: "https://code.claude.com/docs/en/costs", checked: PLAYBOOK_CHECKED },
  { id: "refactor-bulk", modelClass: "small", tools: ["Script / Codemod", "Linter", "Haiku-class"], link: "https://code.claude.com/docs/en/costs", checked: PLAYBOOK_CHECKED },
  { id: "research", modelClass: "mid", tools: ["Parallel sub-agents (small)", "Mid-tier synthesis"], link: "https://code.claude.com/docs/en/costs", checked: PLAYBOOK_CHECKED },
  { id: "images-bulk", modelClass: "local", tools: ["Ollama", "LM Studio"], link: "https://github.com/ollama/ollama", checked: PLAYBOOK_CHECKED },
  { id: "text-bulk", modelClass: "small", tools: ["Anthropic Batch API (50% off)", "Ollama"], link: "https://platform.claude.com/docs/en/about-claude/pricing", checked: PLAYBOOK_CHECKED },
  { id: "video", modelClass: "specialist", tools: ["Higgsfield MCP"], link: "https://www.higgsfieldmcp.com", checked: PLAYBOOK_CHECKED },
  { id: "three-d", modelClass: "specialist", tools: ["Blender MCP"], link: "https://github.com/ahujasid/mcp-for-blender", checked: PLAYBOOK_CHECKED },
  { id: "ui-design", modelClass: "specialist", tools: ["Figma MCP", "impeccable"], link: "https://github.com/figma/mcp-server-guide", checked: PLAYBOOK_CHECKED },
  { id: "database", modelClass: "mid", tools: ["Supabase MCP", "Rollback tests"], link: "https://github.com/supabase/mcp", checked: PLAYBOOK_CHECKED },
  { id: "documents", modelClass: "mid", tools: ["docx / xlsx / pptx skills"], link: "https://github.com/anthropics/skills", checked: PLAYBOOK_CHECKED },
  { id: "sensitive", modelClass: "local", tools: ["Ollama", "LM Studio", "EU data residency"], link: "https://github.com/ollama/ollama", checked: PLAYBOOK_CHECKED },
];

export type AdvisorFlag = "prefer-local" | "use-batch" | "verify-quality" | "check-hardware";

export function advise(input: WizardInput): { entry: PlaybookEntry; flags: AdvisorFlag[] } {
  const entry = PLAYBOOK.find((e) => e.id === input.task) ?? PLAYBOOK[0];
  const flags: AdvisorFlag[] = [];

  if (
    input.privacy === "sensitive" ||
    (input.hardware === "local-gpu" && (input.task === "images-bulk" || input.task === "text-bulk"))
  ) {
    flags.push("prefer-local");
  }
  if (input.urgency === "batch" && input.privacy !== "sensitive") {
    flags.push("use-batch");
  }
  if (input.quality === "max") {
    flags.push("verify-quality");
  }
  if ((entry.modelClass === "local" || input.privacy === "sensitive") && input.hardware === "cloud") {
    flags.push("check-hardware");
  }
  return { entry, flags };
}

/**
 * Generates a self-contained prompt the user can paste into their own AI.
 * Nothing is transmitted by Lord of the Tokens.
 */
export function buildCopyPrompt(input: WizardInput, lang: Lang, taskLabel: string): string {
  if (lang === "de") {
    return [
      `Analysiere mein Vorhaben nach diesem Schema und schlage den günstigsten Weg ohne Qualitätsverlust vor:`,
      `- Aufgabe: ${taskLabel}`,
      `- Datenschutz: ${input.privacy === "sensitive" ? "sensible Daten (möglichst lokal)" : "normal"}`,
      `- Zeitdruck: ${input.urgency === "batch" ? "nicht eilig (Batch möglich)" : "sofort"}`,
      `- Hardware: ${input.hardware === "local-gpu" ? "lokale GPU / ausreichend RAM vorhanden" : "nur Cloud / Standard-Rechner"}`,
      `- Qualitätsanspruch: ${input.quality === "max" ? "maximal (Erst-Ergebnis prüfen)" : "ausgewogen"}`,
      `Nenne: (1) passende Modellklasse je Teilschritt, (2) ob ein Skript, Skill oder MCP-Werkzeug Textarbeit ersetzt, (3) typische Grenzen und wie ich an 10-20 Beispielen vorab teste.`,
    ].join("\n");
  }
  return [
    `Analyse my task using this checklist and suggest the most token-efficient path without hurting quality:`,
    `- Task: ${taskLabel}`,
    `- Privacy: ${input.privacy === "sensitive" ? "sensitive data (prefer local)" : "normal"}`,
    `- Urgency: ${input.urgency === "batch" ? "not urgent (batch eligible)" : "interactive / now"}`,
    `- Hardware: ${input.hardware === "local-gpu" ? "local GPU / sufficient RAM available" : "cloud only / standard laptop"}`,
    `- Quality bar: ${input.quality === "max" ? "maximum (verify carefully)" : "balanced"}`,
    `Return: (1) the smallest sufficient model class per step, (2) whether a script, skill or MCP tool replaces raw text generation, and (3) key caveats plus how to test on 10-20 samples first.`,
  ].join("\n");
}

export const ROUTING_SNIPPET: Record<Lang, string> = {
  de: `## Modell-Routing (R0)\n- Planen & schwere Fehler: großes Modell (z. B. Opus-Klasse)\n- Alltag & neue Funktionen: mittleres Modell (z. B. Sonnet-Klasse)\n- Suchen, Zusammenfassen, einfache Hilfs-Agenten: kleines Modell (z. B. Haiku-Klasse)\n- Massenarbeit ohne Zeitdruck: Batch-API (50 % Rabatt) oder lokal (Ollama)\n- Deterministisches (Umbenennen, Format, Tests): Skript oder Hook statt Prompt`,
  en: `## Model Routing (R0)\n- Planning & hard debugging: large model (e.g. Opus tier)\n- Day-to-day features: mid-tier model (e.g. Sonnet tier)\n- Search, summaries, helper sub-agents: small model (e.g. Haiku tier)\n- Non-urgent bulk work: Batch API (50% off) or local model (Ollama)\n- Deterministic steps (renames, formatting, tests): script or hook instead of prompts`,
};

export const CONFIG_TEMPLATES: readonly { id: string; code: string }[] = [
  { id: "subagent", code: "---\nname: explorer\ndescription: Read-only codebase search\nmodel: haiku\n---" },
  { id: "context", code: "/context\n/mcp\n/effort low" },
];

export const ROUTER_GUIDES: readonly { id: "litellm" | "openrouter"; link: string; checked: string }[] = [
  { id: "litellm", link: "https://docs.litellm.ai/docs/proxy/auto_routing", checked: PLAYBOOK_CHECKED },
  { id: "openrouter", link: "https://openrouter.ai/docs/quickstart", checked: PLAYBOOK_CHECKED },
];
