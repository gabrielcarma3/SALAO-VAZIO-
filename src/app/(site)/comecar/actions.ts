"use server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { addOwnerGrant, newToken, sha256 } from "@/lib/auth/session";
import { allowIp } from "@/lib/ratelimit";
import { slugify, pieceCode } from "@/lib/codes";
import { getMenu, requireOwnedRestaurant } from "@/lib/restaurants";
import { generateCandidates, formatDays, formatHours, type Candidate, type EngineItem, type Category } from "@/lib/offers/engine";
import { getSettings } from "@/lib/settings";
import { runStructured } from "@/lib/ai/run";
import { fallbackKitCopy } from "@/lib/ai/mocks";
import { CATEGORIES, type KitCopyOutput } from "@/lib/ai/schemas";
import { KIND_LABEL, TONE_LABEL } from "@/lib/labels";
import { PIECE_KINDS } from "@/lib/demo/seed";

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

const restaurantInput = z.object({
  name: z.string().trim().min(2, "Informe o nome da casa").max(60),
  kind: z.enum(["executivo", "pizzaria", "japones", "bar", "hamburgueria", "cafe", "vegetariano", "outro"]),
  neighborhood: z.string().trim().min(2, "Informe o bairro").max(40),
  city: z.string().trim().min(2).max(40),
  seats: z.coerce.number().int().min(4, "Mínimo de 4 lugares").max(500),
  avgTicket: z.coerce.number().min(5, "Ticket médio mínimo de R$ 5").max(1000),
  cmvPct: z.coerce.number().min(5).max(90),
  tone: z.enum(["acolhedor", "jovem", "sofisticado", "divertido"]),
  startedAt: z.coerce.number().optional(),
});

export async function createRestaurantAction(input: z.input<typeof restaurantInput>): Promise<{ ok: true; id: string } | Fail> {
  const parsed = restaurantInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dados inválidos");
  if (!(await allowIp("create_restaurant", 40, 3600))) return fail("Muitos restaurantes criados a partir desta rede. Tente mais tarde.");
  const d = parsed.data;
  const token = newToken();
  const slug = `${slugify(d.name) || "restaurante"}-${pieceCode().toLowerCase().slice(0, 5)}`;
  // início do cadastro: quando a pessoa abriu o assistente (limitado a 2 h para trás, por segurança)
  const started = d.startedAt && Date.now() - d.startedAt < 2 * 3600_000 && d.startedAt <= Date.now() ? new Date(d.startedAt) : new Date();
  const [r] = await sql<{ id: string }[]>`
    insert into restaurants (owner_token_hash, name, slug, kind, neighborhood, city, seats, avg_ticket_cents, cmv_pct, tone, onboarding_started_at)
    values (${sha256(token)}, ${d.name}, ${slug}, ${d.kind}, ${d.neighborhood}, ${d.city}, ${d.seats}, ${Math.round(d.avgTicket * 100)},
            ${d.cmvPct / 100}, ${d.tone}, ${started})
    returning id`;
  await addOwnerGrant(r.id, token);
  return { ok: true, id: r.id };
}

const slotsInput = z.array(z.object({ dow: z.number().int().min(0).max(6), hour: z.number().int().min(0).max(23) })).max(168);

export async function saveIdleSlotsAction(restaurantId: string, slots: z.input<typeof slotsInput>): Promise<{ ok: true } | Fail> {
  const parsed = slotsInput.safeParse(slots);
  if (!parsed.success) return fail("Horários inválidos");
  await requireOwnedRestaurant(restaurantId);
  await sql`update restaurants set idle_slots = ${sql.json(parsed.data)} where id = ${restaurantId}`;
  return { ok: true };
}

const menuInput = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().max(160).nullable().optional(),
      category: z.enum(CATEGORIES),
      priceCents: z.number().int().min(0).max(200000).nullable(),
      confidence: z.enum(["alta", "media", "baixa"]).default("alta"),
      edited: z.boolean().default(false),
    }),
  )
  .min(1, "O cardápio precisa de pelo menos 1 item")
  .max(120);

export async function saveMenuAction(restaurantId: string, items: z.input<typeof menuInput>): Promise<{ ok: true } | Fail> {
  const parsed = menuInput.safeParse(items);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Cardápio inválido");
  await requireOwnedRestaurant(restaurantId);
  await sql.begin(async (tx) => {
    await tx`delete from menu_items where restaurant_id = ${restaurantId}`;
    const rows = parsed.data.map((it, i) => ({
      restaurant_id: restaurantId,
      name: it.name,
      description: it.description ?? null,
      category: it.category,
      price_cents: it.priceCents,
      confidence: it.confidence,
      edited_by_owner: it.edited,
      position: i,
    }));
    await tx`insert into menu_items ${tx(rows)}`;
  });
  return { ok: true };
}

