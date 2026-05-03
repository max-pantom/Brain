import { Command } from "commander";
import { ingestBatch } from "../agent/ingest-run.js";
import { loadConfig } from "../vault/config.js";
import { createProvider } from "../providers/index.js";
import { listRawSourceStates } from "../vault/ledger.js";
import { pruneWiki } from "../wiki/worth.js";

export function ingestAllCommand() {
  return new Command("ingest-all")
    .option("--prune", "run local worthiness pruning after ingest")
    .description("Ingest raw files that have not been processed before.")
    .action(async (options: { prune?: boolean }) => {
      await runBatch("new", Boolean(options.prune));
    });
}

export function ingestChangedCommand() {
  return new Command("ingest-changed")
    .description("Ingest raw files whose content hash changed.")
    .action(async () => {
      await runBatch("changed");
    });
}

export function ingestForceCommand() {
  return new Command("ingest-force")
    .description("Re-ingest every raw file, even already ingested files.")
    .action(async () => {
      await runBatch("all");
    });
}

async function runBatch(mode: "new" | "changed" | "all", pruneAfter = false) {
  const { config, vaultRoot } = await loadConfig();
  const states = await listRawSourceStates(vaultRoot, config);
  const selected = states.filter((source) => {
    if (mode === "new") return source.state === "new";
    if (mode === "changed") return source.state === "changed";
    return true;
  });

  if (!selected.length) {
    console.log("No sources to ingest.");
    return;
  }

  await ingestBatch({
    vaultRoot,
    config,
    provider: createProvider(config),
    sourcePaths: selected.map((source) => source.path)
  });

  if (pruneAfter || config.experimental.wikiWorthiness.autoPruneEmptyPages || config.experimental.wikiWorthiness.autoPruneWeakPages) {
    const result = await pruneWiki({
      vaultRoot,
      config,
      delete: false,
      emptyOnly: config.experimental.wikiWorthiness.autoPruneEmptyPages && !config.experimental.wikiWorthiness.autoPruneWeakPages,
      weakOnly: config.experimental.wikiWorthiness.autoPruneWeakPages && !config.experimental.wikiWorthiness.autoPruneEmptyPages,
      orphansOnly: false
    });
    console.log(`Pruned to trash: ${result.touched.length}`);
  }
}
