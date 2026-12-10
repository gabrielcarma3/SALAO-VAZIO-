// Motor de oferta: 100% determinístico. A IA nunca calcula nada aqui.
// Premissa econômica: no horário ocioso, o custo extra de servir mais uma mesa é basicamente
// o custo da comida (CMV), porque aluguel e equipe já estão pagos.

export type Category =
  | "entrada" | "principal" | "executivo" | "pizza" | "lanche" | "sobremesa" | "bebida" | "outro";

export type IdleSlot = { dow: number; hour: number }; // dow 0 = domingo

export type EngineRestaurant = {
  seats: number;
  avgTicketCents: number;
  cmvPct: number; // 0..1
  idleSlots: IdleSlot[];
};

export type EngineItem = { name: string; category: Category; priceCents: number | null };

export type EngineSettings = {
  maxDiscountPct: number; // ex.: 30
  minMarginPct: number; // ex.: 0.20
  idleUpliftOccupancy: number; // ex.: 0.10 (10% dos lugares ociosos ocupados a mais)
};

export const DEFAULT_SETTINGS: EngineSettings = {
  maxDiscountPct: 30,
  minMarginPct: 0.2,
  idleUpliftOccupancy: 0.1,
};

export type OfferKind = "dois_por_um" | "desconto_pct" | "primeira_visita";

export type Candidate = {
  id: string;
  kind: OfferKind;
  title: string;
  conditions: string;
  category: Category | null;
  discountPct: number | null;
  discountCents: number | null;
  minTicketCents: number | null;
  days: number[];
  startHour: number;
  endHour: number;
  marginPct: number; // margem por resgate (0..1)
  effectiveDiscountPct: number; // desconto equivalente sobre a conta (0..1)
  estExtraCustomersPerWeek: number;
  estWeeklyRevenueCents: number; // faturamento extra estimado (ilustrativo)
  estWeeklyContributionCents: number; // lucro bruto extra estimado (ilustrativo)
  assumptions: string[];
};

export type EngineResult = {
  window: { days: number[]; startHour: number; endHour: number; idleHoursPerWeek: number; usedDefault: boolean };
  valid: Candidate[]; // ordenadas por lucro bruto estimado (maior primeiro)
  rejected: { id: string; title: string; marginPct: number; reason: string }[];
  warning: string | null;
};

const DAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export const CATEGORY_PLURAL: Record<Category, string> = {
  entrada: "entradas",
  principal: "pratos principais",
  executivo: "pratos executivos",
  pizza: "pizzas",
  lanche: "lanches",
  sobremesa: "sobremesas",
  bebida: "bebidas",
  outro: "itens selecionados",
};

