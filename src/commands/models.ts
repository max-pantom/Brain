import { Command } from "commander";
import { loadConfig } from "../vault/config.js";
import { createProvider } from "../providers/index.js";

export function modelsCommand() {
  return new Command("models")
    .description("List available models from the configured provider.")
    .action(async () => {
      const { config } = await loadConfig();
      const models = await createProvider(config).listModels();
      console.log("Available models\n");
      for (const model of models) console.log(model.name);
    });
}
