import { Command } from "commander";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadConfig } from "../vault/config.js";
import { createProvider } from "../providers/index.js";
import { answerFromWiki } from "../agent/ask.js";
import { dateStamp } from "../utils/time.js";

export function askCommand() {
  return new Command("ask")
    .argument("<question>", "question to answer from the maintained wiki")
    .option("--save [path]", "save answer to output/answers/ or a specific output/wiki path")
    .description("Ask a question against the maintained wiki.")
    .action(async (question: string, options: { save?: boolean | string }) => {
      const { config, vaultRoot } = await loadConfig();
      const answer = await answerFromWiki({
        vaultRoot,
        config,
        provider: createProvider(config),
        question
      });
      console.log(answer);

      if (options.save) {
        const target = typeof options.save === "string"
          ? options.save
          : `${config.vault.outputDir}/answers/${dateStamp()}-${slugify(question)}.md`;
        if (!target.startsWith(`${config.vault.outputDir}/`) && !target.startsWith(`${config.vault.wikiDir}/`)) {
          throw new Error("Saved answers must go under output/ or wiki/.");
        }
        const destination = path.join(vaultRoot, target);
        await mkdir(path.dirname(destination), { recursive: true });
        await writeFile(destination, `# ${question}\n\n${answer}\n`, "utf8");
        console.log(`\nSaved: ${target}`);
      }
    });
}

function slugify(input: string) {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "answer";
}
