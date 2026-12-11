import "server-only";
import { appUrl } from "@/lib/qr";
import { runStructured } from "./run";
import type { PromptVersion } from "./prompts";
import type { PromptKey } from "./schemas";
import { DEMO_MENUS, demoMenuAsOutput } from "@/lib/demo/menus";
import { generateCandidates, DEFAULT_SETTINGS } from "@/lib/offers/engine";
import { fallbackKitCopy, fallbackInsight } from "./mocks";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Roda uma versão de prompt contra um exemplo fixo. Para o cardápio, compara com o gabarito. */
export async function testPromptVersion(p: PromptVersion) {
  const key = p.key as PromptKey;
  const menu = DEMO_MENUS[0];
  if (key === "menu_extraction") {
    const res = await fetch(`${appUrl()}/demo-menus/${menu.id}.jpg`);
    const data = Buffer.from(await res.arrayBuffer());
    const r = await runStructured({
      key, promptOverride: p, vars: { name: menu.restaurant, kind: "Comida executiva", demo_menu_id: menu.id }, image: { data, mediaType: "image/jpeg" },
      fallback: () => ({ items: [], warnings: ["falhou"] }), timeoutMs: 50_000,
    });
    const truth = demoMenuAsOutput(menu).items;
    const got = new Map(r.output.items.map((i) => [norm(i.name), i]));
    let names = 0, prices = 0, cats = 0, invented = 0;
    for (const t of truth) {
      const g = got.get(norm(t.name));
      if (!g) continue;
      names++;
      if (g.category === t.category) cats++;
      if ((g.price_brl == null && t.price_brl == null) || (g.price_brl != null && t.price_brl != null && Math.abs(g.price_brl - t.price_brl) < 0.01)) prices++;
      if (t.price_brl == null && g.price_brl != null) invented++;
    }
    return {
      ok: !r.usedFallback,
      error: r.error,
      summary: `${names}/${truth.length} itens encontrados · ${prices}/${truth.length} preços exatos · ${cats}/${truth.length} categorias · ${invented} preço(s) inventado(s)`,
      output: r.output,
    };
  }
  if (key === "offer_choice") {
    const items = menu.sections.flatMap((s) => s.items).map((i) => ({ name: i.name, category: i.category, priceCents: i.price == null ? null : Math.round(i.price * 100) }));
    const eng = generateCandidates({ seats: 40, avgTicketCents: 4800, cmvPct: 0.33, idleSlots: [2, 3, 4].flatMap((dow) => [15, 16, 17].map((hour) => ({ dow, hour }))) }, items, DEFAULT_SETTINGS);
    const brief = eng.valid.slice(0, 8).map((c) => ({ id: c.id, titulo: c.title, margem_por_resgate: `${Math.round(c.marginPct * 100)}%`, clientes_extras_estimados_por_semana: c.estExtraCustomersPerWeek, lucro_bruto_extra_estimado_por_semana: `R$ ${(c.estWeeklyContributionCents / 100).toFixed(0)}` }));
    const ids = new Set(brief.map((b) => b.id));
    const r = await runStructured({
      key, promptOverride: p,
      vars: { restaurant_json: JSON.stringify({ nome: "Cantina da Márcia", tipo: "Comida executiva", lugares: 40, ticket_medio: "R$ 48" }), idle_summary: "de terça a quinta, das 15h às 18h (9 horas vazias por semana)", candidates_json: JSON.stringify(brief) },
      check: (o) => (ids.has(o.chosen_id) ? null : `chosen_id inválido: ${o.chosen_id}`),
      fallback: () => ({ chosen_id: "", rationale: "", owner_tip: "" }),
    });
    return { ok: !r.usedFallback, error: r.error, summary: r.usedFallback ? "Falhou na validação" : `Escolheu ${r.output.chosen_id}`, output: r.output };
  }
  if (key === "kit_copy") {
    const vars = { name: "Cantina da Márcia", kind: "Comida executiva", neighborhood: "Cambuí", tone: "Acolhedor", offer_title: "2 por 1 em pratos executivos", top_items: "Executivo de frango grelhado, Executivo de bife acebolado, Parmegiana da casa" };
    const r = await runStructured({ key, promptOverride: p, vars, fallback: () => fallbackKitCopy(vars) });
    return { ok: !r.usedFallback, error: r.error, summary: r.usedFallback ? "Falhou na validação" : `Headline: “${r.output.headline}”`, output: r.output };
  }
  const metrics = JSON.stringify({ periodo: "últimos 7 dias", scans: 64, ativacoes: 29, resgates: 21, por_peca: [{ peca: "Display de mesa", scans: 41, ativacoes: 22, resgates: 17 }, { peca: "Adesivo de porta", scans: 9, ativacoes: 2, resgates: 1 }, { peca: "Story do Instagram", scans: 14, ativacoes: 5, resgates: 3 }] });
  const r = await runStructured({ key, promptOverride: p, vars: { name: "Cantina da Márcia", kind: "Comida executiva", metrics_json: metrics }, fallback: () => fallbackInsight({ metrics_json: metrics }) });
  return { ok: !r.usedFallback, error: r.error, summary: r.usedFallback ? "Falhou na validação" : `“${r.output.title}”`, output: r.output };
}
