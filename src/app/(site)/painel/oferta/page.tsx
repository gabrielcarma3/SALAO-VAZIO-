import type { Metadata } from "next";
import { ShieldCheck, Sparkles } from "lucide-react";
import { getActiveOffer, getMenu, getOwnedRestaurant } from "@/lib/restaurants";
import { PainelHeader } from "@/components/painel-header";
import { NoRestaurant } from "@/components/no-restaurant";
import { Badge, Card } from "@/components/ui";
import { CATEGORY_PLURAL, type Category } from "@/lib/offers/engine";
import { brl } from "@/lib/labels";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oferta e cardápio" };

export default async function OfertaPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r: id } = await searchParams;
  const r = await getOwnedRestaurant(id);
  if (!r) return <NoRestaurant />;
  const [offer, menu] = await Promise.all([getActiveOffer(r.id), getMenu(r.id)]);
  const edited = menu.filter((m) => m.edited_by_owner).length;
  return (
    <>
      <PainelHeader r={r} active="/painel/oferta" />
      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <Card className="p-6">
          {offer ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge tone="ok"><ShieldCheck className="size-3" /> margem de {Math.round(offer.margin_pct * 100)}% por resgate</Badge>
                <Badge>faturamento extra estimado: {brl(offer.est_weekly_revenue_cents)}/semana</Badge>
              </div>
              <p className="mt-4 text-3xl font-extrabold tracking-tight">{offer.title}</p>
              <p className="mt-2 text-sm text-ink-soft">{offer.conditions}</p>
              {offer.ai_rationale && (
                <div className="mt-5 rounded-xl bg-paper p-4">
                  <p className="flex items-center gap-2 text-sm font-bold"><Sparkles className="size-4 text-brand" /> Por que essa oferta</p>
                  <p className="mt-1 text-sm text-ink-soft">{offer.ai_rationale}</p>
                  {offer.owner_tip && <p className="mt-2 text-sm"><strong>Dica:</strong> {offer.owner_tip}</p>}
                </div>
              )}
              <p className="mt-4 text-xs text-muted">As condições acima são geradas pelo sistema a partir das regras da oferta, nunca escritas pela IA.</p>
            </>
          ) : (
            <p className="text-muted">Nenhuma oferta ativa.</p>
          )}
        </Card>
        <Card className="p-6">
          <div className="flex items-baseline justify-between">
            <p className="font-bold">Cardápio ({menu.length} itens)</p>
            <p className="text-xs text-muted">{edited} corrigidos pelo dono</p>
          </div>
          <ul className="mt-3 max-h-[460px] divide-y divide-line overflow-y-auto text-sm">
            {menu.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span className="font-semibold">{m.name}</span>
                  <span className="block text-xs text-muted">{CATEGORY_PLURAL[m.category as Category] ?? m.category}</span>
                </span>
                <span className="tabular">{m.price_cents == null ? "—" : brl(m.price_cents)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
