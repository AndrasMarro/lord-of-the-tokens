// Unified local pre-push & CI verification script.
// Usage: node scripts/check.mjs [--skip-build]
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skipBuild = process.argv.includes("--skip-build");
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";

function run(label, cmd, args, cwd = repoDir) {
  console.log(`\n==> ${label}`);
  // .cmd files need a shell on Windows (Node >= 18.20 refuses to spawn them directly: EINVAL). Args are static.
  const res = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: cmd.endsWith(".cmd") });
  if (res.error) console.error(res.error.message);
  if (res.status !== 0) {
    console.error(`\nFAILED: ${label}`);
    process.exit(res.status ?? 1);
  }
}

run("Migration numbering & rollback guards", process.execPath, ["scripts/check-migrations.mjs"]);
run("Script unit tests", process.execPath, ["--test", "scripts/update-world-usage.test.mjs"]);
run("CLI unit & setup.js freshness tests", npmCmd, ["test"], path.join(repoDir, "cli"));
run("Static typecheck (cli, shared, scripts, plugin)", npxCmd, ["tsc", "-p", "../tsconfig.node.json"], path.join(repoDir, "web"));
run("Web TypeScript check", npxCmd, ["tsc", "-b"], path.join(repoDir, "web"));
run("Web unit & component tests", npxCmd, ["vitest", "run"], path.join(repoDir, "web"));

if (!skipBuild) {
  run("Web production build", npmCmd, ["run", "build"], path.join(repoDir, "web"));
  run("Post-build artifact & SW verification", process.execPath, ["scripts/check-build.mjs"]);
}

console.log("\nAll checks passed.");
