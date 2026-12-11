import "server-only";
import { createHmac } from "node:crypto";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { sha256 } from "@/lib/auth/session";
import { ALPHABET } from "@/lib/codes";
import { DEFAULT_SETTINGS, generateCandidates, type Category, type EngineItem } from "@/lib/offers/engine";
import { DEMO_MENUS } from "./menus";
import type { KitCopyOutput } from "@/lib/ai/schemas";

// Dados 100% FICTÍCIOS. Gerador com semente fixa: o mesmo seed sempre produz os mesmos números.

export const DEMO_SLUG = "cantina-da-marcia";
export const PIECE_KINDS = ["display_mesa", "adesivo_porta", "story_instagram", "roteiro_garcom"] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];

export function demoOwnerToken() {
  return createHmac("sha256", env("SESSION_SECRET") || "dev-secret-dev-secret-dev-secret").update("demo-owner").digest("base64url");
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const pick = <T,>(r: Rng, arr: readonly T[]) => arr[Math.floor(r() * arr.length)];
const between = (r: Rng, a: number, b: number) => a + r() * (b - a);
const code = (r: Rng, n: number) => Array.from({ length: n }, () => ALPHABET[Math.floor(r() * ALPHABET.length)]).join("");
function poisson(r: Rng, lambda: number) {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > L);
  return k - 1;
}

const SEED_RESTAURANTS: { name: string; kind: string; hood: string; city: string }[] = [
  { name: "Tempero da Vila", kind: "executivo", hood: "Centro", city: "Campinas" },
  { name: "Panela de Barro", kind: "executivo", hood: "Guanabara", city: "Campinas" },
  { name: "Sabor Mineiro do Largo", kind: "executivo", hood: "Bela Vista", city: "São Paulo" },
  { name: "Prato Feito do Bento", kind: "executivo", hood: "Tatuapé", city: "São Paulo" },
  { name: "Bella Nonna Pizzas", kind: "pizzaria", hood: "Moema", city: "São Paulo" },
  { name: "Forno de Pedra", kind: "pizzaria", hood: "Nova Campinas", city: "Campinas" },
  { name: "Brasa & Massa", kind: "pizzaria", hood: "Santana", city: "São Paulo" },
  { name: "Sushi Kaze", kind: "japones", hood: "Liberdade", city: "São Paulo" },
  { name: "Temaki do Porto", kind: "japones", hood: "Cambuí", city: "Campinas" },
  { name: "Yume Lámen", kind: "japones", hood: "Pinheiros", city: "São Paulo" },
  { name: "Boteco Esquina 21", kind: "bar", hood: "Vila Madalena", city: "São Paulo" },
  { name: "Bar do Largo Velho", kind: "bar", hood: "Cambuí", city: "Campinas" },
  { name: "Choperia Ponto Final", kind: "bar", hood: "Barão Geraldo", city: "Campinas" },
  { name: "Smash da Rua 7", kind: "hamburgueria", hood: "Pinheiros", city: "São Paulo" },
  { name: "Burger Quintal", kind: "hamburgueria", hood: "Taquaral", city: "Campinas" },
  { name: "Chapa Quente Burgers", kind: "hamburgueria", hood: "Butantã", city: "São Paulo" },
  { name: "Café Grão de Ouro", kind: "cafe", hood: "Centro", city: "Campinas" },
  { name: "Padoca Nova Aurora", kind: "cafe", hood: "Moema", city: "São Paulo" },
  { name: "Café do Coreto", kind: "cafe", hood: "Barão Geraldo", city: "Campinas" },
  { name: "Horta Viva", kind: "vegetariano", hood: "Vila Madalena", city: "São Paulo" },
  { name: "Raiz Cozinha Vegana", kind: "vegetariano", hood: "Cambuí", city: "Campinas" },
  { name: "Verde Bistrô", kind: "vegetariano", hood: "Pinheiros", city: "São Paulo" },
  { name: "Cantinho Árabe", kind: "outro", hood: "Bela Vista", city: "São Paulo" },
  { name: "Tacos del Barrio", kind: "outro", hood: "Guanabara", city: "Campinas" },
  { name: "Casa do Acarajé", kind: "outro", hood: "Santana", city: "São Paulo" },
  { name: "Bistrô Lavanda", kind: "outro", hood: "Nova Campinas", city: "Campinas" },
  { name: "Empório Massa Fresca", kind: "outro", hood: "Tatuapé", city: "São Paulo" },
  { name: "Galeto da Praça", kind: "outro", hood: "Taquaral", city: "Campinas" },
  { name: "Cozinha da Dona Lia", kind: "executivo", hood: "Butantã", city: "São Paulo" },
  { name: "Pastelaria Sete Mares", kind: "outro", hood: "Liberdade", city: "São Paulo" },
];

