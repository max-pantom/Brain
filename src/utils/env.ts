import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathExists } from "./fs.js";

export async function loadEnvFile(dir = process.cwd()) {
  const envPath = path.join(dir, ".env");
  if (!(await pathExists(envPath))) return false;

  const content = await readFile(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(trimmed);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = rawValue.trim().replace(/^["']|["']$/g, "");
  }

  return true;
}
