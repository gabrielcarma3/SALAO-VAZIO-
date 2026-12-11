import { NextResponse } from "next/server";
import { getOwnedRestaurant } from "@/lib/restaurants";
import { painelSnapshot } from "@/lib/painel";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("r");
  const r = await getOwnedRestaurant(id);
  if (!r) return NextResponse.json({ error: "Sem acesso" }, { status: 403 });
  return NextResponse.json(await painelSnapshot(r.id), { headers: { "Cache-Control": "no-store" } });
}
