import "server-only";
import { sql, withDbRetry } from "@/lib/db";
import { SCHEMA_SQL, SCHEMA_VERSION } from "./schema.sql";
import { DEFAULT_PROMPTS, PROMPT_PROPOSALS } from "@/lib/ai/defaults";
import { DEFAULT_APP_SETTINGS } from "@/lib/settings";
import { DEMO_SLUG, seedDemoRestaurant, seedNetwork } from "@/lib/demo/seed";
import { clearPromptCache } from "@/lib/ai/prompts";

/** Prepara o banco: cria as tabelas, as travas padrão, os prompts v1, a demo e a rede simulada. Idempotente. */
export async function setupDatabase(opts: { reseedNetwork?: boolean } = {}) {
  const log: string[] = [];
  await sql.unsafe(SCHEMA_SQL);
  await sql`insert into schema_meta (id, version) values (1, ${SCHEMA_VERSION})
            on conflict (id) do update set version = excluded.version, applied_at = now()`;
  log.push("Tabelas criadas/atualizadas");

  for (const [key, value] of Object.entries(DEFAULT_APP_SETTINGS)) {
    await sql`insert into settings (key, value) values (${key}, ${sql.json(value)}) on conflict (key) do nothing`;
  }
  log.push("Travas padrão garantidas");

  for (const p of DEFAULT_PROMPTS) {
    const [exists] = await sql`select 1 from prompt_versions where key = ${p.key} limit 1`;
    if (!exists) {
      await sql`insert into prompt_versions (key, version, model, temperature, system_prompt, user_template, notes, is_active, last_test_ok_at)
                values (${p.key}, 1, ${p.model}, ${p.temperature}, ${p.system}, ${p.template}, ${p.notes}, true, now())`;
    }
  }
  for (const p of PROMPT_PROPOSALS) {
    const [exists] = await sql`select 1 from prompt_versions where key = ${p.key} and notes = ${p.notes} limit 1`;
    if (!exists) {
      const [{ next }] = await sql<{ next: number }[]>`select coalesce(max(version), 0) + 1 as next from prompt_versions where key = ${p.key}`;
      await sql`insert into prompt_versions (key, version, model, temperature, system_prompt, user_template, notes, is_active)
                values (${p.key}, ${next}, ${p.model}, ${p.temperature}, ${p.system}, ${p.template}, ${p.notes}, false)`;
      log.push(`Proposta de nova versão criada para ${p.key} (v${next}, inativa: teste antes de ativar)`);
    }
  }
  clearPromptCache();
  log.push("Prompts v1 garantidos");

  const [demo] = await sql`select 1 from restaurants where slug = ${DEMO_SLUG}`;
  if (!demo) {
    await seedDemoRestaurant();
    log.push("Cantina da Márcia criada");
  }

  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from restaurants where is_seed`;
  if (n === 0 || opts.reseedNetwork) {
    const res = await seedNetwork();
    log.push(`Rede simulada: ${res.restaurants} restaurantes, ${res.scans} escaneamentos, ${res.activations} ativações`);
  }
  return log;
}

export async function databaseStatus() {
  try {
    return await withDbRetry(databaseStatusRaw);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const missingTable = /relation .* does not exist/.test(msg);
    return { connected: missingTable, ready: false, version: null as number | null, error: missingTable ? null : msg };
  }
}

async function databaseStatusRaw(): Promise<{ connected: boolean; ready: boolean; version: number | null; error?: string | null }> {
  const [meta] = await sql<{ version: number }[]>`select version from schema_meta where id = 1`;
  return { connected: true, ready: Boolean(meta), version: meta?.version ?? null };
}
