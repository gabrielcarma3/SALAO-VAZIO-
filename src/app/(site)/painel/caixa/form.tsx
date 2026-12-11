"use client";
import { useRef, useState, useTransition } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { redeemAction, type RedeemResult } from "../actions";

export function CaixaForm({ restaurantId }: { restaurantId: string }) {
  const [code, setCode] = useState("");
  const [bill, setBill] = useState("");
  const [result, setResult] = useState<RedeemResult | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLInputElement>(null);

  return (
    <div className="mx-auto max-w-md">
      <Card className="p-6">
        <p className="text-lg font-extrabold">Validar código do cliente</p>
        <p className="mt-1 text-sm text-muted">Peça o código de 6 caracteres que aparece no celular do cliente.</p>
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await redeemAction(restaurantId, code, bill);
              setResult(res);
              if (res.ok) {
                setCode("");
                setBill("");
              }
              ref.current?.focus();
            });
          }}
        >
          <input
            ref={ref}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            placeholder="ABC123"
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            aria-label="Código do cliente"
            className="h-20 w-full rounded-2xl border-2 border-line bg-white text-center font-mono text-4xl font-extrabold tracking-[0.3em] outline-none focus:border-brand"
          />
          <label className="block">
            <span className="text-sm font-semibold">Valor da conta (opcional)</span>
            <Input value={bill} onChange={(e) => setBill(e.target.value)} inputMode="decimal" placeholder="R$ 0,00" className="mt-1" />
          </label>
          <Button size="lg" className="h-13 w-full" disabled={code.length !== 6 || pending}>
            {pending && <Loader2 className="size-4 animate-spin" />} Validar
          </Button>
        </form>
      </Card>
      {result && (
        <Card role="status" aria-live="polite" className={cn("mt-4 flex items-start gap-3 p-5 animate-pop", result.ok ? "border-ok/30 bg-ok-50" : "border-brand/20 bg-brand-50")}>
          {result.ok ? <CheckCircle2 className="size-7 shrink-0 text-ok" /> : <XCircle className="size-7 shrink-0 text-brand" />}
          <div>
            {result.ok ? (
              <>
                <p className="text-lg font-extrabold text-ok">Código válido ✅</p>
                <p className="text-sm">Aplique: <strong>{result.offerTitle}</strong>{result.firstName ? ` para ${result.firstName}` : ""}.</p>
                {result.isNew && <p className="mt-1 text-xs font-semibold text-brand">Primeira vez deste cliente no Comer Fora!</p>}
              </>
            ) : (
              <>
                <p className="text-lg font-extrabold text-brand-700">{result.status === "used" ? "Já utilizado" : result.status === "expired" ? "Expirado" : "Não encontrado"}</p>
                <p className="text-sm">{result.message}</p>
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
