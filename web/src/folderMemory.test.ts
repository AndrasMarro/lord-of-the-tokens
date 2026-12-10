import { describe, expect, it } from "vitest";
import { filesOf, type Dir } from "./folderMemory";
import { parseFiles } from "./parseLogs";

// A tiny stand-in for the browser's directory handles.
const file = (name: string, text: string) => ({ kind: "file", name, getFile: async () => ({ name, text: async () => text }) as unknown as File });
const dir = (name: string, entries: unknown[]) => ({ kind: "directory", name, values: async function* () { yield* entries; } });

describe("filesOf (remembered folder)", () => {
  const step = JSON.stringify({ step_index: 1, type: "PLANNER_RESPONSE", status: "DONE", created_at: "2026-12-10T10:00:02Z", model: "gemini-4-neon", input_tokens: 12, output_tokens: 8, cache_read_tokens: 40 });

  it("walks the tree and keeps only usage logs, with the path a folder input would give", async () => {
    const brain = dir("brain", [
      dir("conv-1", [dir(".system_generated", [dir("logs", [file("transcript.jsonl", step), file("transcript_full.jsonl", step), dir("chunks", [file("0.jsonl", step)])])])]),
      file("notes.txt", "x"),
    ]);
    const files = await filesOf(brain as unknown as Dir);
    expect(files.map((f) => (f as File & { webkitRelativePath: string }).webkitRelativePath)).toEqual([
      "brain/conv-1/.system_generated/logs/transcript.jsonl",
    ]);
    // ...and the parser reads them like files from the folder input
    const rows = await parseFiles(files);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tool: "antigravity", input_tokens: 12, output_tokens: 8, cache_tokens: 40 });
  });
});
