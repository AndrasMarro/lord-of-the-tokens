import { describe, expect, it } from "vitest";
import { parseFiles, type UsageRow } from "./parseLogs";

type NodeFs = {
  mkdtemp: (prefix: string) => Promise<string>;
  mkdir: (p: string, opts: { recursive: boolean }) => Promise<void>;
  writeFile: (p: string, data: string) => Promise<void>;
  rm: (p: string, opts: { recursive: boolean; force: boolean }) => Promise<void>;
};
type NodeOs = { tmpdir: () => string };
type NodePath = { join: (...parts: string[]) => string };
type NodeChildProcess = { execFileSync: (cmd: string, args: string[], opts: { encoding: "utf8" }) => string };

const dynImport = <T,>(spec: string): Promise<T> => import(/* @vite-ignore */ spec) as Promise<T>;

const rec = (o: object) => JSON.stringify(o);

const fakeFile = (relPath: string, text: string) =>
  ({ name: relPath.split("/").pop()!, webkitRelativePath: relPath, text: async () => text }) as unknown as File;

/**
 * Core project invariant (AGENTS.md):
 * web/src/parseLogs.ts (browser) and cli/src/parse.js (CLI) must emit identical rows
 * (including date, tool, model, input/output/cache tokens, and Europe/Zurich hours)
 * on the exact same logs across all four local log formats.
 */
