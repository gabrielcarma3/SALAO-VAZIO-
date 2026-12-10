import { NextResponse } from "next/server";
import { databaseStatus } from "@/lib/db/setup";
import { hasDatabase } from "@/lib/db";
import { isMock } from "@/lib/ai/run";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = hasDatabase() ? await databaseStatus() : { connected: false, ready: false, version: null, error: "DATABASE_URL ausente" };
  return NextResponse.json({
    ok: db.connected && db.ready,
    database: db,
    ai: { mode: isMock() ? "mock" : "anthropic" },
    region: process.env.VERCEL_REGION ?? "local",
    time: new Date().toISOString(),
  });
}