export type OfferSuggestion = {
  chosenId: string;
  rationale: string;
  ownerTip: string;
  usedFallback: boolean;
  candidates: Candidate[];
  rejected: { id: string; title: string; marginPct: number; reason: string }[];
  window: { label: string; idleHoursPerWeek: number; usedDefault: boolean };
  warning: string | null;
};

async function buildEngine(restaurantId: string) {
  const r = await requireOwnedRestaurant(restaurantId);
  const menu = await getMenu(restaurantId);
  const settings = await getSettings();
  const items: EngineItem[] = menu.map((m) => ({ name: m.name, category: m.category as Category, priceCents: m.price_cents }));
  const result = generateCandidates(
    { seats: r.seats, avgTicketCents: r.avg_ticket_cents, cmvPct: r.cmv_pct, idleSlots: r.idle_slots },
    items,
    { maxDiscountPct: settings.max_discount_pct, minMarginPct: settings.min_margin_pct, idleUpliftOccupancy: settings.idle_uplift_occupancy },
  );
  return { r, menu, result };
}

export async function suggestOfferAction(restaurantId: string): Promise<({ ok: true } & OfferSuggestion) | Fail> {
  if (!(await allowIp("ai_offer", 60, 3600))) return fail("Limite de sugestões atingido. Tente em alguns minutos.");
  const { r, result } = await buildEngine(restaurantId);
  const w = result.window;
  const windowLabel = `${formatDays(w.days)}, ${formatHours(w.startHour, w.endHour)}`;
  if (!result.valid.length) return fail(result.warning ?? "Nenhuma oferta segura para esse custo de mercadoria.");

  const brief = result.valid.slice(0, 8).map((c) => ({
    id: c.id,
    titulo: c.title,
    margem_por_resgate: `${Math.round(c.marginPct * 100)}%`,
    clientes_extras_estimados_por_semana: c.estExtraCustomersPerWeek,
    lucro_bruto_extra_estimado_por_semana: `R$ ${(c.estWeeklyContributionCents / 100).toFixed(0)}`,
    desconto_equivalente_na_conta: `${Math.round(c.effectiveDiscountPct * 100)}%`,
  }));
  const ids = new Set(brief.map((b) => b.id));
  const ai = await runStructured({
    key: "offer_choice",
    restaurantId,
    vars: {
      restaurant_json: JSON.stringify({ nome: r.name, tipo: KIND_LABEL[r.kind] ?? r.kind, bairro: r.neighborhood, lugares: r.seats, ticket_medio: `R$ ${(r.avg_ticket_cents / 100).toFixed(0)}` }),
      idle_summary: `${windowLabel} (${w.idleHoursPerWeek} horas vazias por semana)`,
      candidates_json: JSON.stringify(brief),
    },
    check: (o) => (ids.has(o.chosen_id) ? null : `chosen_id "${o.chosen_id}" não está entre as candidatas: ${[...ids].join(", ")}`),
    fallback: () => ({
      chosen_id: result.valid[0].id,
      rationale: `Entre as opções seguras, esta é a que mais gera lucro bruto extra estimado por semana no seu horário vazio (${windowLabel}).`,
      owner_tip: "Coloque o display de mesa onde o cliente se senta primeiro e peça ao garçom para mencionar a oferta.",
    }),
  });

  await sql`update offers set status = 'arquivada' where restaurant_id = ${restaurantId} and status = 'sugerida'`;
  const c = result.valid.find((x) => x.id === ai.output.chosen_id)!;
  await insertOffer(restaurantId, c, "sugerida", ai.output.rationale, ai.output.owner_tip);

  return {
    ok: true,
    chosenId: c.id,
    rationale: ai.output.rationale,
    ownerTip: ai.output.owner_tip,
    usedFallback: ai.usedFallback,
    candidates: result.valid,
    rejected: result.rejected,
    window: { label: windowLabel, idleHoursPerWeek: w.idleHoursPerWeek, usedDefault: w.usedDefault },
    warning: result.warning,
  };
}

async function insertOffer(restaurantId: string, c: Candidate, status: string, rationale: string | null, tip: string | null) {
  const [o] = await sql<{ id: string }[]>`
    insert into offers (restaurant_id, kind, title, conditions, category, discount_pct, discount_cents, min_ticket_cents, days,
      start_hour, end_hour, margin_pct, est_weekly_revenue_cents, ai_rationale, owner_tip, status)
    values (${restaurantId}, ${c.kind}, ${c.title}, ${c.conditions}, ${c.category}, ${c.discountPct}, ${c.discountCents}, ${c.minTicketCents},
      ${c.days}, ${c.startHour}, ${c.endHour}, ${c.marginPct}, ${c.estWeeklyRevenueCents}, ${rationale}, ${tip}, ${status})
    returning id`;
  return o.id;
}

