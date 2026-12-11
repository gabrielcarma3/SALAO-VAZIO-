import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { getOwnedRestaurant } from "@/lib/restaurants";
import { painelSnapshot } from "@/lib/painel";
import { PainelHeader } from "@/components/painel-header";
import { NoRestaurant } from "@/components/no-restaurant";
import type { InsightOutput } from "@/lib/ai/schemas";
import { LivePainel } from "./live";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Painel" };

export default async function PainelPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r: id } = await searchParams;
  const r = await getOwnedRestaurant(id);
  if (!r) return <NoRestaurant />;
  const [snapshot, insightRows] = await Promise.all([
    painelSnapshot(r.id),
    sql<{ content: InsightOutput; created_at: Date }[]>`select content, created_at from insights where restaurant_id = ${r.id} order by created_at desc limit 1`,
  ]);
  const [kit] = await sql<{ id: string }[]>`select id from kits where restaurant_id = ${r.id} limit 1`;
  return (
    <>
      <PainelHeader r={r} active="/painel" />
      <LivePainel restaurantId={r.id} initial={snapshot} insight={insightRows[0]?.content ?? null} hasKit={Boolean(kit)} />
    </>
  );
}
