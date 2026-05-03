import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BrainConfig } from "../vault/config.js";
import { listMarkdown } from "../vault/search.js";
import { dateStamp } from "../utils/time.js";
import { normalizeAlias } from "./aliases.js";
import { appendWikiLog } from "./log.js";

export type WorthIssue = {
  path: string;
  score: number;
  kind: "empty" | "weak" | "orphan" | "duplicate";
  reasons: string[];
  duplicateGroup?: string[];
};

export type WorthReport = {
  strongPages: number;
  weakPages: WorthIssue[];
  emptyPages: WorthIssue[];
  orphanPages: WorthIssue[];
  duplicatePages: WorthIssue[];
};

const protectedFiles = new Set([
  "wiki/master-index.md",
  "wiki/log.md",
  "wiki/_system/ingest-ledger.md",
  "wiki/_system/link-graph.md",
  "wiki/_system/aliases.md"
]);

export async function buildWorthReport(vaultRoot: string, config: BrainConfig): Promise<WorthReport> {
  const pages = (await listMarkdown(vaultRoot, [config.vault.wikiDir]))
    .filter((file) => !file.startsWith("wiki/_trash/"));
  const contents = new Map<string, string>();
  for (const page of pages) contents.set(page, await readFile(path.join(vaultRoot, page), "utf8"));

  const inbound = countInboundLinks(pages, contents);
  const duplicateGroups = findDuplicateGroups(pages);
  const issues: WorthIssue[] = [];

  for (const page of pages) {
    if (protectedFiles.has(page)) continue;
    const content = contents.get(page) ?? "";
    const analysis = analyzePage(content, inbound.get(page) ?? 0, config.experimental.wikiWorthiness.minUsefulCharacters);
    const duplicateGroup = duplicateGroups.find((group) => group.includes(page));
    const reasons = [...analysis.reasons];

    if (duplicateGroup && duplicateGroup.length > 1) reasons.push(`possible duplicate: ${duplicateGroup.join(", ")}`);

    if (analysis.kind || duplicateGroup) {
      issues.push({
        path: page,
        score: analysis.score,
        kind: analysis.kind ?? "duplicate",
        reasons,
        duplicateGroup
      });
    }
  }

  return {
    strongPages: pages.length - issues.length,
    weakPages: issues.filter((issue) => issue.kind === "weak"),
    emptyPages: issues.filter((issue) => issue.kind === "empty"),
    orphanPages: issues.filter((issue) => issue.kind === "orphan"),
    duplicatePages: issues.filter((issue) => issue.kind === "duplicate")
  };
}

