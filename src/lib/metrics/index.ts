import "server-only";
import { sql, withDbRetry } from "@/lib/db";

// Todas as métricas são calculadas em SQL. A IA só recebe números prontos.

export type RestaurantMetrics = {
  scans: number;
  activations: number;
  redemptions: number;
  revenueCents: number;
  newCustomers: number;
  prev: { scans: number; activations: number; redemptions: number; revenueCents: number };
  byPiece: { kind: string; code: string; scans: number; activations: number; redemptions: number }[];
};

async function restaurantMetricsRaw(restaurantId: string, days = 7): Promise<RestaurantMetrics> {
  const [cur] = await sql<{ scans: number; activations: number; redemptions: number; revenue: number; new_customers: number }[]>`
    select
      (select count(*)::int from scans where restaurant_id = ${restaurantId} and created_at > now() - make_interval(days => ${days})) as scans,
      (select count(*)::int from activations where restaurant_id = ${restaurantId} and created_at > now() - make_interval(days => ${days})) as activations,
      (select count(*)::int from activations where restaurant_id = ${restaurantId} and redeemed_at > now() - make_interval(days => ${days})) as redemptions,
      (select coalesce(sum(bill_cents),0)::int from activations where restaurant_id = ${restaurantId} and redeemed_at > now() - make_interval(days => ${days})) as revenue,
      (select count(*)::int from activations where restaurant_id = ${restaurantId} and is_new_to_comer_fora and created_at > now() - make_interval(days => ${days})) as new_customers`;
  const [prev] = await sql<{ scans: number; activations: number; redemptions: number; revenue: number }[]>`
    select
      (select count(*)::int from scans where restaurant_id = ${restaurantId} and created_at between now() - make_interval(days => ${2 * days}) and now() - make_interval(days => ${days})) as scans,
      (select count(*)::int from activations where restaurant_id = ${restaurantId} and created_at between now() - make_interval(days => ${2 * days}) and now() - make_interval(days => ${days})) as activations,
      (select count(*)::int from activations where restaurant_id = ${restaurantId} and redeemed_at between now() - make_interval(days => ${2 * days}) and now() - make_interval(days => ${days})) as redemptions,
      (select coalesce(sum(bill_cents),0)::int from activations where restaurant_id = ${restaurantId} and redeemed_at between now() - make_interval(days => ${2 * days}) and now() - make_interval(days => ${days})) as revenue`;
  const byPiece = await sql<RestaurantMetrics["byPiece"]>`
    select p.kind, p.code,
      (select count(*)::int from scans s where s.piece_id = p.id and s.created_at > now() - make_interval(days => ${days})) as scans,
      (select count(*)::int from activations a where a.piece_id = p.id and a.created_at > now() - make_interval(days => ${days})) as activations,
      (select count(*)::int from activations a where a.piece_id = p.id and a.redeemed_at > now() - make_interval(days => ${days})) as redemptions
    from kit_pieces p
    where p.kit_id = (select id from kits where restaurant_id = ${restaurantId} order by created_at desc limit 1)
      and p.kind <> 'roteiro_garcom'
    order by p.kind`;
  return {
    scans: cur.scans,
    activations: cur.activations,
    redemptions: cur.redemptions,
    revenueCents: cur.revenue,
    newCustomers: cur.new_customers,
    prev: { scans: prev.scans, activations: prev.activations, redemptions: prev.redemptions, revenueCents: prev.revenue },
    byPiece: [...byPiece],
  };
}

export type FeedEvent = { id: string; type: "scan" | "activation" | "redemption"; piece: string; isNew: boolean | null; at: string };

