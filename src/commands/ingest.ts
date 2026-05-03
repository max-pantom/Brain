import path from "node:path";
import { Command } from "commander";
import { loadConfig } from "../vault/config.js";
import { createProvider } from "../providers/index.js";
import { toPosix } from "../utils/fs.js";
import { ingestOne } from "../agent/ingest-run.js";
import { listRawSourceStates } from "../vault/ledger.js";
import { ingestBatch } from "../agent/ingest-run.js";

export function ingestCommand() {
  return new Command("ingest")
    .argument("[source]", "raw source markdown file")
    .option("--new", "ingest raw files not yet in the ingest ledger")
    .option("--changed", "ingest raw files whose content hash changed")
    .option("--all", "ingest all raw files")
    .description("Process a raw source and write direct wiki updates.")
    .action(async (source: string | undefined, options: { new?: boolean; changed?: boolean; all?: boolean }) => {
      const { config, vaultRoot } = await loadConfig();
      const provider = createProvider(config);
      const sourcePaths = await resolveSources({ vaultRoot, rawDir: config.vault.rawDir, source, options });

      if (!sourcePaths.length) {
        console.log("No sources to ingest.");
        return;
      }

      if (sourcePaths.length === 1 && source) {
        const result = await ingestOne({ vaultRoot, config, provider, sourcePath: sourcePaths[0] });
        console.log("Ingest complete\n");
        console.log(`Source:\n${result.sourcePath}\n`);
        console.log("Changed files:");
        for (const file of result.written) console.log(`- ${file.action}: ${file.path}`);
        console.log(`\nSummary:\n${result.summary}`);
        return;
      }

      await ingestBatch({ vaultRoot, config, provider, sourcePaths });
    });
}

async function resolveSources(input: {
  vaultRoot: string;
  rawDir: string;
  source?: string;
  options: { new?: boolean; changed?: boolean; all?: boolean };
}) {
  if (input.source) {
    const absoluteSource = path.isAbsolute(input.source) ? input.source : path.resolve(input.vaultRoot, input.source);
    const sourcePath = toPosix(path.relative(input.vaultRoot, absoluteSource));
    if (!sourcePath.startsWith(`${input.rawDir}/`)) {
      throw new Error(`Ingest source must be under ${input.rawDir}/`);
    }
    return [sourcePath];
  }

  const selectedModes = [input.options.new, input.options.changed, input.options.all].filter(Boolean).length;
  if (selectedModes === 0) throw new Error("Pass a source path or use --new, --changed, or --all.");
  if (selectedModes > 1) throw new Error("Use only one of --new, --changed, or --all.");

  const { config } = await loadConfig(input.vaultRoot);
  const states = await listRawSourceStates(input.vaultRoot, config);
  if (input.options.all) return states.map((source) => source.path);
  if (input.options.new) return states.filter((source) => source.state === "new").map((source) => source.path);
  return states.filter((source) => source.state === "changed").map((source) => source.path);
}