const CATEGORY_SINGULAR: Record<Category, string> = {
  entrada: "entrada",
  principal: "prato principal",
  executivo: "prato executivo",
  pizza: "pizza",
  lanche: "lanche",
  sobremesa: "sobremesa",
  bebida: "bebida",
  outro: "item",
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDays(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return "todos os dias";
  if (sorted.length === 1) {
    const d = sorted[0];
    return d === 0 || d === 6 ? `aos ${DAY_NAMES[d]}s` : `às ${DAY_NAMES[d]}s`;
  }
  const contiguous = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  if (contiguous && sorted.length >= 3) return `de ${DAY_NAMES[sorted[0]]} a ${DAY_NAMES[sorted[sorted.length - 1]]}`;
  const names = sorted.map((d) => DAY_NAMES[d]);
  return names.slice(0, -1).join(", ") + " e " + names[names.length - 1];
}

export function formatHours(start: number, end: number) {
  return `das ${start}h às ${end}h`;
}

/** Janela ociosa: a maior sequência contínua de horas marcadas como vazias, e os dias em que ela ocorre. */
export function idleWindow(slots: IdleSlot[]) {
  const valid = slots.filter((s) => s.dow >= 0 && s.dow <= 6 && s.hour >= 0 && s.hour <= 23);
  if (valid.length === 0) {
    return { days: [2, 3, 4], startHour: 15, endHour: 18, idleHoursPerWeek: 9, usedDefault: true };
  }
  const hours = [...new Set(valid.map((s) => s.hour))].sort((a, b) => a - b);
  // maior sequência contínua; desempate pela que cobre mais slots
  let best = { start: hours[0], end: hours[0], weight: 0 };
  let runStart = hours[0];
  for (let i = 0; i < hours.length; i++) {
    const isBreak = i === hours.length - 1 || hours[i + 1] !== hours[i] + 1;
    if (isBreak) {
      const runEnd = hours[i];
      const weight = valid.filter((s) => s.hour >= runStart && s.hour <= runEnd).length;
      const len = runEnd - runStart;
      const bestLen = best.end - best.start;
      if (len > bestLen || (len === bestLen && weight > best.weight)) best = { start: runStart, end: runEnd, weight };
      if (i < hours.length - 1) runStart = hours[i + 1];
    }
  }
  const days = [...new Set(valid.filter((s) => s.hour >= best.start && s.hour <= best.end).map((s) => s.dow))].sort(
    (a, b) => a - b,
  );
  return {
    days,
    startHour: best.start,
    endHour: best.end + 1,
    idleHoursPerWeek: valid.length,
    usedDefault: false,
  };
}

function median(nums: number[]) {
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/**
 * Atratividade: quanto maior o benefício percebido, mais gente vem.
 * 10% → 0,8 · 20% → 1,0 · 30% → 1,2. O 2 por 1 ganha +0,2 por ser social (traz acompanhante).
 */
function attractiveness(effectiveDiscount: number, social: boolean) {
  return round2(0.6 + 2 * effectiveDiscount + (social ? 0.2 : 0));
}

function estimate(
  r: EngineRestaurant,
  s: EngineSettings,
  idleHoursPerWeek: number,
  effectiveDiscount: number,
  margin: number,
  social: boolean,
) {
  const attr = attractiveness(effectiveDiscount, social);
  const extraCustomers = Math.round(idleHoursPerWeek * r.seats * s.idleUpliftOccupancy * attr);
  const effTicket = Math.round(r.avgTicketCents * (1 - effectiveDiscount));
  const revenue = extraCustomers * effTicket;
  return {
    extraCustomers,
    revenue,
    contribution: Math.round(revenue * margin),
    assumptions: [
      `${idleHoursPerWeek} horas vazias por semana × ${r.seats} lugares`,
      `${Math.round(s.idleUpliftOccupancy * 100)}% dos lugares vazios ocupados a mais (premissa base)`,
      `fator de atratividade ${attr.toLocaleString("pt-BR")} (quanto maior o benefício, mais gente vem)`,
      `ticket médio de ${formatBRL(r.avgTicketCents)} com ${Math.round(effectiveDiscount * 100)}% de desconto equivalente`,
      `CMV de ${Math.round(r.cmvPct * 100)}% (custo da comida sobre o preço)`,
    ],
  };
}

const COMMON_RULES = "Válido para consumo no salão. Limitado a 1 resgate por pessoa por visita. Não cumulativo com outras promoções.";

export function generateCandidates(
  restaurant: EngineRestaurant,
  items: EngineItem[],
  settings: EngineSettings = DEFAULT_SETTINGS,
): EngineResult {
  const w = idleWindow(restaurant.idleSlots);
  const when = `${capitalize(formatDays(w.days))}, ${formatHours(w.startHour, w.endHour)}`;
  const cmv = restaurant.cmvPct;
  const all: Candidate[] = [];

  // 1) 2 por 1 por categoria (≥ 2 itens com preço)
  const byCat = new Map<Category, number[]>();
  for (const it of items) {
    if (it.priceCents == null || it.priceCents <= 0) continue;
    byCat.set(it.category, [...(byCat.get(it.category) ?? []), it.priceCents]);
  }
  for (const [cat, prices] of byCat) {
    if (prices.length < 2) continue;
    const margin = round3(1 - 2 * cmv);
    const catMedian = median(prices);
    // desconto equivalente sobre a conta de duas pessoas: metade de um item típico da categoria
    const effective = Math.min(0.5, round3(catMedian / (2 * restaurant.avgTicketCents)));
    const est = estimate(restaurant, settings, w.idleHoursPerWeek, effective, margin, true);
    all.push({
      id: `dois_por_um:${cat}`,
      kind: "dois_por_um",
      title: `2 por 1 em ${CATEGORY_PLURAL[cat]}`,
      conditions: `${when}. Na compra de 1 ${CATEGORY_SINGULAR[cat]}, o segundo de valor igual ou menor sai grátis. ${COMMON_RULES}`,
      category: cat,
      discountPct: null,
      discountCents: null,
      minTicketCents: null,
      days: w.days,
      startHour: w.startHour,
      endHour: w.endHour,
      marginPct: margin,
      effectiveDiscountPct: effective,
      estExtraCustomersPerWeek: est.extraCustomers,
      estWeeklyRevenueCents: est.revenue,
      estWeeklyContributionCents: est.contribution,
      assumptions: est.assumptions,
    });
  }

  // 2) Desconto percentual no horário ocioso
  for (const d of [10, 15, 20, 25, 30]) {
    if (d > settings.maxDiscountPct) continue;
    const margin = round3(1 - cmv / (1 - d / 100));
    const est = estimate(restaurant, settings, w.idleHoursPerWeek, d / 100, margin, false);
    all.push({
      id: `desconto_pct:${d}`,
      kind: "desconto_pct",
      title: `${d}% de desconto na conta`,
      conditions: `${when}. ${d}% de desconto no valor total da conta, exceto taxa de serviço. ${COMMON_RULES}`,
      category: null,
      discountPct: d,
      discountCents: null,
      minTicketCents: null,
      days: w.days,
      startHour: w.startHour,
      endHour: w.endHour,
      marginPct: margin,
      effectiveDiscountPct: d / 100,
      estExtraCustomersPerWeek: est.extraCustomers,
      estWeeklyRevenueCents: est.revenue,
      estWeeklyContributionCents: est.contribution,
      assumptions: est.assumptions,
    });
  }

  // 3) Primeira visita: R$ X (20% do ticket, arredondado para R$ 5) com consumo mínimo = ticket médio
  const firstVisit = (xCents: number): Candidate => {
    const m = restaurant.avgTicketCents;
    const margin = round3(1 - cmv - xCents / m);
    const effective = round3(xCents / m);
    const est = estimate(restaurant, settings, w.idleHoursPerWeek, effective, margin, false);
    return {
      id: `primeira_visita:${xCents}`,
      kind: "primeira_visita",
      title: `${formatBRL(xCents)} de desconto na primeira visita`,
      conditions: `${when}. ${formatBRL(xCents)} de desconto na primeira visita pelo Comer Fora, em consumo a partir de ${formatBRL(m)}. ${COMMON_RULES}`,
      category: null,
      discountPct: null,
      discountCents: xCents,
      minTicketCents: m,
      days: w.days,
      startHour: w.startHour,
      endHour: w.endHour,
      marginPct: margin,
      effectiveDiscountPct: effective,
      estExtraCustomersPerWeek: est.extraCustomers,
      estWeeklyRevenueCents: est.revenue,
      estWeeklyContributionCents: est.contribution,
      assumptions: est.assumptions,
    };
  };
  const x = Math.max(500, Math.round((restaurant.avgTicketCents * 0.2) / 500) * 500);
  all.push(firstVisit(x));

  // Trava de margem
  const valid = all
    .filter((c) => c.marginPct >= settings.minMarginPct)
    .sort((a, b) => b.estWeeklyContributionCents - a.estWeeklyContributionCents);
  const rejected = all
    .filter((c) => c.marginPct < settings.minMarginPct)
    .map((c) => ({
      id: c.id,
      title: c.title,
      marginPct: c.marginPct,
      reason: `margem de ${Math.round(c.marginPct * 100)}% abaixo do mínimo de ${Math.round(settings.minMarginPct * 100)}%`,
    }));

  let warning: string | null = null;
  if (valid.length === 0) {
    const safest = firstVisit(500);
    if (safest.marginPct > 0) {
      valid.push(safest);
      warning =
        "Nenhuma oferta passou na margem mínima. Sugerimos o menor desconto possível de primeira visita; revise o CMV informado.";
    } else {
      warning = "Com esse custo de mercadoria, qualquer desconto gera prejuízo. Revise o CMV antes de criar uma oferta.";
    }
  }
  if (w.usedDefault && !warning) warning = "Você não marcou horários vazios; usamos terça a quinta, das 15h às 18h.";

  return { window: w, valid, rejected, warning };
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
