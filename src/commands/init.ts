import { Command } from "commander";
import prompts from "prompts";
import { initVault } from "../vault/init.js";

export function initCommand() {
  return new Command("init")
    .argument("[vault]", "vault path", ".")
    .option("--provider <provider>", "ollama-cloud or ollama-local", "ollama-cloud")
    .option("--model <model>", "model name")
    .description("Create a Brain vault.")
    .action(async (vaultArg: string, options: { provider: "ollama-cloud" | "ollama-local"; model?: string }) => {
      const interactive = process.stdout.isTTY && !options.model;
      let answers: { model?: string } = {};
      if (interactive) {
        answers = await prompts([
            {
              type: "text",
              name: "model",
              message: "Model",
              initial: options.provider === "ollama-local" ? "llama3.2" : "gpt-oss:120b"
            }
          ]);
      }

      const model = options.model ?? answers.model ?? (options.provider === "ollama-local" ? "llama3.2" : "gpt-oss:120b");
      const { vaultRoot, config } = await initVault({ vault: vaultArg, provider: options.provider, model });

      console.log(`Initialized Brain vault at ${vaultRoot}`);
      console.log(`Provider: ${config.provider.mode === "cloud" ? "Ollama Cloud" : "Local Ollama"}`);
      console.log(`Model: ${config.provider.model}`);
      console.log(`Write mode: ${config.agent.writeMode}`);
    });
}
