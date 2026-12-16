// Verifies web/dist build artifacts after `npm run build` (especially Vite-rewritten sw.js).
// Usage: node scripts/check-build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(repoDir, "web", "dist");

const requiredFiles = ["index.html", "sw.js", "setup.js", "manifest.webmanifest"];
for (const rel of requiredFiles) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full)) {
    console.error(`Missing required build artifact: web/dist/${rel}`);
    process.exit(1);
  }
}

const sw = fs.readFileSync(path.join(distDir, "sw.js"), "utf8");
if (sw.includes('"__BUILD__"') || sw.includes("/*__PRECACHE__*/ []")) {
  console.error("web/dist/sw.js still contains unreplaced build placeholders.");
  process.exit(1);
}

const precacheMatch = sw.match(/const PRECACHE = (\[[^\n]+\]);/);
if (!precacheMatch) {
  console.error("Could not find PRECACHE array in web/dist/sw.js.");
  process.exit(1);
}

let precache;
try {
  precache = JSON.parse(precacheMatch[1]);
} catch (err) {
  console.error(`Failed to parse PRECACHE array in web/dist/sw.js: ${err}`);
  process.exit(1);
}

if (!Array.isArray(precache) || !precache.includes("./") || !precache.includes("index.html")) {
  console.error("web/dist/sw.js PRECACHE must include './' and 'index.html'.");
  process.exit(1);
}

const forbidden = ["sw.js", "setup.js", "sitemap.xml", "404.html"];
for (const name of forbidden) {
  if (precache.includes(name)) {
    console.error(`web/dist/sw.js PRECACHE must never include ${name}.`);
    process.exit(1);
  }
}

if (!sw.includes("url.origin !== self.location.origin")) {
  console.error("web/dist/sw.js must skip cross-origin requests.");
  process.exit(1);
}

console.log(`Build artifacts OK (sw.js precaches ${precache.length} same-origin files, placeholders replaced).`);
