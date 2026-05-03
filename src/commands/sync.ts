import { Command } from "commander";
import { ingestBatch } from "../agent/ingest-run.js";
import { createProvider } from "../providers/index.js";
import { loadConfig } from "../vault/config.js";
import { listRawSourceStates } from "../vault/ledger.js";
import { buildAliasRegistry, writeAliasRegistry } from "../wiki/aliases.js";
import { pruneWiki, renderWorthReport } from "../wiki/worth.js";

export function syncCommand() {
  return new Command("sync")
    .description("Run incremental sync: ingest new sources, weave aliases, prune weak pages.")
    .action(async () => {
      const { config, vaultRoot } = await loadConfig();
      const states = await listRawSourceStates(vaultRoot, config);
      const fresh = states.filter((source) => source.state === "new").map((source) => source.path);

      if (fresh.length) {
        await ingestBatch({
          vaultRoot,
          config,
          provider: createProvider(config),
          sourcePaths: fresh
        });
      } else {
        console.log("No new sources to ingest.");
      }

      if (config.experimental.wikiWeaving) {
        const registry = await buildAliasRegistry(vaultRoot);
        await writeAliasRegistry(vaultRoot, registry);
        console.log(`Alias groups: ${registry.entries.length}`);
      }

      if (config.experimental.wikiWorthiness.enabled) {
        const result = await pruneWiki({
          vaultRoot,
          config,
          delete: false,
          emptyOnly: false,
          weakOnly: false,
          orphansOnly: false
        });
        console.log(renderWorthReport(result.report));
        console.log(`Moved to trash: ${result.touched.length}`);
      }
    });
}
