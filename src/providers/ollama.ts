import type { ChatMessage, ChatResult, LLMProvider, ModelInfo, ProviderConfig, ProviderStatus } from "./types.js";

type OllamaChatResponse = {
  message?: {
    content?: string;
  };
};

type OllamaTagsResponse = {
  models?: Array<{
    name?: string;
    model?: string;
    modified_at?: string;
    size?: number;
  }>;
};

export class OllamaProvider implements LLMProvider {
  name = "ollama";

  constructor(private readonly config: ProviderConfig) {}

  async chat(messages: ChatMessage[]): Promise<ChatResult> {
    const res = await fetch(`${this.config.baseUrl}/chat`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model: this.config.model,
        messages,
        stream: false
      })
    });

    if (!res.ok) {
      throw new Error(`Ollama request failed: ${res.status} ${await res.text()}`);
    }

    const raw = (await res.json()) as OllamaChatResponse;
    return { content: raw.message?.content ?? "", raw };
  }

  async listModels(): Promise<ModelInfo[]> {
    const res = await fetch(`${this.config.baseUrl}/tags`, {
      method: "GET",
      headers: this.headers(false)
    });

    if (!res.ok) {
      throw new Error(`Ollama model list failed: ${res.status} ${await res.text()}`);
    }

    const raw = (await res.json()) as OllamaTagsResponse;
    return (raw.models ?? [])
      .map((model) => ({
        name: model.name ?? model.model ?? "",
        modifiedAt: model.modified_at,
        size: model.size
      }))
      .filter((model) => model.name.length > 0);
  }

  async validateConfig(): Promise<ProviderStatus> {
    try {
      await this.listModels();
      return { ok: true, message: "connected" };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, message };
    }
  }

  private headers(includeContentType = true) {
    return {
      ...(includeContentType ? { "Content-Type": "application/json" } : {}),
      ...(this.config.apiKey ? { Authorization: `Bearer ${this.config.apiKey}` } : {})
    };
  }
}
