import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, formatDays, generateCandidates, idleWindow, type EngineItem } from "@/lib/offers/engine";

const marcia = {
  seats: 40,
  avgTicketCents: 4800,
  cmvPct: 0.33,
  idleSlots: [2, 3, 4].flatMap((dow) => [15, 16, 17].map((hour) => ({ dow, hour }))),
};

const items: EngineItem[] = [
  { name: "Executivo de frango", category: "executivo", priceCents: 3290 },
  { name: "Executivo de carne", category: "executivo", priceCents: 3690 },
  { name: "Executivo vegetariano", category: "executivo", priceCents: 2990 },
  { name: "Pudim", category: "sobremesa", priceCents: 1290 },
  { name: "Mousse", category: "sobremesa", priceCents: 1190 },
  { name: "Suco", category: "bebida", priceCents: null },
];

describe("janela ociosa", () => {
  it("encontra terça a quinta das 15h às 18h", () => {
    const w = idleWindow(marcia.idleSlots);
    expect(w).toMatchObject({ days: [2, 3, 4], startHour: 15, endHour: 18, idleHoursPerWeek: 9, usedDefault: false });
  });
  it("usa padrão quando não há horários marcados", () => {
    expect(idleWindow([]).usedDefault).toBe(true);
  });
  it("formata dias em português", () => {
    expect(formatDays([2, 3, 4])).toBe("de terça a quinta");
    expect(formatDays([0])).toBe("aos domingos");
    expect(formatDays([1, 3])).toBe("segunda e quarta");
  });
});

describe("motor de oferta", () => {
  const res = generateCandidates(marcia, items, DEFAULT_SETTINGS);

  it("nunca devolve candidata abaixo da margem mínima", () => {
    for (const c of res.valid) expect(c.marginPct).toBeGreaterThanOrEqual(DEFAULT_SETTINGS.minMarginPct);
  });

  it("calcula a margem do 2 por 1 como 1 - 2·CMV", () => {
    const c = res.valid.find((x) => x.id === "dois_por_um:executivo");
    expect(c?.marginPct).toBeCloseTo(0.34, 3);
  });

  it("rejeita descontos que comem a margem", () => {
    // 30%: 1 - 0,33/0,7 = 0,529 → passa. Com CMV alto deve rejeitar.
    const caro = generateCandidates({ ...marcia, cmvPct: 0.6 }, items, DEFAULT_SETTINGS);
    expect(caro.valid.some((c) => c.kind === "dois_por_um")).toBe(false);
    expect(caro.valid.find((c) => c.id === "desconto_pct:30")).toBeUndefined();
  });

  it("não cria 2 por 1 em categoria sem dois preços", () => {
    expect(res.valid.find((c) => c.id === "dois_por_um:bebida")).toBeUndefined();
  });

  it("respeita o desconto máximo configurado", () => {
    const r = generateCandidates(marcia, items, { ...DEFAULT_SETTINGS, maxDiscountPct: 15 });
    expect(r.valid.every((c) => (c.discountPct ?? 0) <= 15)).toBe(true);
  });

  it("ordena pelo maior lucro bruto estimado", () => {
    const v = res.valid.map((c) => c.estWeeklyContributionCents);
    expect([...v].sort((a, b) => b - a)).toEqual(v);
  });

  it("condições oficiais vêm do código, com horário e regras", () => {
    const c = res.valid[0];
    expect(c.conditions).toContain("De terça a quinta, das 15h às 18h");
    expect(c.conditions).toContain("Limitado a 1 resgate por pessoa");
  });

  it("com CMV absurdo não sugere oferta com prejuízo", () => {
    const r = generateCandidates({ ...marcia, cmvPct: 0.9 }, items, DEFAULT_SETTINGS);
    expect(r.valid.every((c) => c.marginPct > 0)).toBe(true);
    expect(r.warning).toBeTruthy();
  });
});
