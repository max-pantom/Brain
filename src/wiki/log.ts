import { appendFile } from "node:fs/promises";
import path from "node:path";
import { logStamp } from "../utils/time.js";

export async function appendWikiLog(vaultRoot: string, logFile: string, entry: {
  type: string;
  title: string;
  source?: string[];
  updated?: string[];
  summary: string;
}) {
  const lines = [
    "",
    `## [${logStamp()}] ${entry.type} | ${entry.title}`,
    "",
    ...(entry.source?.length ? ["Source:", ...entry.source.map((item) => `- ${item}`), ""] : []),
    ...(entry.updated?.length ? ["Updated:", ...entry.updated.map((item) => `- ${item}`), ""] : []),
    "Summary:",
    entry.summary,
    ""
  ];
  await appendFile(path.join(vaultRoot, logFile), lines.join("\n"), "utf8");
}
