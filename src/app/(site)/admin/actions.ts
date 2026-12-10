"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkPasscode, grantAdmin, isAdmin } from "@/lib/auth/session";
import { allowIp } from "@/lib/ratelimit";
import { setupDatabase } from "@/lib/db/setup";
import { resetDemoEvents, seedNetwork } from "@/lib/demo/seed";
import { hasDatabase } from "@/lib/db";

export type ActionState = { ok?: boolean; message?: string; log?: string[] } | undefined;

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  if (hasDatabase()) {
    try {
      if (!(await allowIp("admin_login", 8, 600))) return { ok: false, message: "Muitas tentativas. Espere alguns minutos." };
    } catch {
      // banco ainda não preparado: segue sem rate limit
    }
  }
  if (!checkPasscode(String(form.get("passcode") ?? ""))) return { ok: false, message: "Código incorreto." };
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