async function restaurantFeedRaw(restaurantId: string, limit = 20): Promise<FeedEvent[]> {
  const rows = await sql<{ id: string; type: FeedEvent["type"]; piece: string; is_new: boolean | null; at: Date }[]>`
    (select 's' || s.id::text as id, 'scan' as type, p.kind as piece, null::boolean as is_new, s.created_at as at
       from scans s join kit_pieces p on p.id = s.piece_id where s.restaurant_id = ${restaurantId}
       order by s.created_at desc limit ${limit})
    union all
    (select 'a' || a.id::text, 'activation', p.kind, a.is_new_to_comer_fora, a.created_at
       from activations a join kit_pieces p on p.id = a.piece_id where a.restaurant_id = ${restaurantId}
       order by a.created_at desc limit ${limit})
    union all
    (select 'r' || a.id::text, 'redemption', p.kind, a.is_new_to_comer_fora, a.redeemed_at
       from activations a join kit_pieces p on p.id = a.piece_id where a.restaurant_id = ${restaurantId} and a.redeemed_at is not null
       order by a.redeemed_at desc limit ${limit})
    order by at desc limit ${limit}`;
  return rows.map((r) => ({ id: r.id, type: r.type, piece: r.piece, isNew: r.is_new, at: r.at.toISOString() }));
}

export type NetworkMetrics = {
  activeRestaurants: number;
  newRestaurants7d: number;
  liveRestaurants: number; // criados ao vivo (não simulados)
  redemptions7d: number;
  redemptionsPrev7d: number;
  northStar: number; // resgates por restaurante ativo por semana
  northStarPrev: number;
  medianMinutesToKit: number | null;
  newUserShare: number; // 0..1
  crossRestaurantConsumers: number;
  totalConsumers: number;
  scans7d: number;
  activations7d: number;
  byPiece: { kind: string; scans: number; activations: number; redemptions: number }[];
  weekly: { week: string; scans: number; activations: number; redemptions: number }[];
  ai: { liveRestaurantsWithKit: number; totalCostUsd: number; costPerRestaurantUsd: number | null; runs: number };
  recent: { name: string; kind: string; neighborhood: string; city: string; isSeed: boolean; minutesToKit: number | null; createdAt: string }[];
};

