import "server-only";
import { sql } from "@/lib/db";
import { DEFAULT_PROMPTS } from "./defaults";
import type { PromptKey } from "./schemas";

export type PromptVersion = {
  id: string;
  key: PromptKey;
  version: number;
  model: string;
  temperature: number;
  system_prompt: string;
  user_template: string;
  notes: string | null;
  is_active: boolean;
  last_test_ok_at: Date | null;
  created_at: Date;
};

const cache = new Map<PromptKey, { at: number; v: PromptVersion }>();

export function clearPromptCache() {
  cache.clear();
}

export async function getActivePrompt(key: PromptKey): Promise<PromptVersion> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.v;
  const [row] = await sql<PromptVersion[]>`
    select id, key, version, model, temperature::float as temperature, system_prompt, user_template, notes,
           is_active, last_test_ok_at, created_at
    from prompt_versions where key = ${key} and is_active limit 1`;
  if (row) {
    cache.set(key, { at: Date.now(), v: row });
    return row;
  }
  // Banco ainda sem prompts: usa o padrão em memória (não quebra a tela).
  const d = DEFAULT_PROMPTS.find((p) => p.key === key)!;
  return {
    id: "",
    key,
    version: 1,
    model: d.model,
    temperature: d.temperature,
    system_prompt: d.system,
    user_template: d.template,
    notes: d.notes,
    is_active: true,
    last_test_ok_at: null,
    created_at: new Date(),
  };
}

export async function listPromptVersions(key: PromptKey) {
  return sql<PromptVersion[]>`
    select id, key, version, model, temperature::float as temperature, system_prompt, user_template, notes,
           is_active, last_test_ok_at, created_at
    from prompt_versions where key = ${key} order by version desc`;
}
