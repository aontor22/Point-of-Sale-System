"use strict";

// Offline only: stdin is a JSON array of stored AppSetting.value strings/null.
// No DB connection, file writes, dotenv loading, or value/credential output.
const fs = require("node:fs");
const { getSettingSecretStatus } = require("../src/utils/settingsSecrets");

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== "--current-only")) throw new Error();
  const rows = JSON.parse(fs.readFileSync(0, "utf8"));
  if (!Array.isArray(rows) || rows.some((row) => row !== null && typeof row !== "string")) throw new Error();
  const counts = { total: rows.length, empty: 0, plaintext: 0, current: 0, previous: 0, unreadable: 0 };
  for (const row of rows) {
    let value = row;
    try { value = JSON.parse(row); } catch (_error) { /* legacy raw value */ }
    // Non-string JSON payloads are not valid stored SMTP password values.
    if (row !== null && typeof value !== "string") { counts.unreadable += 1; continue; }
    counts[getSettingSecretStatus(value)] += 1;
  }
  console.log(JSON.stringify(counts));
  if (counts.unreadable || (args.length && (counts.previous || counts.plaintext))) process.exitCode = 1;
} catch (_error) {
  console.error("Invalid offline encryption audit input or arguments; no values reported.");
  process.exitCode = 2;
}
