import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { getPieceBundle } from "@/lib/kit";
import { offerIsLiveNow } from "@/lib/restaurants";
import { formatDays, formatHours } from "@/lib/offers/engine";
import { Badge, Card } from "@/components/ui";
import { ActivateFlow, ScanBeacon } from "./client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Oferta do Comer Fora", robots: { index: false } };

export default async function OfferPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = code.toUpperCase();
  const b = /^[A-Z0-9]{8}$/.test(clean) ? await getPieceBundle({ code: clean }) : null;
  if (!b) {
    return (
      <Card className="p-6 text-center">
        <p className="text-xl font-extrabold">QR não encontrado</p>
        <p className="mt-1 text-sm text-muted">Este código não existe ou foi removido pelo restaurante.</p>
      </Card>
    );
  }
  let offer = b.offer;
  if (offer.status !== "ativa") {
    const [o] = await sql<typeof offer[]>`select id, title, conditions, days, start_hour, end_hour, status from offers where restaurant_id = ${b.restaurant.id} and status = 'ativa' limit 1`;
    if (!o) {
      return (
        <Card className="p-6 text-center">
          <p className="text-xl font-extrabold">Oferta encerrada</p>
          <p className="mt-1 text-sm text-muted">{b.restaurant.name} não tem uma oferta ativa agora.</p>
        </Card>
      );
    }
    offer = o;
  }
  const live = offerIsLiveNow(offer);
  const when = `${formatDays(offer.days)}, ${formatHours(offer.start_hour, offer.end_hour)}`;

  return (
    <div className="space-y-4">
      <ScanBeacon code={clean} />
      <div>
        <p className="text-sm font-semibold text-muted">{b.restaurant.name} · {b.restaurant.neighborhood}</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">{offer.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {live ? <Badge tone="ok">● Valendo agora</Badge> : <Badge tone="warn">Vale {when}</Badge>}
          {!live && b.restaurant.is_demo && <Badge tone="dark">modo demonstração</Badge>}
        </div>
      </div>
      <Card className="p-5">
        <p className="text-[15px] font-semibold">{b.copy.subheadline}</p>
        <p className="mt-3 text-xs leading-relaxed text-muted">{offer.conditions}</p>
      </Card>
      <ActivateFlow code={clean} canActivate={live || b.restaurant.is_demo} when={when} restaurant={b.restaurant.name} />
    </div>
  );
}
