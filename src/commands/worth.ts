import { Command } from "commander";
import { loadConfig } from "../vault/config.js";
import { buildWorthReport, pruneWiki, renderWorthReport } from "../wiki/worth.js";

export function worthCommand() {
  return new Command("worth")
    .description("Show wiki worthiness and health report.")
    .action(async () => {
      const { config, vaultRoot } = await loadConfig();
      console.log(renderWorthReport(await buildWorthReport(vaultRoot, config)));
    });
}

export function pruneCommand() {
  return new Command("prune")
    .option("--delete", "hard delete instead of moving to wiki/_trash")
    .option("--empty", "only prune empty pages")
    .option("--weak", "only prune weak pages")
    .option("--orphans", "only prune orphan pages")
    .description("Move weak wiki pages to trash by default.")
    .action(async (options: { delete?: boolean; empty?: boolean; weak?: boolean; orphans?: boolean }) => {
      const { config, vaultRoot } = await loadConfig();
      const result = await pruneWiki({
        vaultRoot,
        config,
        delete: Boolean(options.delete),
        emptyOnly: Boolean(options.empty),
        weakOnly: Boolean(options.weak),
        orphansOnly: Boolean(options.orphans)
      });

      if (!result.touched.length) {
        console.log("No pages pruned.");
        return;
      }

      console.log(`${options.delete ? "Deleted" : "Moved to trash"} ${result.touched.length} page${result.touched.length === 1 ? "" : "s"}:\n`);
      for (const item of result.touched) console.log(`- ${item}`);
    });
}

export function cleanCommand() {
  return new Command("clean")
    .description("Run local cleanup: weave aliases and prune weak pages to trash.")
    .action(async () => {
      const { config, vaultRoot } = await loadConfig();
      const result = await pruneWiki({
        vaultRoot,
        config,
        delete: false,
        emptyOnly: false,
        weakOnly: false,
        orphansOnly: false
      });
      console.log(renderWorthReport(result.report));
      console.log(`\nMoved to trash: ${result.touched.length}`);
    });
}