async function networkMetricsRaw(): Promise<NetworkMetrics> {
  const [base] = await sql<{
    active: number; new7: number; live: number; red7: number; redprev: number; active_prev: number; scans7: number; act7: number;
    median_min: number | null; new_share: number | null; cross: number; consumers: number;
  }[]>`
    with first_kit as (
      select r.id, r.is_seed, r.onboarding_started_at, min(k.created_at) as kit_at
      from restaurants r join kits k on k.restaurant_id = r.id
      where not r.is_demo
      group by r.id
    )
    select
      (select count(*)::int from first_kit) as active,
      (select count(*)::int from first_kit where kit_at > now() - interval '7 days') as new7,
      (select count(*)::int from first_kit where not is_seed) as live,
      (select count(*)::int from first_kit where kit_at < now() - interval '7 days') as active_prev,
      (select count(*)::int from activations a join restaurants r on r.id = a.restaurant_id where not r.is_demo and a.redeemed_at > now() - interval '7 days') as red7,
      (select count(*)::int from activations a join restaurants r on r.id = a.restaurant_id where not r.is_demo and a.redeemed_at between now() - interval '14 days' and now() - interval '7 days') as redprev,
      (select count(*)::int from scans s join restaurants r on r.id = s.restaurant_id where not r.is_demo and s.created_at > now() - interval '7 days') as scans7,
      (select count(*)::int from activations a join restaurants r on r.id = a.restaurant_id where not r.is_demo and a.created_at > now() - interval '7 days') as act7,
      (select percentile_cont(0.5) within group (order by extract(epoch from (kit_at - onboarding_started_at)) / 60)::float from first_kit) as median_min,
      (select avg(is_new_to_comer_fora::int)::float from activations where created_at > now() - interval '28 days') as new_share,
      (select count(*)::int from (select consumer_id from activations group by consumer_id having count(distinct restaurant_id) >= 2) x) as cross,
      (select count(distinct consumer_id)::int from activations) as consumers`;

  const byPiece = await sql<NetworkMetrics["byPiece"]>`
    select p.kind,
      count(distinct s.id)::int as scans,
      (select count(*)::int from activations a join kit_pieces p2 on p2.id = a.piece_id where p2.kind = p.kind and a.created_at > now() - interval '28 days') as activations,
      (select count(*)::int from activations a join kit_pieces p2 on p2.id = a.piece_id where p2.kind = p.kind and a.redeemed_at > now() - interval '28 days') as redemptions
    from kit_pieces p left join scans s on s.piece_id = p.id and s.created_at > now() - interval '28 days'
    where p.kind <> 'roteiro_garcom'
    group by p.kind order by scans desc`;

  const weekly = await sql<{ week: Date; scans: number; activations: number; redemptions: number }[]>`
    with weeks as (
      select generate_series(date_trunc('week', now() - interval '4 weeks'), date_trunc('week', now()), interval '1 week') as week
    )
    select w.week,
      (select count(*)::int from scans s where s.created_at >= w.week and s.created_at < w.week + interval '1 week') as scans,
      (select count(*)::int from activations a where a.created_at >= w.week and a.created_at < w.week + interval '1 week') as activations,
      (select count(*)::int from activations a where a.redeemed_at >= w.week and a.redeemed_at < w.week + interval '1 week') as redemptions
    from weeks w order by w.week`;

  const [ai] = await sql<{ live_with_kit: number; cost: number; runs: number }[]>`
    select
      (select count(distinct k.restaurant_id)::int from kits k join restaurants r on r.id = k.restaurant_id where not r.is_seed and not r.is_demo) as live_with_kit,
      (select coalesce(sum(cost_usd),0)::float from ai_runs ar join restaurants r on r.id = ar.restaurant_id where not r.is_seed and not r.is_demo) as cost,
      (select count(*)::int from ai_runs) as runs`;

  const recent = await sql<{ name: string; kind: string; neighborhood: string; city: string; is_seed: boolean; minutes: number | null; created_at: Date }[]>`
    select r.name, r.kind, r.neighborhood, r.city, r.is_seed, r.created_at,
      (select extract(epoch from (min(k.created_at) - r.onboarding_started_at)) / 60 from kits k where k.restaurant_id = r.id)::float as minutes
    from restaurants r where not r.is_demo
    order by r.created_at desc limit 8`;

  const nsPrevDen = Math.max(1, base.active_prev);
  return {
    activeRestaurants: base.active,
    newRestaurants7d: base.new7,
    liveRestaurants: base.live,
    redemptions7d: base.red7,
    redemptionsPrev7d: base.redprev,
    northStar: base.active ? base.red7 / base.active : 0,
    northStarPrev: base.redprev / nsPrevDen,
    medianMinutesToKit: base.median_min,
    newUserShare: base.new_share ?? 0,
    crossRestaurantConsumers: base.cross,
    totalConsumers: base.consumers,
    scans7d: base.scans7,
    activations7d: base.act7,
    byPiece: [...byPiece],
    weekly: weekly.map((w) => ({ week: w.week.toISOString(), scans: w.scans, activations: w.activations, redemptions: w.redemptions })),
    ai: {
      liveRestaurantsWithKit: ai.live_with_kit,
      totalCostUsd: ai.cost,
      costPerRestaurantUsd: ai.live_with_kit ? ai.cost / ai.live_with_kit : null,
      runs: ai.runs,
    },
    recent: recent.map((r) => ({ name: r.name, kind: r.kind, neighborhood: r.neighborhood, city: r.city, isSeed: r.is_seed, minutesToKit: r.minutes, createdAt: r.created_at.toISOString() })),
  };
}

export const restaurantMetrics = (restaurantId: string, days = 7) => withDbRetry(() => restaurantMetricsRaw(restaurantId, days));
export const restaurantFeed = (restaurantId: string, limit = 20) => withDbRetry(() => restaurantFeedRaw(restaurantId, limit));
export const networkMetrics = () => withDbRetry(() => networkMetricsRaw());
