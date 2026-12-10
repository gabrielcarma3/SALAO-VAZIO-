import "server-only";
import { headers } from "next/headers";
import { sql } from "@/lib/db";
import { sha256 } from "@/lib/auth/session";

export async function clientFingerprint() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  const ua = h.get("user-agent") ?? "";
  return { ipHash: sha256(`ip:${ip}`).slice(0, 24), visitorHash: sha256(`${ip}|${ua}|${new Date().toISOString().slice(0, 10)}`).slice(0, 24) };
}

/** Limite simples por janela deslizante, guardado no Postgres. Retorna true se a ação é permitida. */
export async function allow(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from rate_events
    where bucket = ${bucket} and created_at > now() - make_interval(secs => ${windowSeconds})`;
  if (n >= limit) return false;
  await sql`insert into rate_events (bucket) values (${bucket})`;
  return true;
}

export async function allowIp(action: string, limit: number, windowSeconds: number) {
  const { ipHash } = await clientFingerprint();
  return allow(`${action}:ip:${ipHash}`, limit, windowSeconds);
}
