import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

// Chamado 1x por dia pelo Vercel Cron: mantém o Supabase gratuito ativo e limpa o rate limit antigo.
export async function GET(req: Request) {
  const secret = env("CRON_SECRET");
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  await sql`delete from rate_events where created_at < now() - interval '1 day'`;
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from restaurants`;
  return NextResponse.json({ ok: true, restaurants: n, at: new Date().toISOString() });
}