export async function pruneWiki(input: {
  vaultRoot: string;
  config: BrainConfig;
  delete: boolean;
  emptyOnly: boolean;
  weakOnly: boolean;
  orphansOnly: boolean;
}) {
  const report = await buildWorthReport(input.vaultRoot, input.config);
  let issues = [
    ...report.emptyPages,
    ...report.weakPages,
    ...report.orphanPages
  ];

  if (input.emptyOnly) issues = report.emptyPages;
  if (input.weakOnly) issues = report.weakPages;
  if (input.orphansOnly) issues = report.orphanPages;

  const touched: string[] = [];
  for (const issue of issues) {
    if (protectedFiles.has(issue.path)) continue;
    const source = path.join(input.vaultRoot, issue.path);
    if (input.delete) {
      await rm(source, { force: true });
      touched.push(`deleted ${issue.path}`);
    } else {
      const target = path.join(input.vaultRoot, "wiki/_trash", issue.path.replace(/^wiki\//, "").replace(/\//g, "__"));
      await mkdir(path.dirname(target), { recursive: true });
      await rename(source, target);
      touched.push(`moved ${issue.path} -> ${path.relative(input.vaultRoot, target)}`);
    }
  }

  if (touched.length) {
    await appendWikiLog(input.vaultRoot, input.config.vault.logFile, {
      type: "prune",
      title: input.delete ? "delete weak pages" : "move weak pages to trash",
      updated: touched,
      summary: `Pruned ${touched.length} page${touched.length === 1 ? "" : "s"} using local wiki-worthiness rules.`
    });
  }

  return { touched, report };
}

export function renderWorthReport(report: WorthReport) {
  const lines = [
    "Wiki Worth Report",
    "",
    `Strong pages: ${report.strongPages}`,
    `Weak pages: ${report.weakPages.length}`,
    `Empty pages: ${report.emptyPages.length}`,
    `Duplicate concepts: ${report.duplicatePages.length}`,
    `Unlinked pages: ${report.orphanPages.length}`,
    ""
  ];

  const sections: Array<[string, WorthIssue[]]> = [
    ["Empty", report.emptyPages],
    ["Weak", report.weakPages],
    ["Duplicates", report.duplicatePages],
    ["Orphans", report.orphanPages]
  ];

  for (const [title, issues] of sections) {
    if (!issues.length) continue;
    lines.push(`${title}:`);
    for (const issue of issues.slice(0, 25)) {
      lines.push(`- ${issue.path} (${issue.reasons.join("; ")})`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

function analyzePage(content: string, inboundLinks: number, minUsefulCharacters: number) {
  const stripped = stripFrontmatter(content);
  const withoutNoise = stripped
    .replace(/^# .+$/gm, "")
    .replace(/^Related:\s*$/gim, "")
    .replace(/^[-*]\s+\[\[[^\]]+]]\s*$/gm, "")
    .replace(/^##\s+.+$/gm, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/existing content unchanged/gi, "")
    .replace(/todo|tbd|placeholder/gi, "")
    .trim();
  const outboundLinks = [...stripped.matchAll(/\[\[[^\]]+]]/g)].length;
  const hasSources = /sources:\s*\n\s*-/i.test(content) || /source_path:/i.test(content) || /Relevant sources:/i.test(content);
  const hasUsefulSection = /##\s+(Summary|Key claims|Useful ideas|Why it matters|Decisions|Open questions|Pattern|Source Notes)/i.test(stripped);
  const reasons: string[] = [];
  let score = 0;

  if (withoutNoise.length >= minUsefulCharacters) score += 3;
  else reasons.push(`useful text under ${minUsefulCharacters} chars`);
  if (hasSources) score += 2;
  else reasons.push("no source reference");
  if (outboundLinks > 0) score += 1;
  else reasons.push("no outbound links");
  if (inboundLinks > 0) score += 1;
  else reasons.push("no inbound links");
  if (hasUsefulSection) score += 1;
  else reasons.push("no useful section");

  if (withoutNoise.length === 0) return { kind: "empty" as const, score, reasons };
  if (score <= 2) return { kind: "weak" as const, score, reasons };
  if (inboundLinks === 0 && outboundLinks === 0) return { kind: "orphan" as const, score, reasons };
  return { kind: undefined, score, reasons };
}

function stripFrontmatter(content: string) {
  return content.replace(/^---\n[\s\S]*?\n---\n?/, "");
}

function countInboundLinks(pages: string[], contents: Map<string, string>) {
  const inbound = new Map(pages.map((page) => [page, 0]));
  const titleToPage = new Map(pages.map((page) => [page.replace(/^wiki\//, "").replace(/\.md$/, ""), page]));

  for (const content of contents.values()) {
    for (const match of content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?]]/g)) {
      const target = titleToPage.get(match[1]) ?? titleToPage.get(`concepts/${match[1]}`) ?? titleToPage.get(`projects/${match[1]}`);
      if (target) inbound.set(target, (inbound.get(target) ?? 0) + 1);
    }
  }

  return inbound;
}

function findDuplicateGroups(pages: string[]) {
  const groups = new Map<string, string[]>();
  for (const page of pages) {
    if (!page.startsWith("wiki/concepts/") && !page.startsWith("wiki/people/")) continue;
    const key = normalizeAlias(page);
    groups.set(key, [...(groups.get(key) ?? []), page]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}
