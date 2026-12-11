import { streamText, Output } from "ai";
import { requireOwnedRestaurant } from "@/lib/restaurants";
import { allowIp } from "@/lib/ratelimit";
import { getActivePrompt } from "@/lib/ai/prompts";
import { anthropic, buildMessages, isMock, logRun } from "@/lib/ai/run";
import { resolveModel } from "@/lib/ai/pricing";
import { menuSchema } from "@/lib/ai/schemas";
import { MAX_MENU_ITEMS, sanitizeMenu } from "@/lib/ai/menu-sanitize";
import { demoMenuAsOutput, findDemoMenu } from "@/lib/demo/menus";
import { KIND_LABEL } from "@/lib/labels";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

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
  if (!(await allowIp("ai_menu", 50, 3600))) return Response.json({ error: "Limite de leituras atingido. Tente em alguns minutos." }, { status: 429 });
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
      const finishWithCache = async (reason: string, hint?: string) => {
        if (demo) {
          const out = demoMenuAsOutput(demo);
          send({ type: "done", items: out.items, warnings: [], usedFallback: true, cached: true });
        } else {
          const base = "Não consegui ler itens nesta foto. Tente uma foto mais nítida, de frente e com boa luz, ou digite os itens à mão.";
          send({ type: "error", message: hint ? `${hint} ${base}` : base });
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
          timeout: 100_000,
          onError: () => {},
        });

        let lastSent = 0;
        let lastCount = 0;
        let lastRaw: unknown = null;
        let streamFinished = false;
        try {
          for await (const partial of result.partialOutputStream) {
            lastRaw = partial;
            const items = sanitizeMenu(partial).items;
            // envia só itens completos (o último pode estar pela metade), no máximo a cada 120 ms
            const complete = items.slice(0, Math.max(0, items.length - 1));
            if (complete.length > lastCount && Date.now() - lastSent > 120) {
              send({ type: "partial", items: complete });
              lastSent = Date.now();
              lastCount = complete.length;
            }
          }
          streamFinished = true;
        } catch {
          // tempo esgotado ou conexão caiu: aproveitamos o que já foi lido
        }

        // Saída completa e válida? Ótimo. Se não (cardápio enorme, descrição longa, leitura interrompida),
        // salvamos o que foi lido em vez de jogar tudo fora: o dono confere a tabela de qualquer jeito.
        const final = await Promise.resolve(result.output).catch(() => null);
        const schemaValid = final != null && menuSchema.safeParse(final).success;
        const source = final ?? lastRaw;
        const sane = sanitizeMenu(source);
        const interrupted = final == null && !streamFinished;
        const items = interrupted ? sane.items.slice(0, -1) : sane.items;
        const warnings = [...sane.warnings];
        if (interrupted) warnings.unshift("A leitura parou antes do fim. Confira se faltou algum item e adicione à mão.");
        if (sane.truncated) warnings.unshift(`Cardápio muito grande: mostramos os primeiros ${MAX_MENU_ITEMS} itens.`);

        if (!items.length) {
          await finishWithCache(interrupted ? "interrompido sem itens" : "nenhum item lido", sane.warnings[0]);
          controller.close();
          return;
        }
        const usage = await Promise.resolve(result.usage).catch(() => undefined);
        send({ type: "done", items, warnings: warnings.slice(0, 5), usedFallback: false, cached: false });
        await logRun({
          key: "menu_extraction",
          promptVersionId: prompt.id,
          restaurantId,
          model,
          inputTokens: usage?.inputTokens,
          outputTokens: usage?.outputTokens,
          latencyMs: Date.now() - started,
          schemaValid,
          retried: false,
          usedFallback: !schemaValid,
          error: schemaValid ? undefined : interrupted ? "leitura interrompida; itens aproveitados" : "saída fora do formato; itens aproveitados",
        });
      } catch (e) {
        await finishWithCache(e instanceof Error ? e.message : String(e));
      }
      controller.close();
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
