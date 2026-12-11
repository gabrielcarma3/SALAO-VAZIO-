import type { Metadata } from "next";
import { Download, Printer } from "lucide-react";
import { getLatestKit, getOwnedRestaurant } from "@/lib/restaurants";
import { PainelHeader } from "@/components/painel-header";
import { NoRestaurant } from "@/components/no-restaurant";
import { Badge, Card, LinkButton, buttonClass } from "@/components/ui";
import { Qr } from "@/components/qr";
import { pieceUrl, qrSvg } from "@/lib/qr";
import { PIECE_LABEL } from "@/lib/labels";
import type { KitCopyOutput } from "@/lib/ai/schemas";
import { PresentationMode, RegenerateKit } from "./client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kit e QR" };

export default async function KitPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r: id } = await searchParams;
  const r = await getOwnedRestaurant(id);
  if (!r) return <NoRestaurant />;
  const kit = await getLatestKit(r.id);
  if (!kit) {
    return (
      <>
        <PainelHeader r={r} active="/painel/kit" />
        <Card className="p-8 text-center">
          <p className="font-bold">Ainda não há kit.</p>
          <LinkButton href="/comecar" className="mt-4">Terminar a ativação</LinkButton>
        </Card>
      </>
    );
  }
  const copy = kit.copy as unknown as KitCopyOutput;
  const display = kit.pieces.find((p) => p.kind === "display_mesa")!;
  const bigQr = await qrSvg(pieceUrl(display.code));

  return (
    <>
      <PainelHeader r={r} active="/painel/kit" />
      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="brand">Display de mesa</Badge>
            {kit.used_fallback && <Badge>texto padrão</Badge>}
          </div>
          <p className="mt-4 text-3xl font-extrabold leading-tight tracking-tight">{copy.headline}</p>
          <p className="mt-2 text-ink-soft">{copy.subheadline}</p>
          <div className="mt-5 flex items-end gap-4">
            <Qr text={pieceUrl(display.code)} className="size-40 shrink-0 rounded-xl bg-white p-2 ring-1 ring-line" />
            <div>
              <p className="font-bold">{copy.cta}</p>
              <p className="mt-1 text-xs text-muted tabular">QR {display.code}</p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <PresentationMode svg={bigQr} headline={copy.headline} cta={copy.cta} restaurant={r.name} url={pieceUrl(display.code)} />
            <a href={`/kit/${display.id}/imprimir`} target="_blank" className={buttonClass("secondary", "md")}><Printer className="size-4" /> Imprimir</a>
            <a href={pieceUrl(display.code)} target="_blank" className={buttonClass("ghost", "md")}>Abrir como cliente</a>
          </div>
        </Card>
        <div className="space-y-4">
          <Card className="p-6">
            <Badge>Roteiro do garçom · 15 s</Badge>
            <p className="mt-3 text-[15px] leading-relaxed">“{copy.waiter_script}”</p>
          </Card>
          <Card className="p-6">
            <Badge>Legenda do Instagram</Badge>
            <p className="mt-3 text-sm leading-relaxed">{copy.instagram_caption}</p>
            <p className="mt-2 text-sm font-semibold text-brand">{copy.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}</p>
          </Card>
          <Card className="p-6">
            <p className="font-bold">Outras peças</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {kit.pieces.filter((p) => p.kind !== "display_mesa").map((p) =>
                p.kind === "story_instagram" ? (
                  <a key={p.id} href={`/api/kit/${p.id}/png`} className={buttonClass("secondary", "sm")} download><Download className="size-4" /> {PIECE_LABEL[p.kind]}</a>
                ) : (
                  <a key={p.id} href={`/kit/${p.id}/imprimir`} target="_blank" className={buttonClass("secondary", "sm")}><Printer className="size-4" /> {PIECE_LABEL[p.kind]}</a>
                ),
              )}
            </div>
          </Card>
          <RegenerateKit restaurantId={r.id} />
        </div>
      </div>
    </>
  );
}
