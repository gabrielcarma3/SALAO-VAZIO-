import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { addOwnerGrant } from "@/lib/auth/session";
import { DEMO_SLUG, demoOwnerToken } from "@/lib/demo/seed";

export const dynamic = "force-dynamic";

// Entra como a Dona Márcia: grava no cookie o acesso ao restaurante de demonstração.
export async function GET(req: Request) {
  try {
    const [r] = await sql<{ id: string }[]>`select id from restaurants where slug = ${DEMO_SLUG}`;
    if (!r) return NextResponse.redirect(new URL("/admin", req.url));
    await addOwnerGrant(r.id, demoOwnerToken());
    return NextResponse.redirect(new URL(`/painel?r=${r.id}`, req.url));
  } catch {
    return NextResponse.redirect(new URL("/admin", req.url));
  }
}
