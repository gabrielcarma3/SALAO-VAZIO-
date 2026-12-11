import { ImageResponse } from "next/og";
import { getPieceBundle, isUuid } from "@/lib/kit";
import { pieceUrl, qrDataUrl } from "@/lib/qr";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ pieceId: string }> }) {
  const { pieceId } = await params;
  if (!isUuid(pieceId)) return new Response("Não encontrado", { status: 404 });
  const b = await getPieceBundle({ id: pieceId });
  if (!b) return new Response("Não encontrado", { status: 404 });
  const qr = await qrDataUrl(pieceUrl(b.piece.code));

  const img = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#EA1D2C", color: "white", padding: 90, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 38, fontWeight: 700 }}>
          <div style={{ display: "flex", background: "white", color: "#EA1D2C", borderRadius: 999, padding: "14px 30px" }}>Comer Fora</div>
          <div style={{ display: "flex", opacity: 0.9 }}>{b.restaurant.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 160 }}>
          <div style={{ display: "flex", fontSize: 108, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{b.copy.headline}</div>
          <div style={{ display: "flex", fontSize: 46, marginTop: 40, lineHeight: 1.25, opacity: 0.92 }}>{b.copy.subheadline}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: "auto", background: "white", color: "#1D1D1F", borderRadius: 48, padding: 56 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} width={460} height={460} alt="" />
          <div style={{ display: "flex", fontSize: 44, fontWeight: 800, marginTop: 28 }}>{b.copy.cta}</div>
          <div style={{ display: "flex", fontSize: 30, marginTop: 16, color: "#6F6B70", textAlign: "center" }}>{b.offer.title} · condições no QR</div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", fontSize: 24, marginTop: 36, opacity: 0.75 }}>
          {b.restaurant.neighborhood}, {b.restaurant.city} · protótipo de case, dados fictícios
        </div>
      </div>
    ),
    { width: 1080, height: 1920 },
  );
  img.headers.set("Content-Disposition", `attachment; filename="story-${b.piece.code}.png"`);
  return img;
}
