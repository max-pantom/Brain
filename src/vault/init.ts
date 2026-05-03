import { mkdir } from "node:fs/promises";
import path from "node:path";
import { defaultConfig, writeConfig } from "./config.js";
import { agentsTemplate, masterIndexTemplate, logTemplate } from "../templates.js";
import { writeFileIfMissing } from "../utils/fs.js";
import { readLedger, writeLedger } from "./ledger.js";
import { ensureLinkGraph } from "../wiki/link-graph.js";
import { buildAliasRegistry, writeAliasRegistry } from "../wiki/aliases.js";

export type InitVaultOptions = {
  vault: string;
  provider: "ollama-cloud" | "ollama-local";
  model: string;
};

export async function initVault(options: InitVaultOptions) {
  const vaultRoot = path.resolve(options.vault);
  const config = defaultConfig({ model: options.model, provider: options.provider });

  const dirs = [
    "raw/inbox",
    "raw/articles",
    "raw/books",
    "raw/transcripts",
    "raw/images",
    "raw/journals",
    "raw/notes",
    "wiki/sources",
    "wiki/domains",
    "wiki/concepts",
    "wiki/projects",
    "wiki/people",
    "wiki/patterns",
    "wiki/questions",
    "wiki/reflections",
    "wiki/decisions",
    "wiki/_system",
    ".brain",
    "output/reports",
    "output/briefs",
    "output/exports",
    "output/slides",
    "output/diagrams",
    "output/summaries",
    "output/tasks",
    "output/answers"
  ];

  await mkdir(vaultRoot, { recursive: true });
  await Promise.all(dirs.map((dir) => mkdir(path.join(vaultRoot, dir), { recursive: true })));
  await writeFileIfMissing(path.join(vaultRoot, "AGENTS.md"), agentsTemplate);
  await writeFileIfMissing(path.join(vaultRoot, "wiki/master-index.md"), masterIndexTemplate());
  await writeFileIfMissing(path.join(vaultRoot, "wiki/log.md"), logTemplate());
  await writeConfig(path.join(vaultRoot, "brain.config.json"), config);
  await writeLedger(vaultRoot, await readLedger(vaultRoot));
  await ensureLinkGraph(vaultRoot);
  await writeAliasRegistry(vaultRoot, await buildAliasRegistry(vaultRoot));

  return { vaultRoot, config };
}