const KIND_PROFILE: Record<string, { ticket: [number, number]; cmv: [number, number]; main: Category; mainPrice: [number, number]; idle: { days: number[]; hours: number[] } }> = {
  executivo: { ticket: [38, 55], cmv: [0.3, 0.36], main: "executivo", mainPrice: [26, 42], idle: { days: [1, 2, 3, 4], hours: [15, 16, 17] } },
  pizzaria: { ticket: [60, 90], cmv: [0.26, 0.32], main: "pizza", mainPrice: [55, 80], idle: { days: [1, 2, 3], hours: [18, 19] } },
  japones: { ticket: [70, 120], cmv: [0.32, 0.38], main: "principal", mainPrice: [45, 90], idle: { days: [1, 2, 3], hours: [15, 16, 17, 18] } },
  bar: { ticket: [55, 85], cmv: [0.25, 0.32], main: "bebida", mainPrice: [12, 22], idle: { days: [1, 2, 3], hours: [16, 17, 18] } },
  hamburgueria: { ticket: [45, 70], cmv: [0.3, 0.35], main: "lanche", mainPrice: [32, 48], idle: { days: [1, 2, 3, 4], hours: [15, 16, 17] } },
  cafe: { ticket: [22, 38], cmv: [0.24, 0.3], main: "lanche", mainPrice: [12, 28], idle: { days: [1, 2, 3, 4, 5], hours: [14, 15, 16] } },
  vegetariano: { ticket: [40, 60], cmv: [0.3, 0.36], main: "principal", mainPrice: [32, 48], idle: { days: [1, 2, 3], hours: [15, 16, 17] } },
  outro: { ticket: [40, 75], cmv: [0.28, 0.35], main: "principal", mainPrice: [30, 60], idle: { days: [1, 2, 3], hours: [15, 16, 17] } },
};

const GOOD_COPY: KitCopyOutput = {
  headline: "Terça a quinta é dia de 2 por 1",
  subheadline: "Pediu um executivo? O segundo é por nossa conta, das 15h às 18h.",
  cta: "Aponte a câmera e ative",
  door_text: "2 por 1 nos executivos à tarde. Entra!",
  waiter_script:
    "Boa tarde! Vocês sabiam que de terça a quinta, das três às seis, os executivos estão no 2 por 1 pelo Comer Fora? É só apontar a câmera para o QR aqui da mesa e ativar, leva dez segundos. Depois é só me mostrar o código.",
  instagram_caption: "Tarde de semana com cara de almoço de domingo: 2 por 1 nos executivos, de terça a quinta, das 15h às 18h. Ativa pelo Comer Fora e vem! 🍽️",
  hashtags: ["comerfora", "cambui", "comidacaseira", "campinas"],
};

function seedMenu(r: Rng, kind: string): EngineItem[] {
  const p = KIND_PROFILE[kind] ?? KIND_PROFILE.outro;
  const items: EngineItem[] = [];
  const n = 5 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) items.push({ name: `Item ${i + 1}`, category: p.main, priceCents: Math.round(between(r, ...p.mainPrice)) * 100 + 90 });
  items.push({ name: "Sobremesa A", category: "sobremesa", priceCents: Math.round(between(r, 10, 18)) * 100 });
  items.push({ name: "Sobremesa B", category: "sobremesa", priceCents: Math.round(between(r, 10, 18)) * 100 });
  items.push({ name: "Bebida", category: "bebida", priceCents: Math.round(between(r, 5, 12)) * 100 });
  return items;
}

type Row = Record<string, unknown>;
async function insertMany(table: string, rows: Row[], chunk = 800) {
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    await sql`insert into ${sql(table)} ${sql(part as Record<string, never>[])}`;
  }
}

