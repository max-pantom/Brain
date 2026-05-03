import { Command } from "commander";
import { loadConfig } from "../vault/config.js";
import { listMarkdown } from "../vault/search.js";
import { listRawSourceStates, summarizeSourceStates } from "../vault/ledger.js";

export function statusCommand() {
  return new Command("status")
    .description("Show current Brain vault state.")
    .action(async () => {
      const { config, vaultRoot } = await loadConfig();
      const rawSourceStates = await listRawSourceStates(vaultRoot, config);
      const sourceSummary = summarizeSourceStates(rawSourceStates);
      const wikiPages = await listMarkdown(vaultRoot, [config.vault.wikiDir]);
      const outputFiles = await listMarkdown(vaultRoot, [config.vault.outputDir]);

      console.log(`Vault: ${vaultRoot}`);
      console.log(`Provider: ${config.provider.mode === "cloud" ? "Ollama Cloud" : "Local Ollama"}`);
      console.log(`Model: ${config.provider.model}`);
      console.log(`Write mode: ${config.agent.writeMode}`);
      console.log(`Raw sources: ${sourceSummary.total}`);
      console.log(`Ingested: ${sourceSummary.ingested}`);
      console.log(`New: ${sourceSummary.new}`);
      console.log(`Changed: ${sourceSummary.changed}`);
      console.log(`Wiki pages: ${wikiPages.length}`);
      console.log(`Output files: ${outputFiles.length}`);
    });
}
