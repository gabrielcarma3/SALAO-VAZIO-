"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FlaskConical, Loader2, Pencil, Power, Undo2, XCircle } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { AppSettings } from "@/lib/settings";
import { activatePromptAction, createPromptVersionAction, saveSettingsAction, testPromptAction } from "./actions";

type V = { id: string; version: number; model: string; temperature: number; system: string; template: string; notes: string | null; active: boolean; tested: boolean; createdAt: string };

export function PromptEditor({ promptKey, label, versions }: { promptKey: string; label: string; versions: V[] }) {
  const router = useRouter();
  const active = versions.find((v) => v.active);
  const [selectedId, setSelectedId] = useState(active?.id ?? versions[0]?.id);
  const selected = versions.find((v) => v.id === selectedId) ?? versions[0];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ system: "", template: "", model: "", temperature: 0.3, notes: "" });
  const [test, setTest] = useState<{ ok: boolean; summary: string; output?: unknown; error?: string | null } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const previous = active ? versions.filter((v) => v.version < active.version && v.tested).sort((a, b) => b.version - a.version)[0] : undefined;

  if (!selected) return <Card className="p-6 text-muted">Nenhuma versão. Prepare o banco na aba “Demo e banco”.</Card>;

  const startEdit = () => {
    setDraft({ system: selected.system, template: selected.template, model: selected.model, temperature: selected.temperature, notes: "" });
    setEditing(true);
    setTest(null);
    setMsg(null);
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-extrabold">{label}</p>
            <p className="text-sm text-muted">Versão ativa: <strong className="text-ink">v{active?.version ?? "—"}</strong></p>
          </div>
          {previous && (
            <Button
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await activatePromptAction(previous.id);
                  setMsg(r.message);
                  setSelectedId(previous.id);
                  router.refresh();
                })
              }
            >
              <Undo2 className="size-4" /> Voltar para v{previous.version}
            </Button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {versions.map((v) => (
            <button
              key={v.id}
              onClick={() => {
                setSelectedId(v.id);
                setEditing(false);
                setTest(null);
              }}
              className={cn("rounded-full border px-3 py-1 text-sm font-semibold", v.id === selected.id ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft")}
            >
              v{v.version} {v.active && "●"}
            </button>
          ))}
        </div>
      </Card>

      {!editing ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold">v{selected.version}</p>
            {selected.active && <Badge tone="ok">ativa</Badge>}
            {selected.tested ? <Badge tone="ok">testada</Badge> : <Badge tone="warn">não testada</Badge>}
            <Badge>modelo: {selected.model}</Badge>
            <Badge>temperatura {selected.temperature}</Badge>
          </div>
          {selected.notes && <p className="mt-2 text-sm text-ink-soft"><strong>O que mudou:</strong> {selected.notes}</p>}
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-muted">Instruções (system)</p>
          <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-paper p-4 text-[13px] leading-relaxed">{selected.system}</pre>
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted">Modelo da mensagem</p>
          <pre className="mt-1 whitespace-pre-wrap rounded-xl bg-paper p-3 text-[13px]">{selected.template}</pre>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" disabled={pending} onClick={startEdit}><Pencil className="size-4" /> Criar nova versão a partir desta</Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setTest(null);
                  setMsg(null);
                  const r = await testPromptAction(selected.id);
                  setTest(r);
                  router.refresh();
                })
              }
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : <FlaskConical className="size-4" />} Testar
            </Button>
            {!selected.active && (
              <Button
                disabled={pending || !selected.tested}
                title={selected.tested ? "" : "Teste antes de ativar"}
                onClick={() =>
                  start(async () => {
                    const r = await activatePromptAction(selected.id);
                    setMsg(r.message);
                    router.refresh();
                  })
                }
              >
                <Power className="size-4" /> Ativar v{selected.version}
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <p className="font-bold">Nova versão a partir da v{selected.version}</p>
          <label className="mt-4 block text-sm font-semibold">Instruções (system)</label>
          <textarea value={draft.system} onChange={(e) => setDraft({ ...draft, system: e.target.value })} rows={14} className="mt-1 w-full rounded-xl border border-line p-3 font-mono text-[13px] outline-none focus:border-brand" />
          <label className="mt-3 block text-sm font-semibold">Modelo da mensagem <span className="font-normal text-muted">(mantenha os {"{{campos}}"})</span></label>
          <textarea value={draft.template} onChange={(e) => setDraft({ ...draft, template: e.target.value })} rows={3} className="mt-1 w-full rounded-xl border border-line p-3 font-mono text-[13px] outline-none focus:border-brand" />
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-semibold">Modelo
              <select value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 font-normal">
                <option value="smart">smart (Sonnet)</option>
                <option value="fast">fast (Haiku)</option>
              </select>
            </label>
            <label className="text-sm font-semibold">Temperatura
              <Input type="number" step="0.1" min={0} max={1} value={draft.temperature} onChange={(e) => setDraft({ ...draft, temperature: Number(e.target.value) })} className="mt-1" />
            </label>
            <label className="text-sm font-semibold">O que mudou e por quê
              <Input value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Ex.: tom mais jovem" className="mt-1" />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <Button
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await createPromptVersionAction({ key: promptKey as "kit_copy", ...draft });
                  setMsg(r.message);
                  if (r.ok) {
                    setEditing(false);
                    if (r.id) setSelectedId(r.id);
                    router.refresh();
                  }
                })
              }
            >
              {pending && <Loader2 className="size-4 animate-spin" />} Salvar como nova versão
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
          </div>
        </Card>
      )}

      {msg && <p className="rounded-xl bg-ok-50 px-4 py-3 text-sm text-ok">{msg}</p>}
      {test && (
        <Card className={cn("p-5", test.ok ? "border-ok/30" : "border-brand/30")}>
          <p className="flex items-center gap-2 font-bold">
            {test.ok ? <CheckCircle2 className="size-5 text-ok" /> : <XCircle className="size-5 text-brand" />}
            {test.ok ? "Teste aprovado" : "Teste reprovado"} · {test.summary}
          </p>
          {test.error && <p className="mt-1 text-sm text-brand-700">{test.error}</p>}
          <pre className="mt-3 max-h-80 overflow-auto rounded-xl bg-ink p-4 text-[12px] leading-relaxed text-white/90">{JSON.stringify(test.output, null, 2)}</pre>
        </Card>
      )}
    </div>
  );
}

export function SettingsForm({ values, meta }: { values: AppSettings; meta: Record<keyof AppSettings, { label: string; help: string; min: number; max: number; step: number }> }) {
  const [v, setV] = useState(values);
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setMsg(await saveSettingsAction(v)));
      }}
    >
      {(Object.keys(meta) as (keyof AppSettings)[]).map((k) => (
        <label key={k} className="block">
          <span className="text-sm font-semibold">{meta[k].label}</span>
          <span className="block text-xs text-muted">{meta[k].help}</span>
          <Input type="number" min={meta[k].min} max={meta[k].max} step={meta[k].step} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} className="mt-1 max-w-48" />
        </label>
      ))}
      <Button disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Salvar travas</Button>
      {msg && <p className={msg.ok ? "text-sm text-ok" : "text-sm text-brand-700"}>{msg.message}</p>}
    </form>
  );
}
