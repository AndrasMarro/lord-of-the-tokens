// Generates web/public/setup.js from cli/src, so the installed CLI is the tested CLI.
// Run: npm run build:setup (test/setup.test.js fails if the output is stale).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cliDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(cliDir, "src");
export const setupPath = path.join(cliDir, "..", "web", "public", "setup.js");

export function renderSetup() {
  const files = Object.fromEntries(
    fs
      .readdirSync(srcDir)
      .filter((name) => name.endsWith(".js"))
      .sort()
      .map((name) => [name, fs.readFileSync(path.join(srcDir, name), "utf8").replace(/\r\n/g, "\n")])
  );
  return `"use strict";
// GENERATED from cli/src by cli/scripts/build-setup.js. Do not edit by hand.
// Usage: curl -fsSL <site>/setup.js | LOTT_TOKEN=<token> node - --url <supabase-url> --key <anon-key>
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const FILES = ${JSON.stringify(files, null, 2)};

const lottDir = path.join(os.homedir(), ".config", "lott");
const libDir = path.join(lottDir, "lib");
fs.mkdirSync(libDir, { recursive: true, mode: 0o700 });
for (const [name, source] of Object.entries(FILES)) {
  fs.writeFileSync(path.join(libDir, name), source, { encoding: "utf8", mode: 0o600 });
}
fs.writeFileSync(path.join(libDir, "package.json"), '{ "type": "module" }\\n', "utf8");

// Stable entry point: existing hooks, launchd and cron entries point at lott.mjs.
const entry = path.join(lottDir, "lott.mjs");
fs.writeFileSync(entry, 'import "./lib/index.js";\\n', { encoding: "utf8", mode: 0o700 });
fs.chmodSync(entry, 0o700);

try {
  execFileSync(process.execPath, [entry, "setup", ...process.argv.slice(2)], { stdio: "inherit" });
} catch (err) {
  process.exit(typeof err.status === "number" ? err.status : 1);
}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(setupPath, renderSetup(), "utf8");
  console.log(`wrote ${setupPath}`);
}
