import "server-only";
import { generateText, Output, type ModelMessage } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { env } from "@/lib/env";
import type { z } from "zod";
import { sql } from "@/lib/db";
import { getActivePrompt, type PromptVersion } from "./prompts";
import { renderTemplate } from "./defaults";
import { estimateCostUsd, resolveModel } from "./pricing";
import { SCHEMAS, type PromptKey } from "./schemas";
import { MOCKS } from "./mocks";

export const isMock = () => env("AI_MOCK") === "1" || !env("ANTHROPIC_API_KEY");

/** Provedor criado com a chave lida de forma tolerante (nome em qualquer caixa, sem espaços). */
export const anthropic = (model: string) => createAnthropic({ apiKey: env("ANTHROPIC_API_KEY") })(model);

type RunArgs<K extends PromptKey> = {
  key: K;
  vars: Record<string, string>;
  image?: { data: Buffer; mediaType: string };
  restaurantId?: string | null;
  /** Validação extra além do schema (ex.: chosen_id precisa existir). Retorna mensagem de erro ou null. */
  check?: (out: z.infer<(typeof SCHEMAS)[K]>) => string | null;
  fallback: () => z.infer<(typeof SCHEMAS)[K]>;
  /** Usa uma versão específica (teste no /admin) em vez da ativa. */
  promptOverride?: PromptVersion;
  timeoutMs?: number;
};

export type RunResult<T> = { output: T; usedFallback: boolean; promptVersionId: string | null; error: string | null };

export async function logRun(r: {
  key: string;
  promptVersionId: string | null;
  restaurantId?: string | null;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  schemaValid: boolean;
  retried: boolean;
  usedFallback: boolean;
  error?: string | null;
}) {
  try {
    await sql`insert into ai_runs (key, prompt_version_id, restaurant_id, model, input_tokens, output_tokens, latency_ms,
              cost_usd, schema_valid, retried, used_fallback, error)
      values (${r.key}, ${r.promptVersionId || null}, ${r.restaurantId ?? null}, ${r.model}, ${r.inputTokens ?? null},
              ${r.outputTokens ?? null}, ${r.latencyMs}, ${estimateCostUsd(r.model, r.inputTokens, r.outputTokens)},
              ${r.schemaValid}, ${r.retried}, ${r.usedFallback}, ${r.error?.slice(0, 500) ?? null})`;
  } catch (e) {
    console.error("[ai_runs] falha ao registrar", e);
  }
}

export function buildMessages(prompt: PromptVersion, vars: Record<string, string>, image?: RunArgs<PromptKey>["image"]): ModelMessage[] {
  const text = renderTemplate(prompt.user_template, vars);
  return [
    {
      role: "user",
      content: image
        ? [
            { type: "text", text },
            { type: "file", data: image.data, mediaType: image.mediaType },
          ]
        : [{ type: "text", text }],
    },
  ];
}

/** Pipeline padrão: prompt ativo → chamada → validação → 1 nova tentativa → fallback. Sempre registra em ai_runs. */
export async function runStructured<K extends PromptKey>(args: RunArgs<K>): Promise<RunResult<z.infer<(typeof SCHEMAS)[K]>>> {
  type Out = z.infer<(typeof SCHEMAS)[K]>;
  const schema = SCHEMAS[args.key] as unknown as z.ZodType<Out>;
  const prompt = args.promptOverride ?? (await getActivePrompt(args.key));
  const model = resolveModel(prompt.model);
  const started = Date.now();

  if (isMock()) {
    const mock = (MOCKS[args.key] as (v: Record<string, string>) => Out)(args.vars);
    await new Promise((r) => setTimeout(r, 400));
    await logRun({ key: args.key, promptVersionId: prompt.id, restaurantId: args.restaurantId, model: "mock", latencyMs: Date.now() - started, schemaValid: true, retried: false, usedFallback: false });
    return { output: mock, usedFallback: false, promptVersionId: prompt.id || null, error: null };
  }

  let messages = buildMessages(prompt, args.vars, args.image);
  let lastError: string | null = null;
  let inTok = 0;
  let outTok = 0;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await generateText({
        model: anthropic(model),
        system: prompt.system_prompt,
        messages,
        temperature: Number(prompt.temperature),
        output: Output.object({ schema }),
        maxRetries: 1,
        timeout: args.timeoutMs ?? 25_000,
      });
      inTok += res.usage?.inputTokens ?? 0;
      outTok += res.usage?.outputTokens ?? 0;
      const parsed = schema.safeParse(res.output);
      const extra = parsed.success ? args.check?.(parsed.data) ?? null : null;
      if (parsed.success && !extra) {
        await logRun({ key: args.key, promptVersionId: prompt.id, restaurantId: args.restaurantId, model, inputTokens: inTok, outputTokens: outTok, latencyMs: Date.now() - started, schemaValid: true, retried: attempt > 0, usedFallback: false });
        return { output: parsed.data, usedFallback: false, promptVersionId: prompt.id || null, error: null };
      }
      lastError = extra ?? (parsed.success ? "validação" : parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
    // segunda tentativa: devolve o erro para o modelo corrigir
    messages = [
      ...messages,
      { role: "user", content: [{ type: "text", text: `Sua resposta anterior foi rejeitada pela validação: ${lastError}. Corrija e responda novamente seguindo exatamente o formato e as regras.` }] },
    ];
  }

  await logRun({ key: args.key, promptVersionId: prompt.id, restaurantId: args.restaurantId, model, inputTokens: inTok, outputTokens: outTok, latencyMs: Date.now() - started, schemaValid: false, retried: true, usedFallback: true, error: lastError });
  return { output: args.fallback(), usedFallback: true, promptVersionId: prompt.id || null, error: lastError };
}
