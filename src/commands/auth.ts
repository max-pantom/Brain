import { Command } from "commander";
import { loadConfig } from "../vault/config.js";
import { createProvider } from "../providers/index.js";

export function authCommand() {
  const command = new Command("auth").description("Check provider credentials.");

  command
    .command("check")
    .description("Validate configured provider credentials.")
    .action(async () => {
      const { config } = await loadConfig();
      const apiKey = config.provider.apiKeyEnv ? process.env[config.provider.apiKeyEnv] : undefined;
      const provider = createProvider(config);
      const status = await provider.validateConfig();

      console.log(`Provider: ${config.provider.mode === "cloud" ? "Ollama Cloud" : "Local Ollama"}`);
      console.log(`Base URL: ${config.provider.baseUrl}`);
      console.log(`API key: ${config.provider.apiKeyEnv ? (apiKey ? "found" : "missing") : "not required"}`);
      console.log(`Status: ${status.ok ? "connected" : status.message}`);
    });

  return command;
}
