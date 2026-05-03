import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { listMarkdown } from "../vault/search.js";

export type AliasEntry = {
  canonical: string;
  aliases: string[];
  pages: string[];
};

export type AliasRegistry = {
  version: 1;
  generatedAt: string;
  entries: AliasEntry[];
};

export function normalizeAlias(input: string) {
  return aliasSubject(input)
    .replace(/\.md$/i, "")
    .replace(/^@+/, "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export async function buildAliasRegistry(vaultRoot: string): Promise<AliasRegistry> {
  const pages = await listMarkdown(vaultRoot, [
    "wiki/domains",
    "wiki/concepts",
    "wiki/projects",
    "wiki/people",
    "wiki/decisions",
    "wiki/patterns",
    "wiki/reflections"
  ]);
  const groups = new Map<string, string[]>();

  for (const page of pages) {
    const key = normalizeAlias(page);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), page]);
  }

  const entries = [...groups.entries()]
    .filter(([, groupedPages]) => groupedPages.length > 1)
    .map(([key, groupedPages]) => ({
      canonical: chooseCanonical(groupedPages),
      aliases: [...new Set(groupedPages.map(pageToTitle).filter((title) => normalizeAlias(title) === key))],
      pages: groupedPages.sort()
    }))
    .sort((a, b) => a.canonical.localeCompare(b.canonical));

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    entries
  };
}

export async function writeAliasRegistry(vaultRoot: string, registry: AliasRegistry) {
  const jsonPath = path.join(vaultRoot, ".brain", "aliases.json");
  await mkdir(path.dirname(jsonPath), { recursive: true });
  await writeFile(jsonPath, `${JSON.stringify(registry, null, 2)}\n`, "utf8");

  const mdPath = path.join(vaultRoot, "wiki", "_system", "aliases.md");
  await mkdir(path.dirname(mdPath), { recursive: true });
  await writeFile(mdPath, renderAliasMarkdown(registry), "utf8");
}

export async function readAliasRegistry(vaultRoot: string) {
  try {
    return await readFile(path.join(vaultRoot, ".brain", "aliases.json"), "utf8");
  } catch {
    return JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), entries: [] }, null, 2);
  }
}

function chooseCanonical(pages: string[]) {
  const sorted = [...pages].sort((a, b) => {
    const aScore = scorePage(a);
    const bScore = scorePage(b);
    return bScore - aScore || a.length - b.length || a.localeCompare(b);
  });
  return pageToTitle(sorted[0]);
}

function scorePage(page: string) {
  if (page.startsWith("wiki/people/") && !page.includes("@")) return 6;
  if (page.startsWith("wiki/projects/")) return 5;
  if (page.startsWith("wiki/domains/")) return 4;
  if (page.startsWith("wiki/concepts/")) return 3;
  return 1;
}

function pageToTitle(page: string) {
  return aliasSubject(page)
    .replace(/^wiki\/[^/]+\//, "")
    .replace(/\/index\.md$/, "")
    .replace(/\.md$/, "")
    .replace(/^@+/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

function aliasSubject(input: string) {
  const normalized = input.replace(/\\/g, "/");
  if (normalized.endsWith("/index.md")) {
    const parts = normalized.split("/");
    return parts.at(-2) ?? "index";
  }
  return normalized.split("/").pop() ?? normalized;
}

function renderAliasMarkdown(registry: AliasRegistry) {
  const lines = [
    "# Alias Registry",
    "",
    "Machine-assisted list of likely duplicate names or naming variants.",
    "",
    `Generated: ${registry.generatedAt}`,
    "",
    "## Aliases",
    ""
  ];

  if (!registry.entries.length) {
    lines.push("No likely aliases detected.");
  }

  for (const entry of registry.entries) {
    lines.push(`### ${entry.canonical}`);
    lines.push("");
    lines.push(`Aliases: ${entry.aliases.join(", ")}`);
    lines.push("");
    lines.push("Pages:");
    for (const page of entry.pages) lines.push(`- ${page}`);
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}
