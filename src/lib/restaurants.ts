import "server-only";
import { sql, withDbRetry } from "@/lib/db";
import { getOwnerGrants, sha256 } from "@/lib/auth/session";
import type { IdleSlot } from "@/lib/offers/engine";

export type Restaurant = {
  id: string;
  name: string;
  slug: string;
  kind: string;
  neighborhood: string;
  city: string;
  seats: number;
  avg_ticket_cents: number;
  cmv_pct: number;
  idle_slots: IdleSlot[];
  tone: string;
  is_demo: boolean;
  onboarding_started_at: Date;
  created_at: Date;
};

export type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price_cents: number | null;
  confidence: "alta" | "media" | "baixa";
  edited_by_owner: boolean;
  position: number;
};

export type Offer = {
  id: string;
  kind: string;
  title: string;
  conditions: string;
  category: string | null;
  days: number[];
  start_hour: number;
  end_hour: number;
  margin_pct: number;
  est_weekly_revenue_cents: number;
  ai_rationale: string | null;
  owner_tip: string | null;
  status: string;
  created_at: Date;
};

// função (e não constante): nada pode tocar o banco quando o módulo é carregado, nem no build
const R_COLS = () => sql`id, name, slug, kind, neighborhood, city, seats, avg_ticket_cents, cmv_pct::float as cmv_pct, idle_slots, tone, is_demo, onboarding_started_at, created_at`;

export class NotOwnerError extends Error {
  constructor() {
    super("Você não tem acesso a este restaurante.");
  }
}

/** Restaurante do dono logado (pelo cookie). Sem id: o mais recente do cookie. */
export async function getOwnedRestaurant(id?: string | null): Promise<Restaurant | null> {
  return withDbRetry(() => getOwnedRestaurantRaw(id));
}

async function getOwnedRestaurantRaw(id?: string | null): Promise<Restaurant | null> {
  const grants = await getOwnerGrants();
  const grant = id ? grants.find((g) => g.id === id) : grants[0];
  if (!grant) return null;
  const [r] = await sql<Restaurant[]>`select ${R_COLS()} from restaurants where id = ${grant.id} and owner_token_hash = ${sha256(grant.t)}`;
  return r ?? null;
}

export async function requireOwnedRestaurant(id: string): Promise<Restaurant> {
  const r = await getOwnedRestaurant(id);
  if (!r) throw new NotOwnerError();
  return r;
}

export async function listOwnedRestaurants() {
  const grants = await getOwnerGrants();
  if (!grants.length) return [];
  const rows = await sql<{ id: string; name: string; owner_token_hash: string; is_demo: boolean }[]>`
    select id, name, owner_token_hash, is_demo from restaurants where id in ${sql(grants.map((g) => g.id))}`;
  return grants
    .map((g) => rows.find((r) => r.id === g.id && r.owner_token_hash === sha256(g.t)))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((r) => ({ id: r.id, name: r.name, isDemo: r.is_demo }));
}

export async function getMenu(restaurantId: string) {
  return sql<MenuItem[]>`select id, name, description, category, price_cents, confidence, edited_by_owner, position
    from menu_items where restaurant_id = ${restaurantId} order by position, created_at`;
}

export async function getActiveOffer(restaurantId: string) {
  const [o] = await sql<Offer[]>`select id, kind, title, conditions, category, days, start_hour, end_hour, margin_pct::float as margin_pct,
      est_weekly_revenue_cents, ai_rationale, owner_tip, status, created_at
    from offers where restaurant_id = ${restaurantId} and status = 'ativa' limit 1`;
  return o ?? null;
}

export async function getLatestKit(restaurantId: string) {
  const [kit] = await sql<{ id: string; offer_id: string; copy: Record<string, unknown>; used_fallback: boolean; created_at: Date }[]>`
    select id, offer_id, copy, used_fallback, created_at from kits where restaurant_id = ${restaurantId} order by created_at desc limit 1`;
  if (!kit) return null;
  const pieces = await sql<{ id: string; kind: string; code: string }[]>`
    select id, kind, code from kit_pieces where kit_id = ${kit.id} order by array_position(array['display_mesa','adesivo_porta','story_instagram','roteiro_garcom'], kind)`;
  return { ...kit, pieces: [...pieces] };
}

/** "Vale agora?" no fuso de São Paulo. */
export function offerIsLiveNow(o: Pick<Offer, "days" | "start_hour" | "end_hour">, now = new Date()) {
  const sp = new Date(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const dow = sp.getDay();
  const h = sp.getHours();
  return o.days.includes(dow) && h >= o.start_hour && h < o.end_hour;
}
