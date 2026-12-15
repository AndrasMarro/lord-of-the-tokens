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
      .map((name) => [name, fs.readFileSync(path.join(srcDir, name), "utf8")])
  );
  return `"use strict";
// GENERATED from cli/src by cli/scripts/build-setup.js. Do not edit by hand.
// Usage: curl -fsSL <site>/setup.js | node - --url <supabase-url> --key <anon-key> --token <token>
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

// Launcher, so a terminal can run "lott daily": a small script next to lott.mjs, and a copy in ~/.local/bin when that
// folder is already on PATH. PATH itself is never changed.
let launcherHint = "";
if (process.platform === "win32") {
  fs.writeFileSync(path.join(lottDir, "lott.cmd"), '@echo off\\r\\nnode "%~dp0lott.mjs" %*\\r\\n', "utf8");
  launcherHint = "Tipp: Fuege den Ordner " + lottDir + " zum PATH hinzu, dann geht der Befehl: lott daily";
} else {
  const script = "#!/bin/sh\\nexec node '" + entry.replace(/'/g, "'\\\\''") + "' \\"$@\\"\\n";
  const own = (file) => !fs.existsSync(file) || fs.readFileSync(file, "utf8").includes("lott.mjs");
  const binDir = path.join(os.homedir(), ".local", "bin");
  const targets = [path.join(lottDir, "lott")];
  if (fs.existsSync(binDir) && (process.env.PATH || "").split(path.delimiter).includes(binDir)) targets.push(path.join(binDir, "lott"));
  const written = targets.filter((file) => own(file));
  for (const file of written) fs.writeFileSync(file, script, { encoding: "utf8", mode: 0o755 });
  launcherHint = written.length > 1
    ? "Befehl bereit: lott daily"
    : "Tipp: Fuer den Befehl lott einmal ausfuehren: echo 'export PATH=\\"$HOME/.config/lott:$PATH\\"' >> ~/.bashrc  (zsh: ~/.zshrc)";
}

try {
  execFileSync(process.execPath, [entry, "setup", ...process.argv.slice(2)], { stdio: "inherit" });
} catch (err) {
  process.exit(typeof err.status === "number" ? err.status : 1);
}
if (launcherHint) console.log(launcherHint);
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(setupPath, renderSetup(), "utf8");
  console.log(`wrote ${setupPath}`);
}
