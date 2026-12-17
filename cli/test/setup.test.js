import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderSetup } from "../scripts/build-setup.js";
import { hookCommand } from "../src/init.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const setupPath = path.join(__dirname, "..", "..", "web", "public", "setup.js");
const fixtureRoot = path.join(__dirname, "fixtures", "projects");

test("web/public/setup.js is up to date with cli/src and shared/ (run: npm run build:setup)", async () => {
  assert.equal((await fs.readFile(setupPath, "utf8")).replace(/\r\n/g, "\n"), renderSetup());
});

test("setup.js piped to node - installs lott.mjs (4 tools), 0600 config, and a SessionEnd hook, in a home with spaces", async () => {
  const tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), "lott setup "));
  const agDir = path.join(tmpHome, "ag-brain", "conv-1", ".system_generated", "logs");
  const codexDir = path.join(tmpHome, "codex-sessions", "2026", "12", "02");
  const grokDir = path.join(tmpHome, "grok-sessions", "proj", "s1");

  try {
    await fs.mkdir(agDir, { recursive: true });
    await fs.writeFile(
      path.join(agDir, "transcript.jsonl"),
      JSON.stringify({
        step_index: 0,
        type: "PLANNER_RESPONSE",
        status: "DONE",
        created_at: "2026-12-02T12:00:00Z",
        model: "gemini-4-neon",
        input_tokens: 5,
        output_tokens: 6,
        cache_read_tokens: 7,
      })
    );

    await fs.mkdir(codexDir, { recursive: true });
    await fs.writeFile(
      path.join(codexDir, "rollout.jsonl"),
      [
        JSON.stringify({ type: "turn_context", payload: { model: "gpt-5-codex" } }),
        JSON.stringify({
          timestamp: "2026-12-02T14:00:00Z",
          type: "event_msg",
          payload: {
            type: "token_count",
            info: {
              last_token_usage: {
                input_tokens: 20,
                cached_input_tokens: 8,
                output_tokens: 3,
              },
            },
          },
        }),
      ].join("\n")
    );

    await fs.mkdir(grokDir, { recursive: true });
    await fs.writeFile(
      path.join(grokDir, "updates.jsonl"),
      JSON.stringify({
        timestamp: Date.UTC(2026, 11, 2, 15, 0) / 1000,
        method: "session/update",
        params: {
          update: {
            sessionUpdate: "turn_completed",
            usage: {
              inputTokens: 0,
              modelUsage: {
                "grok-4.6": { inputTokens: 100, outputTokens: 25, cachedReadTokens: 40, cacheCreationTokens: 0 },
              },
            },
          },
          _meta: { eventId: "grok-evt-1" },
        },
      })
    );

    const setupSource = await fs.readFile(setupPath, "utf8");
    const env = {
      ...process.env,
      HOME: tmpHome,
      USERPROFILE: tmpHome,
      LOTT_LOG_ROOT: fixtureRoot,
      LOTT_ANTIGRAVITY_ROOT: path.join(tmpHome, "ag-brain"),
      LOTT_CODEX_ROOT: path.join(tmpHome, "codex-sessions"),
      LOTT_GROK_ROOT: path.join(tmpHome, "grok-sessions"),
    };
    delete env.LOTT_CONFIG;

    const setupRes = spawnSync(
      process.execPath,
      [
        "-",
        "--url",
        "http://127.0.0.1:1",
        "--key",
        "anon-test",
        "--token",
        "tok-test",
        "--skip-sync",
      ],
      {
        input: setupSource,
        env,
        encoding: "utf8",
      }
    );
    assert.equal(setupRes.status, 0, setupRes.stderr);

    const cfgPath = path.join(tmpHome, ".config", "lott", "config.json");
    const scriptPath = path.join(tmpHome, ".config", "lott", "lott.mjs");
    const settingsPath = path.join(tmpHome, ".claude", "settings.json");

    const cfg = JSON.parse(await fs.readFile(cfgPath, "utf8"));
    assert.deepEqual(cfg, {
      url: "http://127.0.0.1:1",
      anonKey: "anon-test",
      token: "tok-test",
    });
    if (process.platform !== "win32") {
      const cfgStat = await fs.stat(cfgPath);
      assert.equal(cfgStat.mode & 0o777, 0o600);
    }

    const settings = JSON.parse(await fs.readFile(settingsPath, "utf8"));
    const expectedCmd = hookCommand(scriptPath);
    assert.equal(settings.hooks.Stop, undefined);
    assert.deepEqual(settings.hooks.SessionEnd, [
      { hooks: [{ type: "command", command: expectedCmd }] },
    ]);

    const reportRes = spawnSync(process.execPath, [scriptPath, "report"], {
      env,
      encoding: "utf8",
    });
    assert.equal(reportRes.status, 0, reportRes.stderr);
    // Format is covered by report.test.js; here: the installed CLI sees all four local tools.
    const dataRows = reportRes.stdout
      .split("\n")
      .filter((l) => /^\d{4}-\d{2}-\d{2}\s/.test(l))
      .map((l) => l.trim().split(/\s{2,}/));
    assert.deepEqual(dataRows, [
      ["2026-12-02", "Antigravity", "gemini-4-neon", "5", "6", "11", "7"],
      ["2026-12-02", "Claude Code", "claude-opus-5-5", "10", "20", "30", "150"],
      ["2026-12-02", "Codex", "gpt-5-codex", "12", "3", "15", "8"],
      ["2026-12-02", "Grok", "grok-4.6", "60", "25", "85", "40"],
      ["2026-12-03", "Claude Code", "claude-opus-5-5", "1", "2", "3", "0"],
    ]);

    const quietSyncRes = spawnSync(
      process.execPath,
      [scriptPath, "sync", "--quiet"],
      { env, encoding: "utf8" }
    );
    assert.equal(quietSyncRes.status, 0);
    assert.equal(quietSyncRes.stdout, "");
    assert.equal(quietSyncRes.stderr, "");

    // The hook command itself must run through the platform shell despite the space in the path;
    // the unreachable URL then leaves a line in last-error.log.
    const errLog = path.join(tmpHome, ".config", "lott", "last-error.log");
    await fs.rm(errLog, { force: true });
    const hookRes = spawnSync(expectedCmd, { shell: true, env, encoding: "utf8" });
    assert.equal(hookRes.status, 0, hookRes.stderr);
    assert.match(await fs.readFile(errLog, "utf8"), /Z .+\n$/);

    // setup.js also accepts LOTT_TOKEN from env without --token in argv.
    const envRes = spawnSync(
      process.execPath,
      ["-", "--url", "http://127.0.0.1:1", "--key", "anon-test", "--skip-sync"],
      { input: setupSource, env: { ...env, LOTT_TOKEN: "env-setup-tok", LOTT_SKIP_SCHEDULER: "1" }, encoding: "utf8" }
    );
    assert.equal(envRes.status, 0, envRes.stderr);
    const envCfg = JSON.parse(await fs.readFile(cfgPath, "utf8"));
    assert.equal(envCfg.token, "env-setup-tok");
  } finally {
    await fs.rm(tmpHome, { recursive: true, force: true });
  }
});