describe("browser and CLI parser parity", () => {
  it("produces identical UsageRows and hourly counters across Claude Code, Antigravity, Codex, and Grok Build", async () => {
    const fs = await dynImport<NodeFs>("node:fs/promises");
    const os = await dynImport<NodeOs>("node:os");
    const path = await dynImport<NodePath>("node:path");
    const { execFileSync } = await dynImport<NodeChildProcess>("node:child_process");
    const cliParseUrl = new URL("../../cli/src/parse.js", import.meta.url).href;

    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-parity-"));
    try {
      // 1. Claude Code: streaming snapshot dedupe + UTC->Zurich rollover (23:30 UTC -> next day 00:30 CET)
      const claudeContent = [
        rec({
          type: "assistant",
          timestamp: "2026-12-02T08:00:00Z",
          requestId: "r1",
          message: { id: "m1", model: "claude-opus-5-5", usage: { input_tokens: 100, output_tokens: 40, cache_creation_input_tokens: 500, cache_read_input_tokens: 200 } },
        }),
        rec({
          type: "assistant",
          timestamp: "2026-12-02T08:00:01Z",
          requestId: "r1",
          message: { id: "m1", model: "claude-opus-5-5", usage: { input_tokens: 100, output_tokens: 90, cache_creation_input_tokens: 500, cache_read_input_tokens: 200 } },
        }),
        rec({
          type: "assistant",
          timestamp: "2026-12-02T23:30:00Z",
          requestId: "r2",
          message: { id: "m2", model: "claude-sonnet-5-5", usage: { input_tokens: 50, output_tokens: 25 } },
        }),
        rec({
          type: "assistant",
          timestamp: "2026-12-02T09:00:00Z",
          requestId: "r3",
          message: { id: "m3", model: "<synthetic>", usage: { input_tokens: 9999, output_tokens: 9999 } },
        }),
        "{broken json",
      ].join("\n");

      // 2. Antigravity: step_index dedupe + cold-cache resend (>=20k input, 0 cache read -> cache) + duplicate files ignored
      const agContent = [
        rec({ step_index: 1, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:00:00Z", model: "gemini-4-neon", input_tokens: 25000, output_tokens: 200, cache_read_tokens: 0 }),
        rec({ step_index: 1, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:00:01Z", model: "gemini-4-neon", input_tokens: 25000, output_tokens: 200, cache_read_tokens: 0 }),
        rec({ step_index: 2, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:05:00Z", model: "gemini-4-neon", input_tokens: 3000, output_tokens: 150, cache_read_tokens: 20000 }),
      ].join("\n");

      // 3. Codex: turn_context + cumulative total_token_usage deltas + cached_input_tokens split
      const codexContent = [
        rec({ type: "turn_context", payload: { model: "gpt-5-codex" } }),
        rec({
          timestamp: "2026-12-10T11:15:00Z",
          type: "event_msg",
          payload: {
            type: "token_count",
            info: { total_token_usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 20 } },
          },
        }),
        rec({
          timestamp: "2026-12-10T11:16:00Z",
          type: "event_msg",
          payload: {
            type: "token_count",
            info: { total_token_usage: { input_tokens: 260, cached_input_tokens: 100, output_tokens: 55 } },
          },
        }),
      ].join("\n");

      // 4. Grok Build: eventId dedupe + multi-model turn + cachedReadTokens split
      const grokTs = Date.UTC(2026, 11, 10, 14, 30) / 1000;
      const grokContent = [
        rec({
          timestamp: grokTs,
          method: "session/update",
          params: {
            update: {
              sessionUpdate: "turn_completed",
              usage: {
                inputTokens: 0,
                modelUsage: {
                  "grok-4.6": { inputTokens: 1200, outputTokens: 80, cachedReadTokens: 900, cacheCreationTokens: 0 },
                  "grok-4.6-build": { inputTokens: 400, outputTokens: 30, cachedReadTokens: 0 },
                },
              },
            },
            _meta: { eventId: "evt-1" },
          },
        }),
        rec({
          timestamp: grokTs,
          method: "session/update",
          params: {
            update: {
              sessionUpdate: "turn_completed",
              usage: { inputTokens: 0, modelUsage: { "grok-4.6": { inputTokens: 1200, outputTokens: 80, cachedReadTokens: 900 } } },
            },
            _meta: { eventId: "evt-1" },
          },
        }),
      ].join("\n");

      const claudeRoot = path.join(tmp, "claude", "projects");
      const agRoot = path.join(tmp, "ag", "brain");
      const codexRoot = path.join(tmp, "codex", "sessions");
      const grokRoot = path.join(tmp, "grok", "sessions");

      await fs.mkdir(path.join(claudeRoot, "proj-a"), { recursive: true });
      await fs.writeFile(path.join(claudeRoot, "proj-a", "session.jsonl"), claudeContent);

      const agLogsDir = path.join(agRoot, "conv-1", ".system_generated", "logs");
      await fs.mkdir(path.join(agLogsDir, "chunks", "transcript"), { recursive: true });
      await fs.writeFile(path.join(agLogsDir, "transcript.jsonl"), agContent);
      await fs.writeFile(path.join(agLogsDir, "transcript_full.jsonl"), agContent);
      await fs.writeFile(path.join(agLogsDir, "chunks", "transcript", "00000000.jsonl"), agContent);

      await fs.mkdir(path.join(codexRoot, "2026", "12", "10"), { recursive: true });
      await fs.writeFile(path.join(codexRoot, "2026", "12", "10", "rollout.jsonl"), codexContent);

      await fs.mkdir(path.join(grokRoot, "proj", "s1"), { recursive: true });
      await fs.writeFile(path.join(grokRoot, "proj", "s1", "updates.jsonl"), grokContent);

      const cliScript = `
        import { parseAllLogs } from ${JSON.stringify(cliParseUrl)};
        const rows = await parseAllLogs(${JSON.stringify({ claudeRoot, antigravityRoot: agRoot, codexRoot, grokRoot })});
        process.stdout.write(JSON.stringify(rows));
      `;
      const cliRows = JSON.parse(
        execFileSync("node", ["--input-type=module", "-e", cliScript], { encoding: "utf8" }),
      ) as UsageRow[];
      const webRows = await parseFiles([
        fakeFile("projects/proj-a/session.jsonl", claudeContent),
        fakeFile("brain/conv-1/.system_generated/logs/transcript.jsonl", agContent),
        fakeFile("brain/conv-1/.system_generated/logs/transcript_full.jsonl", agContent),
        fakeFile("brain/conv-1/.system_generated/logs/chunks/transcript/00000000.jsonl", agContent),
        fakeFile("sessions/2026/12/10/rollout.jsonl", codexContent),
        fakeFile("sessions/proj/s1/updates.jsonl", grokContent),
      ]);

      expect(cliRows.length).toBe(6);
      expect(webRows).toEqual(cliRows);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  it("ignores Antigravity chunks/transcript.jsonl identically in both CLI and browser", async () => {
    const fs = await dynImport<NodeFs>("node:fs/promises");
    const os = await dynImport<NodeOs>("node:os");
    const path = await dynImport<NodePath>("node:path");
    const { execFileSync } = await dynImport<NodeChildProcess>("node:child_process");
    const cliParseUrl = new URL("../../cli/src/parse.js", import.meta.url).href;

    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lott-parity-ag-"));
    try {
      const agContent = rec({
        step_index: 1,
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-15T12:00:00Z",
        model: "gemini-3.5-pro",
        input_tokens: 1000,
        output_tokens: 500,
        cache_read_tokens: 100,
      });

      const convLogs = path.join(tmp, "conv-1", ".system_generated", "logs");
      await fs.mkdir(path.join(convLogs, "chunks", "nested"), { recursive: true });
      await fs.writeFile(path.join(convLogs, "transcript.jsonl"), agContent);
      await fs.writeFile(path.join(convLogs, "chunks", "transcript.jsonl"), agContent);
      await fs.writeFile(path.join(convLogs, "chunks", "nested", "transcript.jsonl"), agContent);

      const cliScript = `
        import { parseAntigravityLogs } from ${JSON.stringify(cliParseUrl)};
        const rows = await parseAntigravityLogs(${JSON.stringify(tmp)});
        process.stdout.write(JSON.stringify(rows));
      `;
      const cliRows = JSON.parse(
        execFileSync("node", ["--input-type=module", "-e", cliScript], { encoding: "utf8" }),
      ) as UsageRow[];
      const webRows = await parseFiles([
        fakeFile("brain/conv-1/.system_generated/logs/transcript.jsonl", agContent),
        fakeFile("brain/conv-1/.system_generated/logs/chunks/transcript.jsonl", agContent),
        fakeFile("brain/conv-1/.system_generated/logs/chunks/nested/transcript.jsonl", agContent),
      ]);

      expect(cliRows).toHaveLength(1);
      expect(cliRows[0].input_tokens).toBe(1000);
      expect(cliRows[0].output_tokens).toBe(500);
      expect(cliRows[0].cache_tokens).toBe(100);
      expect(webRows).toEqual(cliRows);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
