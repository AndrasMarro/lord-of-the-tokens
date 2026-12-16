import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CRON_MARKER, hookCommand, installHook, installScheduler, mergeCrontab, renderLaunchdPlist } from "../src/init.js";

const testCommand = "node /abs/path/cli/src/index.js sync --quiet";

test("creates settings file with only a SessionEnd hook", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-init-"));
  const settingsPath = path.join(tmpDir, ".claude", "settings.json");

  try {
    const status = await installHook(settingsPath, testCommand);
    assert.equal(status, "added");

    const parsed = JSON.parse(await fs.readFile(settingsPath, "utf8"));
    assert.deepEqual(parsed, {
      hooks: {
        SessionEnd: [{ hooks: [{ type: "command", command: testCommand }] }],
      },
    });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("preserves existing keys and other hooks", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-init-"));
  const settingsPath = path.join(tmpDir, "settings.json");
  const initial = {
    theme: "dark",
    hooks: {
      SessionEnd: [{ hooks: [{ type: "command", command: "echo hi" }] }],
    },
  };

  try {
    await fs.writeFile(settingsPath, JSON.stringify(initial, null, 2), "utf8");
    const status = await installHook(settingsPath, testCommand);
    assert.equal(status, "added");

    const parsed = JSON.parse(await fs.readFile(settingsPath, "utf8"));
    assert.equal(parsed.theme, "dark");
    assert.equal(parsed.hooks.Stop, undefined);
    assert.equal(parsed.hooks.SessionEnd.length, 2);
    assert.deepEqual(parsed.hooks.SessionEnd[0], initial.hooks.SessionEnd[0]);
    assert.deepEqual(parsed.hooks.SessionEnd[1], {
      hooks: [{ type: "command", command: testCommand }],
    });

    const backup = await fs.readFile(`${settingsPath}.bak`, "utf8");
    assert.deepEqual(JSON.parse(backup), initial);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("is idempotent", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-init-"));
  const settingsPath = path.join(tmpDir, "settings.json");

  try {
    assert.equal(await installHook(settingsPath, testCommand), "added");
    const firstContent = await fs.readFile(settingsPath, "utf8");

    assert.equal(await installHook(settingsPath, testCommand), "exists");
    const secondContent = await fs.readFile(settingsPath, "utf8");
    assert.equal(secondContent, firstContent);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("refuses to overwrite invalid json", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-init-"));
  const settingsPath = path.join(tmpDir, "settings.json");
  const broken = "{not valid json";

  try {
    await fs.writeFile(settingsPath, broken, "utf8");
    await assert.rejects(() => installHook(settingsPath, testCommand));

    const after = await fs.readFile(settingsPath, "utf8");
    assert.equal(after, broken);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("removes our legacy Stop hook but keeps other Stop hooks", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "lott-init-"));
  const settingsPath = path.join(tmpDir, "settings.json");
  const ours = { hooks: [{ type: "command", command: testCommand }] };
  const theirs = { hooks: [{ type: "command", command: "echo bye" }] };

  try {
    await fs.writeFile(
      settingsPath,
      JSON.stringify({ hooks: { Stop: [ours, theirs], SessionEnd: [ours] } }),
      "utf8"
    );
    assert.equal(await installHook(settingsPath, testCommand), "added");
    const parsed = JSON.parse(await fs.readFile(settingsPath, "utf8"));
    assert.deepEqual(parsed.hooks, { Stop: [theirs], SessionEnd: [ours] });

    await fs.writeFile(settingsPath, JSON.stringify({ hooks: { Stop: [ours] } }), "utf8");
    await installHook(settingsPath, testCommand);
    const second = JSON.parse(await fs.readFile(settingsPath, "utf8"));
    assert.deepEqual(second.hooks, { SessionEnd: [ours] });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("hookCommand quotes paths with spaces and quotes for sh", () => {
  assert.equal(hookCommand("/a/b/lott.mjs", "linux"), "node /a/b/lott.mjs sync --quiet");
  assert.equal(
    hookCommand("/Users/me/My Projects/lott.mjs", "linux"),
    "node '/Users/me/My Projects/lott.mjs' sync --quiet"
  );
  assert.equal(hookCommand("/tmp/it's/x.mjs", "linux"), "node '/tmp/it'\\''s/x.mjs' sync --quiet");
});

test("hookCommand on Windows uses double quotes and forward slashes, which cmd, PowerShell and Git Bash all accept", () => {
  assert.equal(
    hookCommand("C:\\Users\\Max Muster\\.config\\lott\\lott.mjs", "win32"),
    'node "C:/Users/Max Muster/.config/lott/lott.mjs" sync --quiet'
  );
  assert.equal(hookCommand("C:\\lott.mjs", "win32"), 'node "C:/lott.mjs" sync --quiet');
});

test("hookCommand on Windows rejects shell metacharacters that expand inside double quotes", () => {
  for (const bad of ['C:\\Users\\a"b\\lott.mjs', "C:\\Users\\$(calc)\\lott.mjs", "C:\\Users\\`id`\\lott.mjs", "C:\\Users\\%TEMP%\\lott.mjs", "C:\\Users\\a\nb\\lott.mjs"]) {
    assert.throws(() => hookCommand(bad, "win32"), /unsafe/i);
  }
});

test("on Windows the scheduler explains that nothing is scheduled", async () => {
  const real = process.platform;
  Object.defineProperty(process, "platform", { value: "win32" });
  try {
    assert.match(await installScheduler("C:\\lott.mjs"), /kein Zeitplan/);
  } finally {
    Object.defineProperty(process, "platform", { value: real });
  }
});

test("renderLaunchdPlist escapes XML characters and sets 60s StartInterval + RunAtLoad", () => {
  const xml = renderLaunchdPlist("/opt/node&co/bin/node", "/Users/a<b\"c/lott.mjs");
  assert.match(xml, /<string>com\.lordofthetokens\.sync<\/string>/);
  assert.match(xml, /<string>\/opt\/node&amp;co\/bin\/node<\/string>/);
  assert.match(xml, /<string>\/Users\/a&lt;b&quot;c\/lott\.mjs<\/string>/);
  assert.match(xml, /<key>StartInterval<\/key>\s*<integer>60<\/integer>/);
  assert.match(xml, /<key>RunAtLoad<\/key>\s*<true\/>/);
});

test("mergeCrontab preserves unrelated jobs, quotes paths with spaces, and replaces old marker idempotently", () => {
  const existing = `0 3 * * * /usr/bin/backup\n* * * * * /old/node /old/lott.mjs sync --quiet ${CRON_MARKER}\n`;
  const once = mergeCrontab(existing, "/usr/local/bin/node", "/home/max muster/.config/lott/lott.mjs");
  const lines = once.trim().split("\n");
  assert.equal(lines.length, 2);
  assert.equal(lines[0], "0 3 * * * /usr/bin/backup");
  assert.equal(
    lines[1],
    `* * * * * /usr/local/bin/node '/home/max muster/.config/lott/lott.mjs' sync --quiet ${CRON_MARKER}`
  );
  // Running again produces the exact same crontab
  const twice = mergeCrontab(once, "/usr/local/bin/node", "/home/max muster/.config/lott/lott.mjs");
  assert.equal(twice, once);
});
