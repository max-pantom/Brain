import path from "node:path";
import type { BrainConfig } from "../vault/config.js";
import type { LLMProvider } from "../providers/types.js";
import { buildIngestProposal } from "./ingest.js";
import { hashFile, updateLedgerForIngest } from "../vault/ledger.js";
import { writeAgentFiles } from "../vault/write.js";
import { buildAliasRegistry, writeAliasRegistry } from "../wiki/aliases.js";

export type IngestResult = {
  sourcePath: string;
  summary: string;
  written: Array<{ path: string; action: "created" | "updated" }>;
};

export async function ingestOne(input: {
  vaultRoot: string;
  config: BrainConfig;
  provider: LLMProvider;
  sourcePath: string;
}): Promise<IngestResult> {
  const sourceHash = await hashFile(path.join(input.vaultRoot, input.sourcePath));
  const plan = await buildIngestProposal(input);
  const written = await writeAgentFiles(input.vaultRoot, input.config, plan.files);
  if (input.config.experimental.aliasNormalization || input.config.experimental.wikiWeaving) {
    await writeAliasRegistry(input.vaultRoot, await buildAliasRegistry(input.vaultRoot));
  }
  await updateLedgerForIngest({
    vaultRoot: input.vaultRoot,
    sourcePath: input.sourcePath,
    sourceHash,
    written
  });

  return {
    sourcePath: input.sourcePath,
    summary: plan.summary,
    written
  };
}

export async function ingestBatch(input: {
  vaultRoot: string;
  config: BrainConfig;
  provider: LLMProvider;
  sourcePaths: string[];
}) {
  console.log(`Found ${input.sourcePaths.length} source${input.sourcePaths.length === 1 ? "" : "s"}.\n`);
  let count = 1;
  for (const sourcePath of input.sourcePaths) {
    console.log(`Ingesting ${count}/${input.sourcePaths.length}: ${sourcePath}`);
    const result = await ingestOne({ ...input, sourcePath });
    console.log("Changed files:");
    for (const file of result.written) console.log(`- ${file.action}: ${file.path}`);
    console.log(`Summary: ${result.summary}\n`);
    count += 1;
  }
}
