export type ProviderModel = {
  id: string;
  label: string;
  contextWindow?: number;
};

// OpenRouter model IDs for requested providers
export const AVAILABLE_MODELS: ProviderModel[] = [
  { id: "openai/gpt-5-chat", label: "GPT‑5 Chat" },
  { id: "anthropic/claude-sonnet-4", label: "Claude Sonnet 4" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro" },
  { id: "deepseek/deepseek-r1-0528", label: "DeepSeek R1 0528" },
];

export const DEFAULT_SELECTED_MODEL_IDS = AVAILABLE_MODELS.map((m) => m.id);

export function getModelById(id: string): ProviderModel | undefined {
  return AVAILABLE_MODELS.find((m) => m.id === id);
}


