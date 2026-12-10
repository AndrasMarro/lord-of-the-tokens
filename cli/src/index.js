#!/usr/bin/env node
import { defaultLogRoot, parseClaudeLogs } from "./parse.js";

async function runReport() {
  const root = process.env.LOTT_LOG_ROOT || defaultLogRoot();
  const rows = await parseClaudeLogs(root);
  if (rows.length === 0) {
    console.log("keine Logs gefunden");
    return;
  }
  for (const row of rows) {
    console.log(
      `${row.date}  ${row.model}  ${row.input_tokens}/${row.output_tokens}/${row.cache_tokens}`
    );
  }
}

async function main() {
  const [command] = process.argv.slice(2);
  if (command === "report" || !command) {
    await runReport();
    return;
  }
  console.error(`Unbekannter Befehl: ${command}`);
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exitCode = 1;
});
