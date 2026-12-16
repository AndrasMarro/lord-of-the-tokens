// Validates supabase/migrations numbering and transactional guards on supabase/tests.
// Usage: node scripts/check-migrations.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(repoDir, "supabase", "migrations");
const testsDir = path.join(repoDir, "supabase", "tests");

const migrationFiles = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

if (migrationFiles.length === 0) {
  console.error("No SQL migrations found in supabase/migrations/");
  process.exit(1);
}

const seenNumbers = new Map();
let expected = 1;

for (const file of migrationFiles) {
  const m = file.match(/^(\d{4})_[a-z0-9_]+\.sql$/);
  if (!m) {
    console.error(`Invalid migration filename (expected NNNN_snake_case.sql): ${file}`);
    process.exit(1);
  }
  const numStr = m[1];
  const num = Number(numStr);
  if (seenNumbers.has(numStr)) {
    console.error(`Duplicate migration number ${numStr}: ${seenNumbers.get(numStr)} and ${file}`);
    process.exit(1);
  }
  seenNumbers.set(numStr, file);

  if (num !== expected) {
    console.error(`Non-sequential migration number in ${file}: expected ${String(expected).padStart(4, "0")}, got ${numStr}`);
    process.exit(1);
  }
  expected += 1;

  const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8").trim();
  if (!sql) {
    console.error(`Migration file is empty: ${file}`);
    process.exit(1);
  }
}

const testFiles = fs
  .readdirSync(testsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

if (testFiles.length === 0) {
  console.error("No SQL tests found in supabase/tests/");
  process.exit(1);
}

for (const file of testFiles) {
  const sql = fs.readFileSync(path.join(testsDir, file), "utf8");
  if (!/\bbegin\s*;/i.test(sql) || !/\brollback\s*;/i.test(sql)) {
    console.error(`SQL test ${file} must wrap its assertions in a BEGIN; ... ROLLBACK; transaction.`);
    process.exit(1);
  }
}

console.log(`Migrations OK (${migrationFiles.length} sequential files, ${testFiles.length} rollback SQL test suites).`);
