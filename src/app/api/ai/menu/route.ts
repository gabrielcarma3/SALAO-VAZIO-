import { streamText, Output } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { requireOwnedRestaurant } from "@/lib/restaurants";
import { allowIp } from "@/lib/ratelimit";
import { getActivePrompt } from "@/lib/ai/prompts";
import { buildMessages, isMock, logRun } from "@/lib/ai/run";
import { resolveModel } from "@/lib/ai/pricing";
import { menuSchema, type MenuOutput } from "@/lib/ai/schemas";
import { demoMenuAsOutput, findDemoMenu } from "@/lib/demo/menus";
import { KIND_LABEL } from "@/lib/labels";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

type Item = MenuOutput["items"][number];

function clean(items: Partial<Item>[]): Item[] {
  const seen = new Set<string>();
  const out: Item[] = [];
  for (const it of items) {
    if (!it?.name || !it.category || !it.confidence) continue;
    const key = it.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: it.name, description: it.description ?? null, category: it.category, price_brl: it.price_brl ?? null, confidence: it.confidence });
  }
  return out;
}

/** Lê a foto do cardápio e devolve os itens em streaming (NDJSON). Nada é salvo aqui: o dono confere antes. */
export async function POST(req: Request) {
  const form = await req.formData();
  const restaurantId = String(form.get("restaurantId") ?? "");
  const demo = findDemoMenu(String(form.get("demoMenuId") ?? ""));
  const file = form.get("image");

  let restaurant;
  try {
    restaurant = await requireOwnedRestaurant(restaurantId);
  } catch {
    return Response.json({ error: "Sem acesso a este restaurante." }, { status: 403 });
  }
  if (!(await allowIp("ai_menu", 15, 3600))) return Response.json({ error: "Limite de leituras atingido. Tente em alguns minutos." }, { status: 429 });
  if (!(file instanceof File)) return Response.json({ error: "Envie uma foto do cardápio." }, { status: 400 });
  if (!TYPES.includes(file.type)) return Response.json({ error: "Use uma imagem JPG, PNG ou WEBP." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Imagem muito grande (máximo 5 MB)." }, { status: 400 });

  const data = Buffer.from(await file.arrayBuffer());
  const prompt = await getActivePrompt("menu_extraction");
  const model = resolveModel(prompt.model);
  const started = Date.now();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      const finishWithCache = async (reason: string) => {
        if (demo) {
          const out = demoMenuAsOutput(demo);
          send({ type: "done", items: out.items, warnings: [], usedFallback: true, cached: true });
        } else {
          send({ type: "error", message: "Não consegui ler este cardápio. Tente uma foto mais nítida, de frente e com boa luz, ou adicione os itens à mão." });
        }
        await logRun({ key: "menu_extraction", promptVersionId: prompt.id, restaurantId, model, latencyMs: Date.now() - started, schemaValid: false, retried: false, usedFallback: Boolean(demo), error: reason });
      };

      try {
        if (isMock()) {
          const out = demoMenuAsOutput(demo ?? findDemoMenu("cantina-da-marcia")!);
          for (let i = 1; i <= out.items.length; i++) {
            await new Promise((r) => setTimeout(r, 110));
            send({ type: "partial", items: out.items.slice(0, i) });
          }
          send({ type: "done", items: out.items, warnings: [], usedFallback: false, cached: false });
          await logRun({ key: "menu_extraction", promptVersionId: prompt.id, restaurantId, model: "mock", latencyMs: Date.now() - started, schemaValid: true, retried: false, usedFallback: false });
          controller.close();
          return;
        }

        const result = streamText({
          model: anthropic(model),
          system: prompt.system_prompt,
          messages: buildMessages(prompt, { name: restaurant.name, kind: KIND_LABEL[restaurant.kind] ?? restaurant.kind }, { data, mediaType: file.type }),
          temperature: Number(prompt.temperature),
          output: Output.object({ schema: menuSchema }),
          maxRetries: 1,
          timeout: 50_000,
          onError: () => {},
        });

        let lastSent = 0;
        let lastCount = 0;
        for await (const partial of result.partialOutputStream) {
          const items = clean((partial?.items ?? []) as Partial<Item>[]);
          // envia só itens completos (o último pode estar pela metade), no máximo a cada 120 ms
          const complete = items.slice(0, Math.max(0, items.length - 1));
          if (complete.length > lastCount && Date.now() - lastSent > 120) {
            send({ type: "partial", items: complete });
            lastSent = Date.now();
            lastCount = complete.length;
          }
        }
        const final = await result.output;
        const parsed = menuSchema.safeParse(final);
        if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join("; "));
        const usage = await result.usage;
        const items = clean(parsed.data.items);
        send({ type: "done", items, warnings: parsed.data.warnings, usedFallback: false, cached: false });
        await logRun({ key: "menu_extraction", promptVersionId: prompt.id, restaurantId, model, inputTokens: usage?.inputTokens, outputTokens: usage?.outputTokens, latencyMs: Date.now() - started, schemaValid: true, retried: false, usedFallback: false });
      } catch (e) {
        await finishWithCache(e instanceof Error ? e.message : String(e));
      }
      controller.close();
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
