import "server-only";
import { sql, withDbRetry } from "@/lib/db";

export type AppSettings = {
  max_discount_pct: number;
  min_margin_pct: number;
  code_ttl_minutes: number;
  idle_uplift_occupancy: number;
  visit_cost_brl: number; // custo estimado de uma visita comercial (premissa ilustrativa)
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  max_discount_pct: 30,
  min_margin_pct: 0.2,
  code_ttl_minutes: 30,
  idle_uplift_occupancy: 0.1,
  visit_cost_brl: 180,
};

export const SETTINGS_META: Record<keyof AppSettings, { label: string; help: string; min: number; max: number; step: number }> = {
  max_discount_pct: { label: "Desconto máximo (%)", help: "Nenhuma oferta sugerida passa deste desconto.", min: 5, max: 50, step: 5 },
  min_margin_pct: { label: "Margem mínima por resgate", help: "Ofertas com margem abaixo disto são descartadas (0,20 = 20%).", min: 0.05, max: 0.6, step: 0.05 },
  code_ttl_minutes: { label: "Validade do código (min)", help: "Tempo para o cliente mostrar o código ao caixa.", min: 5, max: 240, step: 5 },
  idle_uplift_occupancy: { label: "Ocupação extra esperada", help: "Premissa da estimativa: fração dos lugares vazios ocupados a mais (0,10 = 10%).", min: 0.01, max: 0.5, step: 0.01 },
  visit_cost_brl: { label: "Custo de uma visita comercial (R$)", help: "Premissa ilustrativa para comparar com o custo de IA.", min: 0, max: 2000, step: 10 },
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await withDbRetry(() => sql<{ key: string; value: unknown }[]>`select key, value from settings`);
  const out = { ...DEFAULT_APP_SETTINGS };
  for (const r of rows) {
    if (r.key in out && typeof r.value === "number") (out as Record<string, number>)[r.key] = r.value;
  }
  return out;
}

export async function saveSetting(key: keyof AppSettings, value: number) {
  const meta = SETTINGS_META[key];
  if (!meta || !Number.isFinite(value) || value < meta.min || value > meta.max) throw new Error("Valor fora do limite permitido");
  await sql`insert into settings (key, value, updated_at) values (${key}, ${sql.json(value)}, now())
            on conflict (key) do update set value = excluded.value, updated_at = now()`;
}