/** Aprova uma candidata. Os números são recalculados no servidor: nada do navegador é confiável. */
export async function approveOfferAction(restaurantId: string, candidateId: string): Promise<{ ok: true; offerId: string } | Fail> {
  const { result } = await buildEngine(restaurantId);
  const c = result.valid.find((x) => x.id === candidateId);
  if (!c) return fail("Essa oferta não passou nas regras de margem. Escolha outra.");
  const [suggested] = await sql<{ id: string; ai_rationale: string | null; owner_tip: string | null; title: string }[]>`
    select id, ai_rationale, owner_tip, title from offers where restaurant_id = ${restaurantId} and status = 'sugerida' order by created_at desc limit 1`;
  const sameAsAi = suggested && suggested.title === c.title;
  let offerId = "";
  await sql.begin(async (tx) => {
    await tx`update offers set status = 'arquivada' where restaurant_id = ${restaurantId} and status in ('ativa','sugerida')`;
    const [o] = await tx<{ id: string }[]>`
      insert into offers (restaurant_id, kind, title, conditions, category, discount_pct, discount_cents, min_ticket_cents, days,
        start_hour, end_hour, margin_pct, est_weekly_revenue_cents, ai_rationale, owner_tip, status)
      values (${restaurantId}, ${c.kind}, ${c.title}, ${c.conditions}, ${c.category}, ${c.discountPct}, ${c.discountCents}, ${c.minTicketCents},
        ${c.days}, ${c.startHour}, ${c.endHour}, ${c.marginPct}, ${c.estWeeklyRevenueCents},
        ${sameAsAi ? suggested.ai_rationale : "Escolhida pelo dono entre as opções seguras."}, ${sameAsAi ? suggested.owner_tip : null}, 'ativa')
      returning id`;
    offerId = o.id;
  });
  return { ok: true, offerId };
}

export type KitResult = { kitId: string; copy: KitCopyOutput; usedFallback: boolean; pieces: { id: string; kind: string; code: string }[]; elapsedSeconds: number };

export async function generateKitAction(restaurantId: string): Promise<({ ok: true } & KitResult) | Fail> {
  if (!(await allowIp("ai_kit", 60, 3600))) return fail("Limite de kits atingido. Tente em alguns minutos.");
  const r = await requireOwnedRestaurant(restaurantId);
  const [offer] = await sql<{ id: string; title: string; category: string | null }[]>`
    select id, title, category from offers where restaurant_id = ${restaurantId} and status = 'ativa' limit 1`;
  if (!offer) return fail("Aprove uma oferta antes de gerar o kit.");
  const menu = await getMenu(restaurantId);
  const top = menu
    .filter((m) => (offer.category ? m.category === offer.category : true) && m.price_cents != null)
    .slice(0, 4)
    .map((m) => m.name)
    .join(", ");
  const vars = {
    name: r.name,
    kind: KIND_LABEL[r.kind] ?? r.kind,
    neighborhood: r.neighborhood,
    tone: TONE_LABEL[r.tone] ?? r.tone,
    offer_title: offer.title,
    top_items: top || "pratos da casa",
  };
  const ai = await runStructured({ key: "kit_copy", restaurantId, vars, fallback: () => fallbackKitCopy(vars) });

  let kitId = "";
  const pieces: KitResult["pieces"] = [];
  await sql.begin(async (tx) => {
    const [kit] = await tx<{ id: string }[]>`
      insert into kits (restaurant_id, offer_id, copy, prompt_version_id, used_fallback)
      values (${restaurantId}, ${offer.id}, ${tx.json(ai.output)}, ${ai.promptVersionId}, ${ai.usedFallback}) returning id`;
    kitId = kit.id;
    for (const kind of PIECE_KINDS) {
      const [p] = await tx<{ id: string; code: string }[]>`
        insert into kit_pieces (kit_id, restaurant_id, kind, code) values (${kit.id}, ${restaurantId}, ${kind}, ${pieceCode()}) returning id, code`;
      pieces.push({ id: p.id, kind, code: p.code });
    }
  });
  const elapsedSeconds = Math.round((Date.now() - new Date(r.onboarding_started_at).getTime()) / 1000);
  return { ok: true, kitId, copy: ai.output, usedFallback: ai.usedFallback, pieces, elapsedSeconds };
}
