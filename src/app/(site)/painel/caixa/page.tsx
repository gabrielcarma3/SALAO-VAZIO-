import type { Metadata } from "next";
import { getOwnedRestaurant } from "@/lib/restaurants";
import { PainelHeader } from "@/components/painel-header";
import { NoRestaurant } from "@/components/no-restaurant";
import { CaixaForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Caixa" };

export default async function CaixaPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r: id } = await searchParams;
  const r = await getOwnedRestaurant(id);
  if (!r) return <NoRestaurant />;
  return (
    <>
      <PainelHeader r={r} active="/painel/caixa" />
      <CaixaForm restaurantId={r.id} />
    </>
  );
}
