// Runs Vitest. On Windows, Vitest breaks when the folder is opened as "d:\..."
// instead of "D:\..." (it loads itself twice), so we fix the drive letter first.
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const cwd = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase());
const vitest = path.join(cwd, "node_modules", "vitest", "vitest.mjs");

const result = spawnSync(process.execPath, [vitest, "run", ...process.argv.slice(2)], {
  cwd,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
