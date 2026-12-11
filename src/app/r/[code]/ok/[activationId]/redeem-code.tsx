"use client";
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui";
import { activationStatusAction } from "@/app/r/actions";

export function RedeemCode(p: { activationId: string; code: string; expiresAt: string; redeemed: boolean; isNew: boolean; firstName: string | null; offerTitle: string; restaurant: string }) {
  const [redeemed, setRedeemed] = useState(p.redeemed);
  const [left, setLeft] = useState(() => new Date(p.expiresAt).getTime() - Date.now());

  useEffect(() => {
    const t = setInterval(() => setLeft(new Date(p.expiresAt).getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, [p.expiresAt]);

  useEffect(() => {
    if (redeemed) return;
    const t = setInterval(async () => {
      const s = await activationStatusAction(p.activationId);
      if (s?.redeemed) setRedeemed(true);
    }, 3000);
    return () => clearInterval(t);
  }, [p.activationId, redeemed]);

  if (redeemed) {
    return (
      <Card className="animate-pop p-8 text-center">
        <CheckCircle2 className="mx-auto size-16 text-ok" />
        <p className="mt-4 text-2xl font-extrabold">Oferta resgatada!</p>
        <p className="mt-1 text-muted">{p.offerTitle} no {p.restaurant}. Bom apetite{p.firstName ? `, ${p.firstName}` : ""}!</p>
      </Card>
    );
  }

  const expired = left <= 0;
  const mm = Math.max(0, Math.floor(left / 60000));
  const ss = Math.max(0, Math.floor((left % 60000) / 1000));

  return (
    <div className="space-y-4 text-center">
      <p className="text-sm font-semibold text-muted">
        {p.isNew ? "🎉 Primeira vez no Comer Fora! " : ""}Mostre este código ao garçom ou no caixa
      </p>
      <Card className="p-6" aria-live="polite">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Seu código</p>
        <p className={expired ? "mt-2 font-mono text-5xl font-extrabold tracking-[0.18em] text-muted line-through" : "mt-2 font-mono text-5xl font-extrabold tracking-[0.18em] text-brand"}>
          {p.code}
        </p>
        <p className="mt-3 text-sm tabular text-muted">
          {expired ? "Código expirado. Volte à página da oferta para gerar outro." : `Válido por ${mm}:${String(ss).padStart(2, "0")}`}
        </p>
      </Card>
      <Card className="p-4 text-left text-sm">
        <p className="font-bold">{p.offerTitle}</p>
        <p className="text-muted">{p.restaurant}</p>
      </Card>
      <p className="text-xs text-muted">Esta tela atualiza sozinha quando o caixa validar o código.</p>
    </div>
  );
}
