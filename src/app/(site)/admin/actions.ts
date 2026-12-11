"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkPasscode, grantAdmin, isAdmin } from "@/lib/auth/session";
import { allowIp } from "@/lib/ratelimit";
import { setupDatabase } from "@/lib/db/setup";
import { resetDemoEvents, seedNetwork } from "@/lib/demo/seed";
import { hasDatabase } from "@/lib/db";
import { env } from "@/lib/env";
import { z } from "zod";
import { sql } from "@/lib/db";
import { PROMPT_KEYS } from "@/lib/ai/schemas";
import { clearPromptCache, type PromptVersion } from "@/lib/ai/prompts";
import { testPromptVersion } from "@/lib/ai/prompt-tests";
import { saveSetting, SETTINGS_META, type AppSettings } from "@/lib/settings";
import { runMenuEval } from "@/lib/ai/eval";
import { getActivePrompt } from "@/lib/ai/prompts";

export type ActionState = { ok?: boolean; message?: string; log?: string[] } | undefined;

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  if (hasDatabase()) {
    try {
      if (!(await allowIp("admin_login", 8, 600))) return { ok: false, message: "Muitas tentativas. Espere alguns minutos." };
    } catch {
      // banco ainda não preparado: segue sem rate limit
    }
  }
  if (!env("ADMIN_PASSCODE")) {
    return { ok: false, message: "O servidor ainda não tem a variável ADMIN_PASSCODE. Cadastre-a no Vercel (nome em maiúsculas) e faça um Redeploy." };
  }
  if (!env("SESSION_SECRET") && process.env.NODE_ENV === "production") {
    return { ok: false, message: "Falta a variável SESSION_SECRET no Vercel. Cadastre-a e faça um Redeploy." };
  }
  if (!checkPasscode(String(form.get("passcode") ?? ""))) return { ok: false, message: "Senha incorreta." };
  await grantAdmin();
  redirect("/admin");
}

async function guard() {
  if (!(await isAdmin())) throw new Error("Sem permissão");
}

export async function setupAction(): Promise<ActionState> {
  await guard();
  try {
    const log = await setupDatabase();
    revalidatePath("/", "layout");
    return { ok: true, log };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

export async function resetDemoAction(): Promise<ActionState> {
  await guard();
  await resetDemoEvents();
  revalidatePath("/", "layout");
  return { ok: true, message: "Demo da Cantina da Márcia zerada: pronta para a apresentação." };
}

export async function reseedNetworkAction(): Promise<ActionState> {
  await guard();
  const r = await seedNetwork();
  revalidatePath("/", "layout");
  return { ok: true, message: `Rede simulada recriada: ${r.restaurants} restaurantes, ${r.scans} escaneamentos, ${r.activations} ativações.` };
}

export async function deleteLiveRestaurantAction(id: string): Promise<ActionState> {
  await guard();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "Restaurante inválido." };
  // só restaurantes criados ao vivo: a demo e a rede simulada ficam protegidas
  const gone = await sql`delete from restaurants where id = ${id} and not is_demo and not is_seed returning name`;
  revalidatePath("/", "layout");
  return gone.length ? { ok: true, message: `"${gone[0].name}" apagado.` } : { ok: false, message: "Não encontrado (ou é da demo/rede simulada)." };
}

// ---------------- Prompts ----------------

const newVersionInput = z.object({
  key: z.enum(PROMPT_KEYS),
  system: z.string().trim().min(20, "Instruções muito curtas").max(6000),
  template: z.string().trim().min(5).max(2000),
  model: z.string().trim().min(3).max(60),
  temperature: z.coerce.number().min(0).max(1),
  notes: z.string().trim().min(3, "Descreva o que mudou").max(300),
});

export async function createPromptVersionAction(input: z.input<typeof newVersionInput>): Promise<{ ok: boolean; message: string; id?: string }> {
  await guard();
  const parsed = newVersionInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const d = parsed.data;
  const [{ next }] = await sql<{ next: number }[]>`select coalesce(max(version), 0) + 1 as next from prompt_versions where key = ${d.key}`;
  const [row] = await sql<{ id: string }[]>`
    insert into prompt_versions (key, version, model, temperature, system_prompt, user_template, notes, is_active)
    values (${d.key}, ${next}, ${d.model}, ${d.temperature}, ${d.system}, ${d.template}, ${d.notes}, false) returning id`;
  revalidatePath("/admin");
  return { ok: true, message: `Versão v${next} criada. Agora teste antes de ativar.`, id: row.id };
}

export async function testPromptAction(id: string): Promise<{ ok: boolean; summary: string; output?: unknown; error?: string | null }> {
  await guard();
  const [p] = await sql<PromptVersion[]>`select id, key, version, model, temperature::float as temperature, system_prompt, user_template, notes, is_active, last_test_ok_at, created_at from prompt_versions where id = ${id}`;
  if (!p) return { ok: false, summary: "Versão não encontrada" };
  const res = await testPromptVersion(p);
  if (res.ok) await sql`update prompt_versions set last_test_ok_at = now() where id = ${id}`;
  revalidatePath("/admin");
  return { ok: res.ok, summary: res.summary, output: res.output, error: res.error };
}

export async function activatePromptAction(id: string): Promise<{ ok: boolean; message: string }> {
  await guard();
  const [p] = await sql<{ key: string; version: number; last_test_ok_at: Date | null }[]>`select key, version, last_test_ok_at from prompt_versions where id = ${id}`;
  if (!p) return { ok: false, message: "Versão não encontrada" };
  if (!p.last_test_ok_at) return { ok: false, message: "Teste a versão antes de ativar." };
  await sql.begin(async (tx) => {
    await tx`update prompt_versions set is_active = false where key = ${p.key} and is_active`;
    await tx`update prompt_versions set is_active = true where id = ${id}`;
  });
  clearPromptCache();
  revalidatePath("/admin");
  return { ok: true, message: `v${p.version} ativa. Leva até 5 segundos para valer em todo o site.` };
}

export async function saveSettingsAction(values: Partial<Record<keyof AppSettings, number>>): Promise<{ ok: boolean; message: string }> {
  await guard();
  try {
    for (const [k, v] of Object.entries(values)) {
      if (!(k in SETTINGS_META)) continue;
      await saveSetting(k as keyof AppSettings, Number(v));
    }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Erro ao salvar" };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Travas salvas. Valem para as próximas sugestões de oferta e ativações." };
}

export async function runEvalAction(versionId?: string): Promise<{ ok: boolean; message: string }> {
  await guard();
  let prompt: PromptVersion | undefined;
  if (versionId) {
    [prompt] = await sql<PromptVersion[]>`select id, key, version, model, temperature::float as temperature, system_prompt, user_template, notes, is_active, last_test_ok_at, created_at from prompt_versions where id = ${versionId} and key = 'menu_extraction'`;
  } else {
    prompt = await getActivePrompt("menu_extraction");
  }
  if (!prompt) return { ok: false, message: "Versão não encontrada" };
  const { summary } = await runMenuEval(prompt);
  revalidatePath("/admin");
  return { ok: true, message: `Avaliação da v${prompt.version} concluída: ${Math.round(summary.names * 100)}% dos itens, ${Math.round(summary.prices * 100)}% dos preços exatos, ${summary.invented} preço(s) inventado(s).` };
}
