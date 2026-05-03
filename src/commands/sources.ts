import { Command } from "commander";
import { loadConfig } from "../vault/config.js";
import { listRawSourceStates, summarizeSourceStates } from "../vault/ledger.js";

export function sourcesCommand() {
  return new Command("sources")
    .option("--new", "show only new sources")
    .option("--changed", "show only changed sources")
    .description("Show raw source ingest state.")
    .action(async (options: { new?: boolean; changed?: boolean }) => {
      const { config, vaultRoot } = await loadConfig();
      const states = await listRawSourceStates(vaultRoot, config);
      const summary = summarizeSourceStates(states);
      const filtered = states.filter((source) => {
        if (options.new) return source.state === "new";
        if (options.changed) return source.state === "changed";
        return true;
      });

      console.log("Sources\n");
      console.log(`Total raw files: ${summary.total}`);
      console.log(`Ingested: ${summary.ingested}`);
      console.log(`New: ${summary.new}`);
      console.log(`Changed: ${summary.changed}`);
      console.log("Ignored: 0");

      if (filtered.length) {
        console.log("\nFiles:");
        for (const source of filtered) console.log(`${source.state.padEnd(8)} ${source.path}`);
      }
    });
}
