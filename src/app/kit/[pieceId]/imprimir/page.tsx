import { notFound } from "next/navigation";
import { getPieceBundle, isUuid } from "@/lib/kit";
import { pieceUrl } from "@/lib/qr";
import { Qr } from "@/components/qr";
import { LogoMark } from "@/components/brand";
import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";

const SIZES: Record<string, { page: string; w: string; h: string; label: string }> = {
  display_mesa: { page: "A6", w: "105mm", h: "148mm", label: "Display de mesa · A6" },
  adesivo_porta: { page: "A5", w: "148mm", h: "210mm", label: "Adesivo de porta · A5" },
  roteiro_garcom: { page: "A6", w: "105mm", h: "148mm", label: "Roteiro do garçom · A6" },
};

export default async function PrintPage({ params }: { params: Promise<{ pieceId: string }> }) {
  const { pieceId } = await params;
  if (!isUuid(pieceId)) notFound();
  const b = await getPieceBundle({ id: pieceId });
  if (!b || b.piece.kind === "story_instagram") notFound();
  const size = SIZES[b.piece.kind];
  const url = pieceUrl(b.piece.code);

  return (
    <div className="min-h-screen bg-[#e9e5e1] py-8 print:bg-white print:py-0">
      <style>{`@page { size: ${size.page}; margin: 0 } @media print { html, body { width: ${size.w}; height: ${size.h}; } }`}</style>
      <div className="no-print mx-auto mb-6 flex max-w-xl flex-wrap items-center justify-between gap-3 px-4">
        <p className="text-sm font-semibold text-ink-soft">{size.label} · {b.restaurant.name}</p>
        <PrintButton />
      </div>

      <article
        className="mx-auto flex flex-col overflow-hidden bg-white shadow-2xl print:shadow-none"
        style={{ width: size.w, height: size.h }}
      >
        {b.piece.kind === "roteiro_garcom" ? (
          <div className="flex h-full flex-col p-[9mm]">
            <p className="text-[9pt] font-bold uppercase tracking-[0.14em] text-brand">Roteiro do garçom · 15 segundos</p>
            <p className="mt-[4mm] text-[15pt] font-bold leading-snug">“{b.copy.waiter_script}”</p>
            <div className="mt-auto rounded-[3mm] bg-paper p-[4mm] text-[8pt] text-ink-soft">
              <p className="font-bold text-ink">Oferta: {b.offer.title}</p>
              <p className="mt-[1mm]">{b.offer.conditions}</p>
              <p className="mt-[2mm]">Para validar: peça o código de 6 letras e digite na tela “Caixa” do painel.</p>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between bg-brand px-[7mm] py-[3.5mm] text-white">
              <span className="text-[10pt] font-extrabold tracking-tight">Comer Fora</span>
              <span className="text-[8pt] font-semibold opacity-90">{b.restaurant.name}</span>
            </div>
            <div className="flex flex-1 flex-col px-[7mm] pb-[6mm] pt-[6mm]">
              <h1 className={b.piece.kind === "adesivo_porta" ? "text-[30pt] font-extrabold leading-[1.02] tracking-tight" : "text-[21pt] font-extrabold leading-[1.05] tracking-tight"}>
                {b.piece.kind === "adesivo_porta" ? b.copy.door_text : b.copy.headline}
              </h1>
              {b.piece.kind === "display_mesa" && <p className="mt-[3mm] text-[10.5pt] leading-snug text-ink-soft">{b.copy.subheadline}</p>}
              <div className="mt-auto flex items-end gap-[5mm]">
                <Qr text={url} className={b.piece.kind === "adesivo_porta" ? "size-[62mm] shrink-0" : "size-[40mm] shrink-0"} />
                <div className="pb-[1mm]">
                  <p className="text-[11pt] font-extrabold leading-tight">{b.copy.cta}</p>
                  <p className="mt-[1mm] text-[8pt] text-muted">Leva 10 segundos e não precisa baixar nada.</p>
                </div>
              </div>
              <div className="mt-[4mm] border-t border-line pt-[2.5mm]">
                <p className="text-[8.5pt] font-bold">{b.offer.title}</p>
                <p className="mt-[0.5mm] text-[6.5pt] leading-snug text-muted">{b.offer.conditions}</p>
              </div>
            </div>
            <div className="flex items-center gap-[2mm] px-[7mm] pb-[4mm] text-[6pt] text-muted">
              <LogoMark size={10} /> Salão Ativo · protótipo de case, dados fictícios · QR {b.piece.code}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
