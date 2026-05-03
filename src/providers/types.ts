export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ChatResult = {
  content: string;
  raw?: unknown;
};

export type ModelInfo = {
  name: string;
  modifiedAt?: string;
  size?: number;
};

export type ProviderStatus = {
  ok: boolean;
  message: string;
};

export type ProviderConfig = {
  baseUrl: string;
  model: string;
  apiKey?: string;
  stream?: boolean;
};

export interface LLMProvider {
  name: string;
  chat(messages: ChatMessage[]): Promise<ChatResult>;
  listModels(): Promise<ModelInfo[]>;
  validateConfig(): Promise<ProviderStatus>;
}
