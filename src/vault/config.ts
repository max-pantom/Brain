import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { pathExists } from "../utils/fs.js";

export const brainConfigSchema = z.object({
  version: z.literal(1),
  vault: z.object({
    root: z.string(),
    rawDir: z.string(),
    wikiDir: z.string(),
    outputDir: z.string(),
    systemDir: z.string(),
    masterIndexFile: z.string(),
    logFile: z.string(),
    ingestLedgerFile: z.string()
  }),
  provider: z.object({
    type: z.literal("ollama"),
    mode: z.enum(["cloud", "local"]),
    baseUrl: z.string().url(),
    model: z.string(),
    apiKeyEnv: z.string().optional(),
    stream: z.boolean()
  }),
  agent: z.object({
    schemaFile: z.string(),
    maxToolCalls: z.number().int().positive(),
    writeMode: z.enum(["read-only", "direct"]),
    allowRawEdits: z.boolean(),
    allowDelete: z.boolean(),
    reEvaluateExistingWiki: z.boolean(),
    bidirectionalLinks: z.boolean()
  }),
  tui: z.object({
    enabled: z.boolean(),
    theme: z.string(),
    layout: z.string()
  }),
  experimental: z.object({
    aliasNormalization: z.boolean(),
    wikiWeaving: z.boolean(),
    wikiWorthiness: z.object({
      enabled: z.boolean(),
      autoPruneEmptyPages: z.boolean(),
      autoPruneWeakPages: z.boolean(),
      minUsefulCharacters: z.number().int().positive()
    }),
    domainExpansion: z.object({
      enabled: z.boolean(),
      promoteConceptAfterSources: z.number().int().positive(),
      promoteConceptAfterLinks: z.number().int().positive()
    }),
    selfRefactor: z.boolean(),
    memoryCompression: z.object({
      enabled: z.boolean(),
      sourceThreshold: z.number().int().positive()
    })
  })
});

export type BrainConfig = z.infer<typeof brainConfigSchema>;

export function defaultConfig(options: {
  model: string;
  provider: "ollama-cloud" | "ollama-local";
}): BrainConfig {
  const local = options.provider === "ollama-local";
  return {
    version: 1,
    vault: {
      root: ".",
      rawDir: "raw",
      wikiDir: "wiki",
      outputDir: "output",
      systemDir: ".brain",
      masterIndexFile: "wiki/master-index.md",
      logFile: "wiki/log.md",
      ingestLedgerFile: ".brain/ingest-ledger.json"
    },
    provider: {
      type: "ollama",
      mode: local ? "local" : "cloud",
      baseUrl: local ? "http://localhost:11434/api" : "https://ollama.com/api",
      model: options.model,
      apiKeyEnv: local ? undefined : "OLLAMA_API_KEY",
      stream: true
    },
    agent: {
      schemaFile: "AGENTS.md",
      maxToolCalls: 30,
      writeMode: "direct",
      allowRawEdits: false,
      allowDelete: false,
      reEvaluateExistingWiki: true,
      bidirectionalLinks: true
    },
    tui: {
      enabled: true,
      theme: "oxide",
      layout: "explorer-preview-run-command"
    },
    experimental: {
      aliasNormalization: true,
      wikiWeaving: true,
      wikiWorthiness: {
        enabled: true,
        autoPruneEmptyPages: false,
        autoPruneWeakPages: false,
        minUsefulCharacters: 120
      },
      domainExpansion: {
        enabled: true,
        promoteConceptAfterSources: 6,
        promoteConceptAfterLinks: 8
      },
      selfRefactor: false,
      memoryCompression: {
        enabled: false,
        sourceThreshold: 30
      }
    }
  };
}

export async function findConfig(start = process.cwd()): Promise<string> {
  if (process.env.BRAIN_CONFIG) return path.resolve(process.env.BRAIN_CONFIG);

  let current = path.resolve(start);
  while (true) {
    const candidate = path.join(current, "brain.config.json");
    if (await pathExists(candidate)) return candidate;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  throw new Error("No brain.config.json found. Run `brain init` first.");
}

export async function loadConfig(start = process.cwd()) {
  const configPath = await findConfig(start);
  const raw = await readFile(configPath, "utf8");
  const config = brainConfigSchema.parse(normalizeConfig(JSON.parse(raw)));
  const vaultRoot = path.resolve(path.dirname(configPath), config.vault.root);
  return { config, configPath, vaultRoot };
}

export async function writeConfig(filePath: string, config: BrainConfig) {
  await writeFile(filePath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

function normalizeConfig(input: unknown) {
  const value = input as Record<string, any>;
  if (!value || typeof value !== "object") return input;

  if (value.vault?.masterIndexFile && !value.vault?.systemDir) {
    value.vault.systemDir = ".brain";
    value.vault.ingestLedgerFile = ".brain/ingest-ledger.json";
    value.agent = {
      ...value.agent,
      reEvaluateExistingWiki: value.agent?.reEvaluateExistingWiki ?? true,
      bidirectionalLinks: value.agent?.bidirectionalLinks ?? true
    };
    value.experimental = value.experimental ?? defaultExperimental();
    return value;
  }
  if (value.vault?.masterIndexFile) {
    value.experimental = value.experimental ?? defaultExperimental();
    return value;
  }

  return {
    version: 1,
    vault: {
      root: value.vault?.root ?? ".",
      rawDir: value.vault?.rawDir ?? "raw",
      wikiDir: value.vault?.wikiDir ?? "wiki",
      outputDir: value.vault?.outputDir ?? "output",
      systemDir: value.vault?.systemDir ?? ".brain",
      masterIndexFile: value.wiki?.indexFile === "wiki/index.md" ? "wiki/master-index.md" : value.vault?.masterIndexFile ?? "wiki/master-index.md",
      logFile: value.wiki?.logFile ?? value.vault?.logFile ?? "wiki/log.md",
      ingestLedgerFile: value.vault?.ingestLedgerFile ?? ".brain/ingest-ledger.json"
    },
    provider: value.provider,
    agent: {
      schemaFile: value.agent?.schemaFile ?? "AGENTS.md",
      maxToolCalls: value.agent?.maxToolCalls ?? 30,
      writeMode: value.agent?.writeMode === "read-only" ? "read-only" : "direct",
      allowRawEdits: value.agent?.allowRawEdits ?? false,
      allowDelete: value.agent?.allowDelete ?? false,
      reEvaluateExistingWiki: value.agent?.reEvaluateExistingWiki ?? true,
      bidirectionalLinks: value.agent?.bidirectionalLinks ?? true
    },
    tui: value.tui ?? {
      enabled: true,
      theme: "oxide",
      layout: "explorer-preview-run-command"
    },
    experimental: value.experimental ?? defaultExperimental()
  };
}

function defaultExperimental() {
  return {
    aliasNormalization: true,
    wikiWeaving: true,
    wikiWorthiness: {
      enabled: true,
      autoPruneEmptyPages: false,
      autoPruneWeakPages: false,
      minUsefulCharacters: 120
    },
    domainExpansion: {
      enabled: true,
      promoteConceptAfterSources: 6,
      promoteConceptAfterLinks: 8
    },
    selfRefactor: false,
    memoryCompression: {
      enabled: false,
      sourceThreshold: 30
    }
  };
}
