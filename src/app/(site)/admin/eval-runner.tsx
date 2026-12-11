"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { runEvalAction } from "./actions";

export function EvalRunner({ versions }: { versions: { id: string; version: number; active: boolean }[] }) {
  const active = versions.find((v) => v.active);
  const [id, setId] = useState(active?.id ?? versions[0]?.id ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <select value={id} onChange={(e) => setId(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-3 text-sm" aria-label="Versão do prompt">
        {versions.map((v) => (
          <option key={v.id} value={v.id}>v{v.version}{v.active ? " (ativa)" : ""}</option>
        ))}
      </select>
      <Button
        disabled={pending || !id}
        onClick={() =>
          start(async () => {
            setMsg(null);
            setMsg(await runEvalAction(id));
            router.refresh();
          })
        }
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <FlaskConical className="size-4" />} {pending ? "Avaliando 9 fotos…" : "Rodar avaliação"}
      </Button>
      {msg && <p className={msg.ok ? "w-full text-sm text-ok" : "w-full text-sm text-brand-700"}>{msg.message}</p>}
    </div>
  );
}
