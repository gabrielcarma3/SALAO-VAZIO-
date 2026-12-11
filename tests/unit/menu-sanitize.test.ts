import { describe, expect, it } from "vitest";
import { MAX_MENU_ITEMS, sanitizeMenu } from "@/lib/ai/menu-sanitize";

describe("sanitizeMenu: cardápios reais não derrubam a leitura", () => {
  it("corta descrição e nome longos em vez de falhar", () => {
    const out = sanitizeMenu({ items: [{ name: "X".repeat(120), description: "d".repeat(400), category: "principal", price_brl: 42.5, confidence: "alta" }], warnings: [] });
    expect(out.items[0].name.length).toBeLessThanOrEqual(80);
    expect(out.items[0].description!.length).toBeLessThanOrEqual(160);
    expect(out.items[0].price_brl).toBe(42.5);
  });

  it("limita a quantidade e avisa", () => {
    const items = Array.from({ length: 150 }, (_, i) => ({ name: `Prato ${i}`, description: null, category: "principal", price_brl: 10, confidence: "alta" }));
    const out = sanitizeMenu({ items, warnings: [] });
    expect(out.items).toHaveLength(MAX_MENU_ITEMS);
    expect(out.truncated).toBe(true);
  });

  it("nunca inventa preço: fora da faixa vira null com confiança baixa", () => {
    const out = sanitizeMenu({ items: [{ name: "Vinho raro", category: "bebida", price_brl: 5000, confidence: "alta" }] });
    expect(out.items[0]).toMatchObject({ price_brl: null, confidence: "baixa" });
  });

  it("aceita preço escrito como texto brasileiro", () => {
    const out = sanitizeMenu({ items: [{ name: "Picanha", category: "principal", price_brl: "R$ 1.250,00", confidence: "alta" }, { name: "Suco", category: "bebida", price_brl: "9,90", confidence: "alta" }] });
    expect(out.items.map((i) => i.price_brl)).toEqual([1250, 9.9]);
  });

  it("categoria desconhecida vira 'outro'; item sem nome e duplicado saem", () => {
    const out = sanitizeMenu({ items: [{ name: "Açaí", category: "acai", price_brl: 20 }, { name: "acai" }, { name: "  " }, null] });
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ category: "outro", confidence: "media" });
  });

  it("saída vazia ou estranha não quebra", () => {
    expect(sanitizeMenu(null).items).toEqual([]);
    expect(sanitizeMenu({ items: "x", warnings: [1, "ok", ...Array(10).fill("a")] }).warnings).toHaveLength(5);
  });
});
