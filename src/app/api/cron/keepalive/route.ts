import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { reseedNetworkIfStale } from "@/lib/demo/seed";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Chamado 1x por dia pelo Vercel Cron: mantém o Supabase gratuito ativo e limpa o rate limit antigo.
export async function GET(req: Request) {
  const secret = env("CRON_SECRET");
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  await sql`delete from rate_events where created_at < now() - interval '1 day'`;
  // A rede simulada tem 4 semanas de histórico terminando no dia em que foi gerada.
  // Para os números de "últimos 7 dias" não envelhecerem, ela é recriada a cada ~20 h (só os restaurantes simulados).
  const reseeded = await reseedNetworkIfStale(20 * 3600_000);
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from restaurants`;
  return NextResponse.json({ ok: true, restaurants: n, reseeded, at: new Date().toISOString() });
}
