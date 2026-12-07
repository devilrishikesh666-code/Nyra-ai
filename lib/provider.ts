import OpenAI from "openai";

export type ProviderInfo = {
  provider: "openrouter" | "openai";
  model: string;
  apiKeyConfigured: boolean;
};

/** OpenRouter wins when its key is set; otherwise OpenAI is the fallback. */
export function getProvider(): ProviderInfo {
  if (process.env.OPENROUTER_API_KEY) {
    return {
      provider: "openrouter",
      model: process.env.OPENROUTER_MODEL || "openrouter/auto",
      apiKeyConfigured: true
    };
  }
  return {
    provider: "openai",
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
    apiKeyConfigured: Boolean(process.env.OPENAI_API_KEY)
  };
}

/** Build an OpenAI-compatible client for the active provider, or null if no key. */
export function createClient(): OpenAI | null {
  const info = getProvider();
  if (!info.apiKeyConfigured) return null;
  if (info.provider === "openrouter") {
    return new OpenAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: "https://openrouter.ai/api/v1"
    });
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}
