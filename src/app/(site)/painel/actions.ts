"use server";
import { sql } from "@/lib/db";
import { requireOwnedRestaurant } from "@/lib/restaurants";
import { restaurantMetrics } from "@/lib/metrics";
import { runStructured } from "@/lib/ai/run";
import { fallbackInsight } from "@/lib/ai/mocks";
import { allowIp } from "@/lib/ratelimit";
import { normalizeRedeemCode } from "@/lib/codes";
import { KIND_LABEL, PIECE_LABEL } from "@/lib/labels";
import type { InsightOutput } from "@/lib/ai/schemas";

export async function generateInsightAction(restaurantId: string): Promise<{ ok: true; insight: InsightOutput; usedFallback: boolean } | { ok: false; error: string }> {
  const r = await requireOwnedRestaurant(restaurantId);
  if (!(await allowIp("ai_insight", 40, 3600))) return { ok: false, error: "Limite de análises atingido. Tente mais tarde." };
  const m = await restaurantMetrics(restaurantId);
  const metrics = {
    periodo: "últimos 7 dias",
    scans: m.scans,
    ativacoes: m.activations,
    resgates: m.redemptions,
    receita_registrada: `R$ ${(m.revenueCents / 100).toFixed(2)}`,
    novos_clientes_comer_fora: m.newCustomers,
    semana_anterior: { scans: m.prev.scans, ativacoes: m.prev.activations, resgates: m.prev.redemptions },
    taxa_escaneou_ativou: m.scans ? `${Math.round((m.activations / m.scans) * 100)}%` : "sem dados",
    por_peca: m.byPiece.map((p) => ({ peca: PIECE_LABEL[p.kind], scans: p.scans, ativacoes: p.activations, resgates: p.redemptions })),
  };
  const vars = { name: r.name, kind: KIND_LABEL[r.kind] ?? r.kind, metrics_json: JSON.stringify(metrics) };
  const ai = await runStructured({ key: "weekly_insight", restaurantId, vars, fallback: () => fallbackInsight({ metrics_json: JSON.stringify({ scans: m.scans }) }) });
  await sql`insert into insights (restaurant_id, week_start, metrics, content, used_fallback)
            values (${restaurantId}, date_trunc('week', now())::date, ${sql.json(metrics)}, ${sql.json(ai.output)}, ${ai.usedFallback})`;
  return { ok: true, insight: ai.output, usedFallback: ai.usedFallback };
}

export type RedeemResult =
  | { ok: true; status: "valid"; offerTitle: string; firstName: string | null; isNew: boolean }
  | { ok: false; status: "used" | "expired" | "not_found" | "invalid"; message: string };

export async function redeemAction(restaurantId: string, rawCode: string, billBrl?: string): Promise<RedeemResult> {
  await requireOwnedRestaurant(restaurantId);
  const code = normalizeRedeemCode(rawCode);
  if (code.length !== 6) return { ok: false, status: "invalid", message: "O código tem 6 caracteres." };
  if (!(await allowIp("redeem", 60, 600))) return { ok: false, status: "invalid", message: "Muitas tentativas. Aguarde um pouco." };
  const bill = billBrl ? Math.round(Number(billBrl.replace(/\./g, "").replace(",", ".")) * 100) : null;
  const billCents = bill && Number.isFinite(bill) && bill > 0 && bill < 10_000_00 ? bill : null;

  const [a] = await sql<{ id: string; expires_at: Date; first_name: string | null; is_new_to_comer_fora: boolean; title: string }[]>`
    select a.id, a.expires_at, a.first_name, a.is_new_to_comer_fora, o.title
    from activations a join offers o on o.id = a.offer_id
    where a.restaurant_id = ${restaurantId} and a.redeem_code = ${code} and a.redeemed_at is null
    limit 1`;
  if (!a) {
    const [used] = await sql`select 1 from activations where restaurant_id = ${restaurantId} and redeem_code = ${code} and redeemed_at is not null limit 1`;
    return used
      ? { ok: false, status: "used", message: "Este código já foi utilizado." }
      : { ok: false, status: "not_found", message: "Código não encontrado para este restaurante." };
  }
  if (a.expires_at.getTime() < Date.now()) return { ok: false, status: "expired", message: "Código expirado. Peça para o cliente gerar outro no QR." };
  const updated = await sql`update activations set redeemed_at = now(), bill_cents = ${billCents} where id = ${a.id} and redeemed_at is null returning id`;
  if (!updated.length) return { ok: false, status: "used", message: "Este código já foi utilizado." };
  return { ok: true, status: "valid", offerTitle: a.title, firstName: a.first_name, isNew: a.is_new_to_comer_fora };
}