/** Cria a Cantina da Márcia (demo) com estado inicial LIMPO: cardápio, oferta e kit prontos, zero eventos. */
export async function seedDemoRestaurant() {
  const menu = DEMO_MENUS[0];
  await sql`delete from restaurants where slug = ${DEMO_SLUG}`;
  const idle = [2, 3, 4].flatMap((dow) => [15, 16, 17].map((hour) => ({ dow, hour })));
  const [rest] = await sql<{ id: string }[]>`
    insert into restaurants (owner_token_hash, name, slug, kind, neighborhood, city, seats, avg_ticket_cents, cmv_pct,
      idle_slots, tone, is_demo, onboarding_started_at, created_at)
    values (${sha256(demoOwnerToken())}, 'Cantina da Márcia', ${DEMO_SLUG}, 'executivo', 'Cambuí', 'Campinas', 40, 4800, 0.33,
      ${sql.json(idle)}, 'acolhedor', true, now() - interval '4 minutes 12 seconds', now() - interval '4 minutes 12 seconds')
    returning id`;
  const items = menu.sections.flatMap((s) => s.items);
  await insertMany(
    "menu_items",
    items.map((it, i) => ({
      restaurant_id: rest.id,
      name: it.name,
      description: it.description ?? null,
      category: it.category,
      price_cents: it.price == null ? null : Math.round(it.price * 100),
      confidence: it.price == null ? "baixa" : "alta",
      position: i,
    })),
  );
  const engine = generateCandidates(
    { seats: 40, avgTicketCents: 4800, cmvPct: 0.33, idleSlots: idle },
    items.map((it) => ({ name: it.name, category: it.category, priceCents: it.price == null ? null : Math.round(it.price * 100) })),
    DEFAULT_SETTINGS,
  );
  const c = engine.valid.find((x) => x.id === "dois_por_um:executivo") ?? engine.valid[0];
  const [offer] = await sql<{ id: string }[]>`
    insert into offers (restaurant_id, kind, title, conditions, category, discount_pct, discount_cents, min_ticket_cents, days,
      start_hour, end_hour, margin_pct, est_weekly_revenue_cents, ai_rationale, owner_tip, status)
    values (${rest.id}, ${c.kind}, ${c.title}, ${c.conditions}, ${c.category}, ${c.discountPct}, ${c.discountCents}, ${c.minTicketCents},
      ${c.days}, ${c.startHour}, ${c.endHour}, ${c.marginPct}, ${c.estWeeklyRevenueCents},
      ${"O 2 por 1 nos executivos é a oferta que mais traz gente nova à tarde: a estimativa é de " + c.estExtraCustomersPerWeek + " clientes a mais por semana. Como o custo extra é só o da comida, cada resgate ainda deixa " + Math.round(c.marginPct * 100) + "% de margem."},
      'Deixe o display nas mesas da janela: quem passa na calçada também vê a oferta.', 'ativa')
    returning id`;
  const [kit] = await sql<{ id: string }[]>`
    insert into kits (restaurant_id, offer_id, copy, created_at) values (${rest.id}, ${offer.id}, ${sql.json(GOOD_COPY)}, now())
    returning id`;
  const r = mulberry32(7);
  await insertMany(
    "kit_pieces",
    PIECE_KINDS.map((kind) => ({ kit_id: kit.id, restaurant_id: rest.id, kind, code: code(r, 8) })),
  );
  return rest.id;
}

/** Limpa os eventos da demo (para começar a apresentação do zero). */
export async function resetDemoEvents() {
  const [rest] = await sql<{ id: string }[]>`select id from restaurants where slug = ${DEMO_SLUG}`;
  if (!rest) return seedDemoRestaurant();
  await sql`delete from scans where restaurant_id = ${rest.id}`;
  await sql`delete from activations where restaurant_id = ${rest.id}`;
  await sql`delete from insights where restaurant_id = ${rest.id}`;
  return rest.id;
}

