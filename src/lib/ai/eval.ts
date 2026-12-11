import "server-only";
import { sql } from "@/lib/db";
import { appUrl } from "@/lib/qr";
import { isMock, runStructured } from "./run";
import { resolveModel } from "./pricing";
import type { PromptVersion } from "./prompts";
import type { MenuOutput } from "./schemas";
import { DEMO_MENUS, demoMenuAsOutput } from "@/lib/demo/menus";

export const EVAL_VARIANTS = [
  { tag: "inclinada", label: "foto inclinada com sombra" },
  { tag: "pouca-luz", label: "pouca luz, girada e com ruído" },
  { tag: "tremida", label: "de longe, tremida e comprimida" },
] as const;

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

export type Mistake = { item: string; kind: "faltou" | "categoria" | "preco" | "inventou_preco" | "extra"; expected?: string; got?: string };

export function scoreMenu(truth: MenuOutput["items"], got: MenuOutput["items"]) {
  const byName = new Map(got.map((i) => [norm(i.name), i]));
  let found = 0, prices = 0, cats = 0, invented = 0, nullTruth = 0;
  const mistakes: Mistake[] = [];
  const fmt = (p: number | null) => (p == null ? "sem preço" : `R$ ${p.toFixed(2).replace(".", ",")}`);
  for (const t of truth) {
    if (t.price_brl == null) nullTruth++;
    const g = byName.get(norm(t.name));
    if (!g) {
      mistakes.push({ item: t.name, kind: "faltou" });
      continue;
    }
    found++;
    if (g.category === t.category) cats++;
    else mistakes.push({ item: t.name, kind: "categoria", expected: t.category, got: g.category });
    const same = (g.price_brl == null && t.price_brl == null) || (g.price_brl != null && t.price_brl != null && Math.abs(g.price_brl - t.price_brl) < 0.01);
    if (same) prices++;
    else if (t.price_brl == null && g.price_brl != null) {
      invented++;
      mistakes.push({ item: t.name, kind: "inventou_preco", expected: fmt(t.price_brl), got: fmt(g.price_brl) });
    } else mistakes.push({ item: t.name, kind: "preco", expected: fmt(t.price_brl), got: fmt(g.price_brl) });
  }
  const truthNames = new Set(truth.map((t) => norm(t.name)));
  const extras = got.filter((g) => !truthNames.has(norm(g.name)));
  for (const e of extras.slice(0, 5)) mistakes.push({ item: e.name, kind: "extra" });
  return { total: truth.length, found, prices, cats, invented, nullTruth, extra: extras.length, mistakes };
}

type Score = Omit<ReturnType<typeof scoreMenu>, "mistakes">;

/** Roda a leitura de cardápio nas 9 fotos degradadas e compara com o gabarito. */
export async function runMenuEval(prompt: PromptVersion) {
  const jobs = DEMO_MENUS.flatMap((m) => EVAL_VARIANTS.map((v) => ({ menu: m, variant: v })));
  const results: { image: string; label: string; ok: boolean; latencyMs: number; score: Score; mistakes: Mistake[]; error: string | null }[] = [];
  const push = (image: string, label: string, ok: boolean, latencyMs: number, s: ReturnType<typeof scoreMenu>, error: string | null) => {
    const { mistakes, ...score } = s;
    results.push({ image, label, ok, latencyMs, score, mistakes, error });
  };
  const queue = [...jobs];
  async function worker() {
    while (queue.length) {
      const job = queue.shift()!;
      const image = `${job.menu.id}--${job.variant.tag}`;
      const started = Date.now();
      let data: Buffer;
      try {
        data = Buffer.from(await (await fetch(`${appUrl()}/evals/${image}.jpg`)).arrayBuffer());
      } catch {
        push(image, job.variant.label, false, 0, scoreMenu(demoMenuAsOutput(job.menu).items, []), "imagem não encontrada");
        continue;
      }
      const r = await runStructured({
        key: "menu_extraction",
        promptOverride: prompt,
        vars: { name: job.menu.restaurant, kind: job.menu.kind, demo_menu_id: job.menu.id },
        image: { data, mediaType: "image/jpeg" },
        fallback: () => ({ items: [], warnings: [] }),
        timeoutMs: 55_000,
      });
      push(image, job.variant.label, !r.usedFallback, Date.now() - started, scoreMenu(demoMenuAsOutput(job.menu).items, r.output.items), r.error);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  results.sort((a, b) => a.image.localeCompare(b.image));

  const sum = (k: keyof Score) => results.reduce((acc, r) => acc + r.score[k], 0);
  const total = sum("total");
  const summary = {
    images: results.length,
    valid: results.filter((r) => r.ok).length,
    names: total ? sum("found") / total : 0,
    prices: total ? sum("prices") / total : 0,
    categories: total ? sum("cats") / total : 0,
    invented: sum("invented"),
    inventedOpportunities: sum("nullTruth"),
    extraItems: sum("extra"),
    avgLatencyMs: Math.round(results.reduce((a, r) => a + r.latencyMs, 0) / Math.max(1, results.length)),
  };
  await sql`insert into eval_runs (prompt_version_id, version, model, summary, results)
            values (${prompt.id || null}, ${prompt.version}, ${isMock() ? "simulado" : resolveModel(prompt.model)}, ${sql.json(summary)}, ${sql.json(results)})`;
  return { summary, results };
}
