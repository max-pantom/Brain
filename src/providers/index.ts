import type { BrainConfig } from "../vault/config.js";
import { OllamaProvider } from "./ollama.js";

export function createProvider(config: BrainConfig) {
  const apiKey = config.provider.apiKeyEnv ? process.env[config.provider.apiKeyEnv] : undefined;
  return new OllamaProvider({
    baseUrl: config.provider.baseUrl,
    model: config.provider.model,
    apiKey,
    stream: config.provider.stream
  });
}