/** 30 restaurantes fictícios com 4 semanas de eventos simulados para a visão iFood. */
export async function seedNetwork() {
  await sql`delete from restaurants where is_seed`;
  await sql`delete from consumers where is_seed`;
  const r = mulberry32(2028);
  const now = Date.now();
  const DAY = 86_400_000;

  const consumers: Row[] = [];
  const consumerIds: string[] = [];
  const newConsumer = () => {
    const id = crypto.randomUUID();
    consumers.push({ id, is_seed: true, created_at: new Date(now - 35 * DAY) });
    consumerIds.push(id);
    return id;
  };
  const hasRedeemed = new Set<string>();

  const restaurants: Row[] = [];
  const items: Row[] = [];
  const offers: Row[] = [];
  const kits: Row[] = [];
  const pieces: Row[] = [];
  const scans: Row[] = [];
  const activations: Row[] = [];

  const PIECE_W: Record<string, { w: number; act: number }> = {
    display_mesa: { w: 0.56, act: 0.5 },
    adesivo_porta: { w: 0.19, act: 0.33 },
    story_instagram: { w: 0.25, act: 0.29 },
  };

  for (const [idx, s] of SEED_RESTAURANTS.entries()) {
    const p = KIND_PROFILE[s.kind] ?? KIND_PROFILE.outro;
    const id = crypto.randomUUID();
    const seats = Math.round(between(r, 24, 90));
    const ticket = Math.round(between(r, ...p.ticket)) * 100;
    const cmv = Math.round(between(r, ...p.cmv) * 1000) / 1000;
    const idle = p.idle.days.flatMap((dow) => p.idle.hours.map((hour) => ({ dow, hour })));
    // restaurantes entram no programa ao longo das últimas 5 semanas
    const joinedDaysAgo = idx < 22 ? Math.floor(between(r, 22, 35)) : Math.floor(between(r, 3, 21));
    const started = new Date(now - joinedDaysAgo * DAY - Math.floor(between(r, 8, 20)) * 3600_000);
    const kitAt = new Date(started.getTime() + Math.round(between(r, 2.6, 9.5) * 60_000));
    restaurants.push({
      id,
      owner_token_hash: sha256(crypto.randomUUID()),
      name: s.name,
      slug: `seed-${idx}-${s.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 30)}`,
      kind: s.kind,
      neighborhood: s.hood,
      city: s.city,
      seats,
      avg_ticket_cents: ticket,
      cmv_pct: cmv,
      idle_slots: sql.json(idle) as unknown,
      tone: pick(r, ["acolhedor", "jovem", "sofisticado", "divertido"]),
      is_seed: true,
      onboarding_started_at: started,
      created_at: started,
    });
    const menu = seedMenu(r, s.kind);
    menu.forEach((m, i) => items.push({ restaurant_id: id, name: m.name, description: null, category: m.category, price_cents: m.priceCents, confidence: "alta", position: i }));
    const eng = generateCandidates({ seats, avgTicketCents: ticket, cmvPct: cmv, idleSlots: idle }, menu, DEFAULT_SETTINGS);
    const c = r() < 0.55 ? eng.valid.find((x) => x.kind === "dois_por_um") ?? eng.valid[0] : eng.valid[Math.floor(r() * Math.min(3, eng.valid.length))];
    const offerId = crypto.randomUUID();
    offers.push({
      id: offerId,
      restaurant_id: id,
      kind: c.kind,
      title: c.title,
      conditions: c.conditions,
      category: c.category,
      discount_pct: c.discountPct,
      discount_cents: c.discountCents,
      min_ticket_cents: c.minTicketCents,
      days: c.days,
      start_hour: c.startHour,
      end_hour: c.endHour,
      margin_pct: c.marginPct,
      est_weekly_revenue_cents: c.estWeeklyRevenueCents,
      ai_rationale: "Oferta escolhida no cadastro (dados simulados).",
      status: "ativa",
      created_at: kitAt,
    });
    const kitId = crypto.randomUUID();
    kits.push({ id: kitId, restaurant_id: id, offer_id: offerId, copy: sql.json({ ...GOOD_COPY, headline: c.title.slice(0, 40) }) as unknown, created_at: kitAt });
    const pieceIds: Record<string, string> = {};
    for (const kind of PIECE_KINDS) {
      const pid = crypto.randomUUID();
      pieceIds[kind] = pid;
      pieces.push({ id: pid, kit_id: kitId, restaurant_id: id, kind, code: code(r, 8), created_at: kitAt });
    }

    // Eventos diários desde o kit até hoje
    const quality = between(r, 0.6, 1.4); // restaurantes mais e menos engajados
    for (let d = joinedDaysAgo - 1; d >= 0; d--) {
      const dayStart = new Date(now - d * DAY);
      dayStart.setUTCHours(3, 0, 0, 0); // meia-noite em São Paulo
      if (dayStart.getTime() > now) continue;
      const dow = new Date(dayStart.getTime() + 12 * 3600_000).getUTCDay();
      const weekIdx = Math.floor((joinedDaysAgo - d) / 7);
      const growth = 1 + 0.12 * weekIdx;
      const weekend = dow === 0 || dow === 6 ? 1.25 : 1;
      const lambda = seats * 0.11 * quality * growth * weekend;
      const nScans = poisson(r, lambda);
      for (let i = 0; i < nScans; i++) {
        const u = r();
        const kind = u < PIECE_W.display_mesa.w ? "display_mesa" : u < PIECE_W.display_mesa.w + PIECE_W.adesivo_porta.w ? "adesivo_porta" : "story_instagram";
        const inIdle = p.idle.days.includes(dow) && r() < 0.62;
        const hour = inIdle ? pick(r, p.idle.hours) : pick(r, [12, 12, 13, 13, 19, 20, 20, 21]);
        const ts = new Date(dayStart.getTime() + hour * 3600_000 + Math.floor(r() * 3600_000));
        if (ts.getTime() > now) continue;
        scans.push({ piece_id: pieceIds[kind], restaurant_id: id, visitor_hash: code(r, 12), created_at: ts });
        if (r() < PIECE_W[kind].act * (inIdle ? 1.1 : 0.85)) {
          const reuse = hasRedeemed.size > 0 && r() < Math.min(0.48, 0.22 + 0.06 * weekIdx);
          const cid = reuse ? consumerIds[Math.floor(r() * consumerIds.length)] : newConsumer();
          const isNew = !hasRedeemed.has(cid);
          const actAt = new Date(ts.getTime() + Math.floor(between(r, 20, 240)) * 1000);
          const redeemed = r() < 0.74;
          const redeemedAt = redeemed ? new Date(actAt.getTime() + Math.floor(between(r, 3, 28)) * 60_000) : null;
          if (redeemed && redeemedAt!.getTime() > now) continue;
          if (redeemed) hasRedeemed.add(cid);
          activations.push({
            piece_id: pieceIds[kind],
            restaurant_id: id,
            offer_id: offerId,
            consumer_id: cid,
            is_new_to_comer_fora: isNew,
            redeem_code: code(r, 6),
            first_name: null,
            consent_contact: r() < 0.41,
            expires_at: new Date(actAt.getTime() + 30 * 60_000),
            redeemed_at: redeemedAt,
            bill_cents: redeemed ? Math.round(ticket * between(r, 1.4, 2.6)) : null,
            created_at: actAt,
          });
        }
      }
    }
  }

  await insertMany("consumers", consumers);
  await insertMany("restaurants", restaurants);
  await insertMany("menu_items", items);
  await insertMany("offers", offers);
  await insertMany("kits", kits);
  await insertMany("kit_pieces", pieces);
  await insertMany("scans", scans, 1000);
  // códigos de resgate repetidos não podem coexistir sem uso no mesmo restaurante: os simulados já foram usados ou expiraram
  await insertMany("activations", activations, 1000);
  await sql`insert into settings (key, value, updated_at) values ('network_seeded_at', ${sql.json(Date.now())}, now())
            on conflict (key) do update set value = excluded.value, updated_at = now()`;
  return { restaurants: restaurants.length, scans: scans.length, activations: activations.length };
}

/** Recria a rede simulada se ela tiver mais de `maxAgeMs` (padrão 24 h). Seguro chamar várias vezes. */
export async function reseedNetworkIfStale(maxAgeMs = 24 * 3600_000) {
  const [row] = await sql<{ value: number }[]>`select value from settings where key = 'network_seeded_at'`;
  const age = row ? Date.now() - Number(row.value) : Infinity;
  if (age <= maxAgeMs) return null;
  // marca antes, para duas visitas simultâneas não recriarem ao mesmo tempo
  await sql`insert into settings (key, value, updated_at) values ('network_seeded_at', ${sql.json(Date.now())}, now())
            on conflict (key) do update set value = excluded.value, updated_at = now()`;
  return seedNetwork();
}
