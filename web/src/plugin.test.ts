/// <reference path="../../plugin/lott/hooks/claude-code.d.ts" />
import { describe, expect, it, vi } from "vitest";
import { register } from "../../plugin/lott/hooks/register";

describe("Claude Code desktop plugin (plugin/lott/hooks/register.ts)", () => {
  it("registers /lott command, refreshes status line on start, and handles /lott output", async () => {
    const handlers: Record<string, (...args: unknown[]) => unknown> = {};
    const statusCalls: Array<string | undefined> = [];
    const toasts: string[] = [];
    const commands: Array<{ name: string; description: string }> = [];
    const intervals: Array<{ ms: number; fn: () => void }> = [];

    const on = (event: string, arg2: unknown, arg3?: unknown) => {
      handlers[event] = (typeof arg2 === "function" ? arg2 : arg3) as (...args: unknown[]) => unknown;
    };

    register(on as Parameters<typeof register>[0]);

    const run = vi.fn(async (cmd: string[]) => {
      if (cmd.includes("brief")) return { exitCode: 0, stdout: "5 h 42% · heute 12k\n" };
      if (cmd.includes("daily")) return { exitCode: 0, stdout: "Heute: 12.000\n" };
      if (cmd.includes("limits")) return { exitCode: 0, stdout: "Claude Code 42%\n" };
      return { exitCode: 1, stdout: "" };
    });

    const engine = {
      env: { get: async (k: string) => (k === "HOME" ? "/tmp/test-home" : undefined) },
      process: { run },
      ui: {
        status: (s: string | undefined) => statusCalls.push(s),
        toast: (s: string) => toasts.push(s),
      },
      command: { register: async (c: { name: string; description: string }) => commands.push(c) },
      clock: { every: (ms: number, fn: () => void) => intervals.push({ ms, fn }) },
    };

    const next = vi.fn(async () => "started");
    const res = await handlers["session.start"](engine, {}, next);
    expect(res).toBe("started");
    expect(commands[0]?.name).toBe("lott");
    expect(intervals).toHaveLength(1);

    await vi.waitFor(() => {
      expect(statusCalls).toContain("Lott · 5 h 42% · heute 12k");
    });
    expect(toasts).toEqual(["Lott · 5 h 42% · heute 12k"]);

    const cmdOut = (await handlers["command.run"](engine)) as { text: string };
    expect(cmdOut.text).toContain("Heute: 12.000");
    expect(cmdOut.text).toContain("Claude Code 42%");
  });
});
