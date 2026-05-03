import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import fg from "fast-glob";
import type { BrainConfig } from "./config.js";
import { dateStamp } from "../utils/time.js";
import { pathExists, toPosix } from "../utils/fs.js";

export type IngestLedgerEntry = {
  path: string;
  hash: string;
  status: "ingested";
  firstIngestedAt: string;
  lastIngestedAt: string;
  sourcePage?: string;
  wikiDomains: string[];
  createdPages: string[];
  updatedPages: string[];
};

export type IngestLedger = {
  version: 1;
  sources: IngestLedgerEntry[];
};

export type SourceState = {
  path: string;
  hash: string;
  state: "new" | "changed" | "ingested";
  ledgerEntry?: IngestLedgerEntry;
};

export function ledgerJsonPath(vaultRoot: string) {
  return path.join(vaultRoot, ".brain", "ingest-ledger.json");
}

export function ledgerMarkdownPath(vaultRoot: string) {
  return path.join(vaultRoot, "wiki", "_system", "ingest-ledger.md");
}

export async function readLedger(vaultRoot: string): Promise<IngestLedger> {
  const file = ledgerJsonPath(vaultRoot);
  if (!(await pathExists(file))) return { version: 1, sources: [] };
  const raw = await readFile(file, "utf8");
  const parsed = JSON.parse(raw) as IngestLedger;
  return { version: 1, sources: parsed.sources ?? [] };
}

export async function writeLedger(vaultRoot: string, ledger: IngestLedger) {
  const jsonPath = ledgerJsonPath(vaultRoot);
  await mkdir(path.dirname(jsonPath), { recursive: true });
  await writeFile(jsonPath, `${JSON.stringify(ledger, null, 2)}\n`, "utf8");

  const mdPath = ledgerMarkdownPath(vaultRoot);
  await mkdir(path.dirname(mdPath), { recursive: true });
  await writeFile(mdPath, renderLedgerMarkdown(ledger), "utf8");
}

export async function listRawSourceStates(vaultRoot: string, config: BrainConfig): Promise<SourceState[]> {
  const files = await fg(`${config.vault.rawDir}/**/*.{md,mdx,txt}`, {
    cwd: vaultRoot,
    onlyFiles: true,
    dot: false,
    ignore: ["**/.DS_Store"]
  });
  const ledger = await readLedger(vaultRoot);
  const byPath = new Map(ledger.sources.map((entry) => [entry.path, entry]));
  const states: SourceState[] = [];

  for (const file of files.sort()) {
    const normalized = toPosix(file);
    const hash = await hashFile(path.join(vaultRoot, normalized));
    const ledgerEntry = byPath.get(normalized);
    states.push({
      path: normalized,
      hash,
      state: !ledgerEntry ? "new" : ledgerEntry.hash === hash ? "ingested" : "changed",
      ledgerEntry
    });
  }

  return states;
}

export async function updateLedgerForIngest(input: {
  vaultRoot: string;
  sourcePath: string;
  sourceHash: string;
  written: Array<{ path: string; action: "created" | "updated" }>;
}) {
  const ledger = await readLedger(input.vaultRoot);
  const now = dateStamp();
  const existing = ledger.sources.find((entry) => entry.path === input.sourcePath);
  const sourcePage = input.written.find((file) => file.path.startsWith("wiki/sources/"))?.path;
  const wikiDomains = input.written
    .map((file) => file.path)
    .filter((file) => file.startsWith("wiki/domains/") && file.endsWith("/index.md"));
  const createdPages = input.written.filter((file) => file.action === "created").map((file) => file.path);
  const updatedPages = input.written.filter((file) => file.action === "updated").map((file) => file.path);

  const next: IngestLedgerEntry = {
    path: input.sourcePath,
    hash: input.sourceHash,
    status: "ingested",
    firstIngestedAt: existing?.firstIngestedAt ?? now,
    lastIngestedAt: now,
    sourcePage: sourcePage ?? existing?.sourcePage,
    wikiDomains,
    createdPages,
    updatedPages
  };

  const withoutExisting = ledger.sources.filter((entry) => entry.path !== input.sourcePath);
  await writeLedger(input.vaultRoot, {
    version: 1,
    sources: [...withoutExisting, next].sort((a, b) => a.path.localeCompare(b.path))
  });
}

export async function hashFile(filePath: string) {
  const content = await readFile(filePath);
  return createHash("sha256").update(content).digest("hex");
}

export function summarizeSourceStates(states: SourceState[]) {
  return {
    total: states.length,
    ingested: states.filter((source) => source.state === "ingested").length,
    new: states.filter((source) => source.state === "new").length,
    changed: states.filter((source) => source.state === "changed").length
  };
}

function renderLedgerMarkdown(ledger: IngestLedger) {
  const lines = [
    "# Ingest Ledger",
    "",
    "Human-readable mirror of `.brain/ingest-ledger.json`.",
    "",
    "## Sources",
    ""
  ];

  for (const source of ledger.sources) {
    lines.push(`### ${source.path}`);
    lines.push("");
    lines.push(`- Hash: \`${source.hash}\``);
    lines.push(`- First ingested: ${source.firstIngestedAt}`);
    lines.push(`- Last ingested: ${source.lastIngestedAt}`);
    if (source.sourcePage) lines.push(`- Source page: [[${source.sourcePage.replace(/^wiki\/|\.md$/g, "")}]]`);
    if (source.wikiDomains.length) lines.push(`- Domains: ${source.wikiDomains.join(", ")}`);
    if (source.createdPages.length) lines.push(`- Created: ${source.createdPages.join(", ")}`);
    if (source.updatedPages.length) lines.push(`- Updated: ${source.updatedPages.join(", ")}`);
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}
