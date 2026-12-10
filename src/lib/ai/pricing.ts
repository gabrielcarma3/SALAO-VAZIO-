// Preço por milhão de tokens (USD). Conferido na página de preços da Anthropic em 10/12/2026.
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 }, // prompts até 100 mil tokens
  "claude-opus-5-5": { input: 4, output: 20 },
};

export function estimateCostUsd(model: string, inputTokens = 0, outputTokens = 0) {
  const p = PRICES[model] ?? PRICES["claude-sonnet-5-5"];
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}

export function resolveModel(alias: string) {
  if (alias === "smart") return process.env.AI_MODEL_SMART || "claude-sonnet-5-5";
  if (alias === "fast") return process.env.AI_MODEL_FAST || "claude-haiku-5-5";
  return alias;
}
