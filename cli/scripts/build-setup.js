// Generates web/public/setup.js from cli/src, so the installed CLI is the tested CLI.
// Run: npm run build:setup (test/setup.test.js fails if the output is stale).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cliDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(cliDir, "src");
export const setupPath = path.join(cliDir, "..", "web", "public", "setup.js");
export const costSrcPath = path.join(cliDir, "..", "web", "src", "cost.ts");
export const cliCostPath = path.join(srcDir, "cost.js");

/**
 * Generates cli/src/cost.js from web/src/cost.ts so API list prices have one single source of truth
 * (Variante A in docs/code-roadmap.md). Keep Node 18/20+ ESM compatible without TypeScript syntax.
 */
export function renderCost() {
  const src = fs.readFileSync(costSrcPath, "utf8");
  const shareMatch = src.match(/export const CACHE_WRITE_SHARE = ([0-9.]+);/);
  if (!shareMatch) throw new Error("Could not extract CACHE_WRITE_SHARE from web/src/cost.ts");

  const pricesMarker = "export const PRICES: Rule[] = [";
  const pricesStart = src.indexOf(pricesMarker);
  if (pricesStart === -1) throw new Error("Could not find PRICES start in web/src/cost.ts");
  const bodyStart = pricesStart + pricesMarker.length;
  const pricesEnd = src.indexOf("\n];", bodyStart);
  if (pricesEnd === -1) throw new Error("Could not find PRICES end in web/src/cost.ts");
  const pricesBody = src.slice(bodyStart, pricesEnd);

  const normStart = src.indexOf("const norm = (m: string) =>");
  const normEnd = src.indexOf("\n\nexport function priceOf", normStart);
  if (normStart === -1 || normEnd === -1) throw new Error("Could not extract norm() from web/src/cost.ts");
  const normExpr = src.slice(normStart + "const norm = (m: string) =>".length, normEnd).trim();

  return `// GENERATED from web/src/cost.ts by cli/scripts/build-setup.js. Do not edit by hand.
// Run: cd cli && npm run build:setup

/** Anthropic charges 1.25x the input price to write the cache. */
const A = (i, o, read) => [i, o, read, i * 1.25];
/** The others have no separate cache write fee. */
const P = (i, o, read) => [i, o, read, read];

export const CACHE_WRITE_SHARE = ${shareMatch[1]};

export const PRICES = [${pricesBody}
];

const norm = (m) => ${normExpr}

export function priceOf(model, date = "") {
  const n = norm(model);
  const rule = PRICES.find((r) => r.re.test(n));
  if (!rule) return null;
  return rule.then && date >= rule.then[0] ? rule.then[1] : rule.price;
}

export function rowCost(r) {
  const p = priceOf(r.model, r.date);
  if (!p) return null;
  const cache = p[2] * (1 - CACHE_WRITE_SHARE) + p[3] * CACHE_WRITE_SHARE;
  return (r.input_tokens * p[0] + r.output_tokens * p[1] + r.cache_tokens * cache) / 1e6;
}

export function costOf(rows) {
  let usd = 0;
  let pricedTokens = 0;
  let unpricedTokens = 0;
  for (const r of rows) {
    const tokens = r.input_tokens + r.output_tokens + r.cache_tokens;
    const c = rowCost(r);
    if (c === null) {
      unpricedTokens += tokens;
    } else {
      usd += c;
      pricedTokens += tokens;
    }
  }
  return { usd, pricedTokens, unpricedTokens };
}

/** "$812", "$12.40", "$0.03". */
export function formatUsd(usd, locale = "de-DE") {
  const digits = usd >= 100 ? 0 : usd >= 1 ? 2 : usd > 0 ? 3 : 0;
  return \`$\${usd.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: digits })}\`;
}
`;
}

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
  fs.writeFileSync(cliCostPath, renderCost(), "utf8");
  console.log(`wrote ${cliCostPath}`);
  fs.writeFileSync(setupPath, renderSetup(), "utf8");
  console.log(`wrote ${setupPath}`);
}
