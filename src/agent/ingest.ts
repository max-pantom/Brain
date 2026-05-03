import { readFile } from "node:fs/promises";
import path from "node:path";
import type { BrainConfig } from "../vault/config.js";
import type { LLMProvider } from "../providers/types.js";
import { dateStamp, logStamp } from "../utils/time.js";
import { toPosix } from "../utils/fs.js";
import { listMarkdown, searchMarkdown } from "../vault/search.js";
import { readLinkGraph } from "../wiki/link-graph.js";
import { readAliasRegistry } from "../wiki/aliases.js";

type IngestPlan = {
  summary: string;
  files: Array<{
    path: string;
    content: string;
  }>;
};

export async function buildIngestProposal(input: {
  vaultRoot: string;
  config: BrainConfig;
  provider: LLMProvider;
  sourcePath: string;
}) {
  const sourceAbsolute = path.resolve(input.vaultRoot, input.sourcePath);
  const source = await readFile(sourceAbsolute, "utf8");
  const relatedFiles = await findRelatedWikiFiles(input.vaultRoot, input.config, source);
  const [agents, index, log, linkGraph, aliasRegistry, relatedPages] = await Promise.all([
    readFile(path.join(input.vaultRoot, input.config.agent.schemaFile), "utf8"),
    readFile(path.join(input.vaultRoot, input.config.vault.masterIndexFile), "utf8"),
    readFile(path.join(input.vaultRoot, input.config.vault.logFile), "utf8"),
    readLinkGraph(input.vaultRoot),
    readAliasRegistry(input.vaultRoot),
    Promise.all(relatedFiles.map(async (file) => ({
      file,
      content: await readFile(path.join(input.vaultRoot, file), "utf8")
    })))
  ]);

  const response = await input.provider.chat([
    {
      role: "system",
      content: `${agents}

Return strict JSON only. Do not wrap it in markdown.
Schema:
{
  "summary": "short human summary",
  "files": [{"path": "wiki/...", "content": "complete markdown file content"}]
}

Rules:
- Only propose files under wiki/.
- Write directly to wiki/; do not create proposals or pending folders.
- Include a source summary page under wiki/sources/.
- Include updated wiki/master-index.md.
- Include updated wiki/log.md.
- Include updated wiki/_system/link-graph.md when important relationships change.
- Use wiki/domains/ as the primary structure for large knowledge areas.
- Use wiki/concepts/ only for small reusable ideas.
- Use wiki/projects/ only for user-owned, user-built, user-planned, or user-operated projects.
- Do not create tools/, companies/, or platforms/ pages.
- External software, products, services, companies, and platforms may be mentioned inside relevant domain, concept, source, or decision pages.
- Only create wiki/people/ pages for real people or collaborators clearly identified by context.
- Do not assume @mentions are people.
- Every wiki page must begin with YAML frontmatter containing type, title, created, updated, sources, and related.
- Every durable page should also include a visible Related section near the top.
- Before creating a new page, check the existing wiki context provided below.
- Before creating a new page, check the alias registry for naming variants.
- Treat variants like jack_butcher, jackbutcher, @jackbutcher, and Jack Butcher as the same likely entity unless context proves otherwise.
- Use the canonical existing page when an alias match exists.
- Prefer updating existing related pages over creating duplicates.
- Add bidirectional links for important relationships.
- Source pages must include source_path and source_hash if provided in the user message.
- Domain folders must have an index.md.
- Use wikilinks.
- Never propose changes under raw/.`
    },
    {
      role: "user",
      content: `Today: ${dateStamp()}
Log timestamp: ${logStamp()}
Source path: ${toPosix(input.sourcePath)}

Before writing, do a classification pass internally:
{
  "people": [],
  "projects_user_owned": [],
  "external_tools": [],
  "companies": [],
  "platforms": [],
  "domains": [],
  "concepts": [],
  "decisions": []
}

Current wiki/master-index.md:
${index}

Current wiki/log.md:
${log}

Current wiki/_system/link-graph.md:
${linkGraph}

Current .brain/aliases.json:
${aliasRegistry}

Relevant existing wiki pages:
${relatedPages.map((page) => `--- ${page.file} ---\n${page.content}`).join("\n\n")}

Source content:
${source}`
    }
  ]);

  const parsed = parseJson<IngestPlan>(response.content);
  validateWikiFiles(parsed.files);
  return parsed;
}

async function findRelatedWikiFiles(vaultRoot: string, config: BrainConfig, source: string) {
  const sample = source
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 4)
    .slice(0, 60)
    .join(" ");
  const hits = sample ? await searchMarkdown(vaultRoot, [config.vault.wikiDir], sample) : [];
  const hitFiles = [...new Set(hits.map((hit) => hit.file))]
    .filter((file) => !file.startsWith("wiki/sources/"))
    .slice(0, 12);

  if (hitFiles.length) return hitFiles;

  const files = await listMarkdown(vaultRoot, [
    "wiki/domains",
    "wiki/concepts",
    "wiki/projects",
    "wiki/people",
    "wiki/decisions",
    "wiki/patterns"
  ]);
  return files.slice(0, 12);
}

function parseJson<T>(content: string): T {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  return JSON.parse(trimmed) as T;
}

function validateWikiFiles(files: IngestPlan["files"]) {
  if (!Array.isArray(files) || files.length === 0) throw new Error("Agent returned no proposed files.");
  for (const file of files) {
    const normalized = toPosix(file.path);
    if (!normalized.startsWith("wiki/")) {
      throw new Error(`Agent proposed a non-wiki file: ${file.path}`);
    }
    if (normalized.includes("..")) {
      throw new Error(`Agent proposed an unsafe path: ${file.path}`);
    }
  }
}
