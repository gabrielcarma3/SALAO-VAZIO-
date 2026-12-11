"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import { activateAction, recordScanAction } from "../actions";

export function ScanBeacon({ code }: { code: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    recordScanAction(code).catch(() => {});
  }, [code]);
  return null;
}

export function ActivateFlow({ code, canActivate, when, restaurant }: { code: string; canActivate: boolean; when: string; restaurant: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (!canActivate) {
    return <p className="rounded-xl bg-warn-50 px-4 py-3 text-sm text-warn">Volte {when} para ativar esta oferta.</p>;
  }

  if (!open) {
    return (
      <Button size="lg" className="h-14 w-full text-base" onClick={() => setOpen(true)}>
        Ativar oferta
      </Button>
    );
  }

  return (
    <Card className="animate-pop p-5">
      <p className="text-lg font-extrabold">Continuar com iFood</p>
      <p className="mt-1 text-xs text-muted">
        Simulação: em produção, este QR abre o app do iFood direto na oferta, já com a sua conta. Aqui não pedimos telefone, e-mail ou CPF.
      </p>
      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="text-sm font-semibold">Como podemos te chamar? <span className="font-normal text-muted">(opcional)</span></span>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="Ex.: Lucas" className="mt-1" />
        </label>
        <label className="flex items-start gap-2.5 text-sm">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-4 accent-[#EA1D2C]" />
          <span>Aceito receber novidades de <strong>{restaurant}</strong> <span className="text-muted">(opcional)</span></span>
        </label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-brand-700">{error}</p>}
      <Button
        size="lg"
        className="mt-4 h-13 w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await activateAction(code, { name, consent });
            if (res.ok) router.push(`/r/${code}/ok/${res.activationId}`);
            else setError(res.error);
          })
        }
      >
        {pending && <Loader2 className="size-4 animate-spin" />} Gerar meu código
      </Button>
    </Card>
  );
}
