import { Command } from "commander";
import { loadConfig } from "../vault/config.js";
import { buildAliasRegistry, writeAliasRegistry } from "../wiki/aliases.js";
import { listMarkdown } from "../vault/search.js";

export function experimentsCommand() {
  return new Command("experiments")
    .description("Show experimental feature flags.")
    .action(async () => {
      const { config } = await loadConfig();
      console.log(JSON.stringify(config.experimental, null, 2));
    });
}

export function weaveCommand() {
  return new Command("weave")
    .description("Run deterministic wiki-weaving checks such as alias detection.")
    .action(async () => {
      const { config, vaultRoot } = await loadConfig();
      if (!config.experimental.wikiWeaving) {
        console.log("Wiki weaving is disabled in brain.config.json.");
        return;
      }
      const registry = await buildAliasRegistry(vaultRoot);
      await writeAliasRegistry(vaultRoot, registry);
      console.log(`Alias groups: ${registry.entries.length}`);
      for (const entry of registry.entries) {
        console.log(`- ${entry.canonical}: ${entry.pages.join(", ")}`);
      }
      console.log("\nUpdated: .brain/aliases.json");
      console.log("Updated: wiki/_system/aliases.md");
    });
}

export function reorganizeCommand() {
  return new Command("reorganize")
    .argument("[target]", "what to reorganize", "wiki")
    .description("Experimental self-refactor report for the wiki.")
    .action(async (target: string) => {
      const { config, vaultRoot } = await loadConfig();
      if (!config.experimental.selfRefactor) {
        console.log("Self-refactor is disabled in brain.config.json.");
        console.log("Set experimental.selfRefactor to true to enable direct reorganization later.");
      }
      const conceptPages = await listMarkdown(vaultRoot, ["wiki/concepts"]);
      const domainPages = await listMarkdown(vaultRoot, ["wiki/domains"]);
      console.log(`Reorganize target: ${target}`);
      console.log(`Concept pages: ${conceptPages.length}`);
      console.log(`Domain pages: ${domainPages.length}`);
      console.log("Current mode: report-only.");
    });
}

export function compressCommand() {
  return new Command("compress")
    .description("Experimental memory compression report.")
    .action(async () => {
      const { config, vaultRoot } = await loadConfig();
      if (!config.experimental.memoryCompression.enabled) {
        console.log("Memory compression is disabled in brain.config.json.");
      }
      const sources = await listMarkdown(vaultRoot, ["wiki/sources"]);
      const domains = await listMarkdown(vaultRoot, ["wiki/domains"]);
      console.log(`Source pages: ${sources.length}`);
      console.log(`Domain pages: ${domains.length}`);
      console.log(`Compression threshold: ${config.experimental.memoryCompression.sourceThreshold} source pages`);
      console.log("Current mode: report-only.");
    });
}
