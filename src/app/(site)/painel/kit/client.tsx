"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Expand, Loader2, RefreshCw, X } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { LogoMark } from "@/components/brand";
import { generateKitAction } from "@/app/(site)/comecar/actions";

export function PresentationMode({ svg, headline, cta, restaurant, url }: { svg: string; headline: string; cta: string; restaurant: string; url: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <Button onClick={() => setOpen(true)}><Expand className="size-4" /> Modo apresentação</Button>
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-white p-6" role="dialog" aria-modal="true" aria-label="QR em tela cheia">
          <button onClick={() => setOpen(false)} className="absolute right-5 top-5 rounded-full p-2 hover:bg-black/5" aria-label="Fechar"><X className="size-6" /></button>
          <p className="rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-white">Comer Fora · {restaurant}</p>
          <p className="max-w-3xl text-center text-4xl font-extrabold tracking-tight md:text-5xl">{headline}</p>
          <div className="size-[min(60vh,80vw)] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="text-2xl font-bold">{cta}</p>
          <p className="flex items-center gap-2 text-xs text-muted"><LogoMark size={14} /> {url.replace(/^https?:\/\//, "")}</p>
        </div>
      )}
    </>
  );
}

export function RegenerateKit({ restaurantId }: { restaurantId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <Card className="p-6">
      <p className="font-bold">Gerar novo kit</p>
      <p className="mt-1 text-sm text-muted">Reescreve os textos com o prompt ativo no admin e cria QRs novos. Os QRs antigos continuam funcionando.</p>
      <Button
        variant="secondary"
        className="mt-3"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await generateKitAction(restaurantId);
            if (res.ok) router.refresh();
            else setError(res.error);
          })
        }
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Gerar novo kit
      </Button>
      {error && <p className="mt-2 text-sm text-brand-700">{error}</p>}
    </Card>
  );
}
