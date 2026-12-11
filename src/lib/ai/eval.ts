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

export function scoreMenu(truth: MenuOutput["items"], got: MenuOutput["items"]) {
  const byName = new Map(got.map((i) => [norm(i.name), i]));
  let found = 0, prices = 0, cats = 0, invented = 0, nullTruth = 0;
  for (const t of truth) {
    if (t.price_brl == null) nullTruth++;
    const g = byName.get(norm(t.name));
    if (!g) continue;
    found++;
    if (g.category === t.category) cats++;
    const same = (g.price_brl == null && t.price_brl == null) || (g.price_brl != null && t.price_brl != null && Math.abs(g.price_brl - t.price_brl) < 0.01);
    if (same) prices++;
    if (t.price_brl == null && g.price_brl != null) invented++;
  }
  const truthNames = new Set(truth.map((t) => norm(t.name)));
  const extra = got.filter((g) => !truthNames.has(norm(g.name))).length;
  return { total: truth.length, found, prices, cats, invented, nullTruth, extra };
}

type Score = ReturnType<typeof scoreMenu>;

/** Roda a leitura de cardápio nas 9 fotos degradadas e compara com o gabarito. */
export async function runMenuEval(prompt: PromptVersion) {
  const jobs = DEMO_MENUS.flatMap((m) => EVAL_VARIANTS.map((v) => ({ menu: m, variant: v })));
  const results: { image: string; label: string; ok: boolean; latencyMs: number; score: Score; error: string | null }[] = [];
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
        results.push({ image, label: job.variant.label, ok: false, latencyMs: 0, score: scoreMenu(demoMenuAsOutput(job.menu).items, []), error: "imagem não encontrada" });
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
      results.push({ image, label: job.variant.label, ok: !r.usedFallback, latencyMs: Date.now() - started, score: scoreMenu(demoMenuAsOutput(job.menu).items, r.output.items), error: r.error });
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
