import { NextResponse } from "next/server";
import { databaseStatus } from "@/lib/db/setup";
import { hasDatabase } from "@/lib/db";
import { isMock } from "@/lib/ai/run";
import { configStatus } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = hasDatabase() ? await databaseStatus() : { connected: false, ready: false, version: null, error: "DATABASE_URL ausente" };
  return NextResponse.json({
    ok: db.connected && db.ready,
    database: db,
    ai: { mode: isMock() ? "mock" : "anthropic" },
    config: configStatus(), // só diz se existe, nunca o valor
    region: process.env.VERCEL_REGION ?? "local",
    time: new Date().toISOString(),
  });
}
