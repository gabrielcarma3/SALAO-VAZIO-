import { CATEGORIES, type MenuOutput } from "./schemas";

/** Itens que a tela aceita de uma leitura (o salvamento aceita até 120). */
export const MAX_MENU_ITEMS = 120;

type Item = MenuOutput["items"][number];
const CONF = ["alta", "media", "baixa"] as const;

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

function toPrice(v: unknown): number | null | "invalid" {
  if (v == null) return null;
  let n: number;
  if (typeof v === "number") n = v;
  else if (typeof v === "string") n = Number(v.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  else return "invalid";
  if (!Number.isFinite(n) || n < 0 || n > 2000) return "invalid";
  return Math.round(n * 100) / 100;
}

/**
 * Transforma qualquer saída da IA (completa, fora dos limites ou interrompida no meio)
 * num cardápio válido: corta textos longos, descarta itens sem nome e nunca inventa preço.
 * Cardápios reais variam muito; uma descrição comprida não pode derrubar a leitura inteira.
 */
export function sanitizeMenu(raw: unknown): MenuOutput & { truncated: boolean } {
  const obj = (raw && typeof raw === "object" ? raw : {}) as { items?: unknown; warnings?: unknown };
  const list = Array.isArray(obj.items) ? obj.items : [];
  const seen = new Set<string>();
  const items: Item[] = [];
  let truncated = false;
  for (const it of list) {
    if (!it || typeof it !== "object") continue;
    const r = it as Record<string, unknown>;
    const name = typeof r.name === "string" ? r.name.replace(/\s+/g, " ").trim() : "";
    if (!name) continue;
    const key = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    if (seen.has(key)) continue;
    if (items.length >= MAX_MENU_ITEMS) {
      truncated = true;
      break;
    }
    seen.add(key);
    const desc = typeof r.description === "string" ? r.description.replace(/\s+/g, " ").trim() : "";
    const price = toPrice(r.price_brl);
    let confidence: Item["confidence"] = (CONF as readonly string[]).includes(r.confidence as string) ? (r.confidence as Item["confidence"]) : "media";
    if (price === "invalid") confidence = "baixa";
    items.push({
      name: cut(name, 80),
      description: desc ? cut(desc, 160) : null,
      category: (CATEGORIES as readonly string[]).includes(r.category as string) ? (r.category as Item["category"]) : "outro",
      price_brl: price === "invalid" ? null : price,
      confidence,
    });
  }
  const warnings = (Array.isArray(obj.warnings) ? obj.warnings : [])
    .filter((w): w is string => typeof w === "string" && w.trim().length > 0)
    .map((w) => cut(w.trim(), 160))
    .slice(0, 5);
  return { items, warnings, truncated };
}
