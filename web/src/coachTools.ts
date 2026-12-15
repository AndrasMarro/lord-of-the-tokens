/**
 * Extensions the Coach points to: skills/plugins and MCP servers. The texts are in i18n.ts (coach.tools). A general pick,
 * not a ranking. Each entry was checked against the project's own page on 2026-12-15 (README, install line). The
 * token note is only set where the project itself names a measurement or says how it saves context.
 */
export type CoachTool = {
  id: string;
  kind: "skill" | "mcp";
  link: string;
  /** Lines to type into Claude Code or a terminal, as the project documents them. */
  install: string[];
  /** The project (or the Claude Code docs) say something about tokens or context for it. */
  tokenNote?: boolean;
};

export const COACH_TOOLS: readonly CoachTool[] = [
  {
    id: "ponytail",
    kind: "skill",
    link: "https://github.com/DietrichGebert/ponytail",
    install: ["/plugin marketplace add DietrichGebert/ponytail", "/plugin install ponytail@ponytail"],
    tokenNote: true,
  },
  {
    id: "superpowers",
    kind: "skill",
    link: "https://github.com/obra/superpowers",
    install: ["/plugin install superpowers@claude-plugins-official"],
  },
  {
    id: "impeccable",
    kind: "skill",
    link: "https://github.com/pbakaus/impeccable",
    install: ["/plugin marketplace add pbakaus/impeccable"],
  },
  {
    id: "anthropicSkills",
    kind: "skill",
    link: "https://github.com/anthropics/skills",
    install: ["/plugin marketplace add anthropics/skills", "/plugin install document-skills@anthropic-agent-skills"],
  },
  {
    id: "context7",
    kind: "mcp",
    link: "https://github.com/upstash/context7",
    install: ["npx ctx7 setup --claude"],
  },
  {
    id: "github",
    kind: "mcp",
    link: "https://github.com/github/github-mcp-server",
    install: [],
    tokenNote: true,
  },
  {
    id: "playwright",
    kind: "mcp",
    link: "https://github.com/microsoft/playwright-mcp",
    install: ["claude mcp add playwright npx @playwright/mcp@latest"],
    tokenNote: true,
  },
  {
    id: "supabase",
    kind: "mcp",
    link: "https://github.com/supabase/mcp",
    install: ["claude mcp add --transport http supabase https://mcp.supabase.com/mcp"],
  },
];
