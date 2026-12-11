"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowRight, Camera, Check, ChevronDown, Download, Loader2, Plus, Printer, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { Badge, Button, Card, Input, Label, buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CATEGORY_PLURAL, type Candidate } from "@/lib/offers/engine";
import { KIND_LABEL, PIECE_LABEL, TONE_LABEL, brl, num } from "@/lib/labels";
import {
  approveOfferAction,
  createRestaurantAction,
  generateKitAction,
  saveIdleSlotsAction,
  saveMenuAction,
  suggestOfferAction,
  type KitResult,
  type OfferSuggestion,
} from "./actions";

const STEPS = ["Sua casa", "Horários vazios", "Cardápio", "Sua oferta", "Seu kit"];
const CATS = ["executivo", "principal", "entrada", "pizza", "lanche", "sobremesa", "bebida", "outro"] as const;
const CMV_BY_KIND: Record<string, number> = { executivo: 33, pizzaria: 29, japones: 35, bar: 28, hamburgueria: 32, cafe: 27, vegetariano: 33, outro: 32 };
const IDLE_BY_KIND: Record<string, { days: number[]; hours: number[] }> = {
  executivo: { days: [2, 3, 4], hours: [15, 16, 17] },
  pizzaria: { days: [1, 2, 3], hours: [18, 19] },
  japones: { days: [1, 2, 3], hours: [15, 16, 17] },
  bar: { days: [1, 2, 3], hours: [16, 17, 18] },
  hamburgueria: { days: [1, 2, 3, 4], hours: [15, 16, 17] },
  cafe: { days: [1, 2, 3, 4, 5], hours: [14, 15, 16] },
  vegetariano: { days: [2, 3, 4], hours: [15, 16, 17] },
  outro: { days: [2, 3, 4], hours: [15, 16, 17] },
};
const DOW = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const HOURS = Array.from({ length: 14 }, (_, i) => 10 + i);
const SAMPLE_MENUS = [
  { id: "cantina-da-marcia", label: "Cantina (executivos)" },
  { id: "forno-da-praca", label: "Pizzaria (lousa)" },
  { id: "cafe-ipe-amarelo", label: "Café" },
];

type Row = { key: string; name: string; description: string | null; category: (typeof CATS)[number]; priceCents: number | null; confidence: "alta" | "media" | "baixa"; edited: boolean };

export function Wizard() {
  const [step, setStep] = useState(0);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [kind, setKind] = useState("executivo");
  const startedAt = useRef<number>(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Ativar meu salão</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{STEPS[step]}</h1>
        <ol className="mt-4 grid grid-cols-5 gap-2" aria-label="Progresso">
          {STEPS.map((s, i) => (
            <li key={s} className="text-[11px] font-semibold text-muted">
              <div className={cn("mb-1.5 h-1.5 rounded-full transition-colors", i <= step ? "bg-brand" : "bg-black/10")} />
              <span className={cn("hidden sm:inline", i === step && "text-ink")}>{i + 1}. {s}</span>
            </li>
          ))}
        </ol>
      </div>
      {step === 0 && (
        <StepCasa
          onDone={(id, k) => {
            setRestaurantId(id);
            setKind(k);
            setStep(1);
          }}
          startedAt={() => startedAt.current}
        />
      )}
      {step === 1 && restaurantId && <StepHorarios restaurantId={restaurantId} kind={kind} onBack={() => setStep(0)} onDone={() => setStep(2)} />}
      {step === 2 && restaurantId && <StepCardapio restaurantId={restaurantId} kind={kind} onBack={() => setStep(1)} onDone={() => setStep(3)} />}
      {step === 3 && restaurantId && <StepOferta restaurantId={restaurantId} onBack={() => setStep(2)} onDone={() => setStep(4)} />}
      {step === 4 && restaurantId && <StepKit restaurantId={restaurantId} />}
    </div>
  );
}

function Nav({ onBack, children }: { onBack?: () => void; children: React.ReactNode }) {
  return (
    <div className="mt-6 flex items-center justify-between gap-3">
      {onBack ? (
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft className="size-4" /> Voltar
        </Button>
      ) : (
        <span />
      )}
      {children}
    </div>
  );
}

function ErrorNote({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {text}
    </p>
  );
}

/* ---------------- 1. Sua casa ---------------- */
function StepCasa({ onDone, startedAt }: { onDone: (id: string, kind: string) => void; startedAt: () => number }) {
  const [kind, setKind] = useState("executivo");
  const [tone, setTone] = useState("acolhedor");
  const [cmv, setCmv] = useState(CMV_BY_KIND.executivo);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const res = await createRestaurantAction({
            name: String(f.get("name")),
            kind: kind as "executivo",
            neighborhood: String(f.get("neighborhood")),
            city: String(f.get("city")),
            seats: Number(f.get("seats")),
            avgTicket: Number(String(f.get("avgTicket")).replace(",", ".")),
            cmvPct: cmv,
            tone: tone as "acolhedor",
            startedAt: startedAt(),
          });
          if (res.ok) onDone(res.id, kind);
          else setError(res.error);
        });
      }}
    >
      <Card className="space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="name">Nome do restaurante</Label>
            <Input id="name" name="name" required maxLength={60} placeholder="Ex.: Cantina do Bairro" />
          </div>
          <div className="sm:col-span-2 space-y-2">
            <Label>Tipo de casa</Label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(KIND_LABEL).map(([k, label]) => (
                <Chip
                  key={k}
                  active={kind === k}
                  onClick={() => {
                    setKind(k);
                    setCmv(CMV_BY_KIND[k]);
                  }}
                >
                  {label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="neighborhood">Bairro</Label>
            <Input id="neighborhood" name="neighborhood" required maxLength={40} placeholder="Ex.: Cambuí" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="city">Cidade</Label>
            <Input id="city" name="city" required defaultValue="Campinas" maxLength={40} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="seats" hint="Quantas pessoas cabem sentadas">Lugares no salão</Label>
            <Input id="seats" name="seats" type="number" min={4} max={500} required defaultValue={40} inputMode="numeric" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="avgTicket" hint="Quanto cada cliente gasta, em média (R$)">Ticket médio</Label>
            <Input id="avgTicket" name="avgTicket" required defaultValue="48" inputMode="decimal" />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <Label hint="Quanto do preço de um prato é custo de ingredientes. Não sabe? Deixe o padrão do seu tipo de casa.">
              Custo da comida: <span className="tabular text-brand">{cmv}%</span> do preço
            </Label>
            <input type="range" min={15} max={60} value={cmv} onChange={(e) => setCmv(Number(e.target.value))} className="w-full accent-[#EA1D2C]" aria-label="Custo da comida em porcentagem" />
          </div>
          <div className="sm:col-span-2 space-y-2">
            <Label hint="Como a casa conversa com os clientes. A IA escreve o material nesse tom.">Tom de voz</Label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TONE_LABEL).map(([k, label]) => (
                <Chip key={k} active={tone === k} onClick={() => setTone(k)}>{label}</Chip>
              ))}
            </div>
          </div>
        </div>
      </Card>
      <ErrorNote text={error} />
      <Nav>
        <Button disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} Continuar <ArrowRight className="size-4" />
        </Button>
      </Nav>
    </form>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition",
        active ? "border-brand bg-brand text-white" : "border-line bg-white text-ink-soft hover:border-ink/20",
      )}
    >
      {children}
    </button>
  );
}

/* ---------------- 2. Horários vazios ---------------- */
function StepHorarios({ restaurantId, kind, onBack, onDone }: { restaurantId: string; kind: string; onBack: () => void; onDone: () => void }) {
  const preset = IDLE_BY_KIND[kind] ?? IDLE_BY_KIND.outro;
  const [slots, setSlots] = useState<Set<string>>(() => new Set(preset.days.flatMap((d) => preset.hours.map((h) => `${d}-${h}`))));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const toggle = (k: string) =>
    setSlots((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <div>
      <Card className="p-6">
        <p className="text-sm text-muted">
          Toque nos horários em que o salão costuma ficar <strong className="text-ink">vazio</strong>. Já marcamos uma sugestão para {KIND_LABEL[kind]?.toLowerCase()}.
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] border-separate border-spacing-1 text-xs">
            <thead>
              <tr>
                <th />
                {DOW.map((d) => (
                  <th key={d} className="pb-1 font-semibold text-muted">{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {HOURS.map((h) => (
                <tr key={h}>
                  <td className="pr-2 text-right font-semibold text-muted tabular">{h}h</td>
                  {DOW.map((_, d) => {
                    const k = `${d}-${h}`;
                    const on = slots.has(k);
                    return (
                      <td key={k}>
                        <button
                          type="button"
                          onClick={() => toggle(k)}
                          aria-pressed={on}
                          aria-label={`${DOW[d]} ${h}h ${on ? "vazio" : "movimentado"}`}
                          className={cn("h-7 w-full rounded-md transition", on ? "bg-brand text-white" : "bg-black/[0.04] hover:bg-black/10")}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm"><strong className="tabular">{slots.size}</strong> horas vazias por semana</p>
      </Card>
      <ErrorNote text={error} />
      <Nav onBack={onBack}>
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const list = [...slots].map((k) => {
                const [dow, hour] = k.split("-").map(Number);
                return { dow, hour };
              });
              const res = await saveIdleSlotsAction(restaurantId, list);
              if (res.ok) onDone();
              else setError(res.error);
            })
          }
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} Continuar <ArrowRight className="size-4" />
        </Button>
      </Nav>
    </div>
  );
}

/* ---------------- 3. Cardápio ---------------- */
async function compressImage(file: Blob, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error("Não consegui abrir esta imagem. Use uma foto JPG ou PNG (se for PDF, tire um print da tela).");
  });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res) => canvas.toBlob((b) => res(b!), "image/jpeg", 0.85));
}

let keySeq = 0;
const toRow = (it: { name: string; description: string | null; category: string; price_brl: number | null; confidence: Row["confidence"] }): Row => ({
  key: `r${keySeq++}`,
  name: it.name,
  description: it.description,
  category: (CATS as readonly string[]).includes(it.category) ? (it.category as Row["category"]) : "outro",
  priceCents: it.price_brl == null ? null : Math.round(it.price_brl * 100),
  confidence: it.confidence,
  edited: false,
});

function StepCardapio({ restaurantId, kind, onBack, onDone }: { restaurantId: string; kind: string; onBack: () => void; onDone: () => void }) {
  const [phase, setPhase] = useState<"choose" | "reading" | "review">("choose");
  const [rows, setRows] = useState<Row[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [cached, setCached] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [seconds, setSeconds] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (phase !== "reading") return;
    const t0 = Date.now();
    const id = setInterval(() => setSeconds(Math.round((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [phase]);

  async function read(blob: Blob, demoMenuId?: string) {
    setError(null);
    setRows([]);
    setWarnings([]);
    setCached(false);
    setPreview(URL.createObjectURL(blob));
    setPhase("reading");
    let got = 0;
    try {
      const img = await compressImage(blob);
      const fd = new FormData();
      fd.set("restaurantId", restaurantId);
      fd.set("image", new File([img], "cardapio.jpg", { type: "image/jpeg" }));
      if (demoMenuId) fd.set("demoMenuId", demoMenuId);
      const res = await fetch("/api/ai/menu", { method: "POST", body: fd });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Não foi possível ler o cardápio.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let done = false;
      while (!done) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buf += dec.decode(chunk.value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "partial") {
            got = ev.items.length;
            setRows(ev.items.map(toRow));
          }
          if (ev.type === "done") {
            got = ev.items.length;
            setRows(ev.items.map(toRow));
            setWarnings(ev.warnings ?? []);
            setCached(Boolean(ev.cached));
            done = true;
          }
          if (ev.type === "error") throw new Error(ev.message);
        }
      }
      setPhase("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível ler o cardápio.");
      // se algo já foi lido, mantém na tabela para o dono conferir e completar
      setPhase(got ? "review" : "choose");
    }
  }

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch, edited: true } : r)));
  const toCheck = rows.filter((r) => r.confidence !== "alta" && !r.edited).length;

  if (phase === "choose") {
    return (
      <div>
        <Card className="p-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="font-bold">Envie uma foto do cardápio</p>
              <p className="mt-1 text-sm text-muted">De frente e com boa luz. A IA lê pratos e preços; você confere tudo antes de seguir.</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) read(f);
                }}
              />
              <Button type="button" className="mt-4" onClick={() => fileRef.current?.click()}>
                <Camera className="size-4" /> Tirar ou escolher foto
              </Button>
              <p className="mt-4 text-xs text-muted">
                A foto é lida e descartada: não guardamos a imagem. Em produção, o cardápio viria do Portal do Parceiro; a foto serve para cardápios de salão diferentes do delivery.
              </p>
            </div>
            <div>
              <p className="font-bold">Ou use um cardápio de exemplo</p>
              <p className="mt-1 text-sm text-muted">Cardápios fictícios, para testar sem ter um à mão.</p>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {SAMPLE_MENUS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={async () => {
                      const blob = await (await fetch(`/demo-menus/${m.id}.jpg`)).blob();
                      read(blob, m.id);
                    }}
                    className={cn("group overflow-hidden rounded-xl border border-line bg-white text-left transition hover:border-brand", m.id.startsWith("cantina") && kind === "executivo" && "ring-2 ring-brand/30")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/demo-menus/${m.id}.jpg`} alt={`Cardápio de exemplo: ${m.label}`} className="h-28 w-full object-cover object-top" />
                    <span className="block px-2 py-1.5 text-xs font-semibold">{m.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>
        <ErrorNote text={error} />
        {error && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => {
              setError(null);
              setRows([{ key: `r${keySeq++}`, name: "Novo item", description: null, category: "principal", priceCents: null, confidence: "alta", edited: true }]);
              setPhase("review");
            }}
          >
            <Plus className="size-4" /> Digitar os itens à mão
          </Button>
        )}
        <Nav onBack={onBack}>
          <span />
        </Nav>
      </div>
    );
  }

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <Card className="hidden overflow-hidden md:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img src={preview} alt="Foto enviada" className="h-full max-h-[560px] w-full object-cover object-top" />}
        </Card>
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-bold">
              {phase === "reading" ? (
                <>
                  <Sparkles className="size-4 animate-pulse text-brand" /> A IA está lendo o cardápio… <span className="tabular text-muted font-normal">{seconds}s</span>
                </>
              ) : (
                <>
                  <Check className="size-4 text-ok" /> {rows.length} itens encontrados
                </>
              )}
            </p>
            <div className="flex gap-2">
              {cached && <Badge tone="neutral">resultado em cache</Badge>}
              {phase === "review" && toCheck > 0 && <Badge tone="warn">{toCheck} para conferir</Badge>}
            </div>
          </div>
          {warnings.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-xl bg-warn-50 px-4 py-2 text-sm text-warn">
              {warnings.map((w) => <li key={w}>⚠️ {w}</li>)}
            </ul>
          )}
          <div className="mt-4 max-h-[480px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white text-left text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="py-2 pr-2 font-semibold">Item</th>
                  <th className="py-2 pr-2 font-semibold">Categoria</th>
                  <th className="py-2 pr-2 font-semibold">Preço (R$)</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className={cn("border-t border-line animate-pop", r.confidence !== "alta" && !r.edited && "bg-warn-50/70")}>
                    <td className="py-1.5 pr-2">
                      <input value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} className="w-full rounded-lg bg-transparent px-2 py-1 font-semibold outline-none focus:bg-white focus:ring-2 focus:ring-brand/20" aria-label="Nome do item" />
                      {r.confidence !== "alta" && !r.edited && <span className="ml-2 text-[11px] font-semibold text-warn">confira</span>}
                    </td>
                    <td className="py-1.5 pr-2">
                      <select value={r.category} onChange={(e) => update(r.key, { category: e.target.value as Row["category"] })} className="rounded-lg border border-line bg-white px-2 py-1 text-xs" aria-label="Categoria">
                        {CATS.map((c) => <option key={c} value={c}>{CATEGORY_PLURAL[c]}</option>)}
                      </select>
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        value={r.priceCents == null ? "" : (r.priceCents / 100).toFixed(2).replace(".", ",")}
                        placeholder="sem preço"
                        onChange={(e) => {
                          const v = e.target.value.replace(/[^\d,\.]/g, "").replace(",", ".");
                          update(r.key, { priceCents: v === "" ? null : Math.round(Number(v) * 100) });
                        }}
                        inputMode="decimal"
                        className="w-24 rounded-lg border border-line bg-white px-2 py-1 text-right tabular"
                        aria-label="Preço"
                      />
                    </td>
                    <td className="py-1.5 text-right">
                      <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="rounded-lg p-1.5 text-muted hover:bg-black/5 hover:text-brand" aria-label="Remover item">
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {phase === "reading" &&
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={`sk${i}`} className="border-t border-line">
                      <td colSpan={4} className="py-2.5">
                        <div className="h-4 w-2/3 animate-pulse rounded bg-black/5" />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {phase === "review" && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setRows((rs) => [...rs, { key: `r${keySeq++}`, name: "Novo item", description: null, category: "principal", priceCents: null, confidence: "alta", edited: true }])}>
                <Plus className="size-4" /> Adicionar item
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPhase("choose")}>Enviar outra foto</Button>
            </div>
          )}
        </Card>
      </div>
      <ErrorNote text={error} />
      <Nav onBack={phase === "reading" ? undefined : onBack}>
        <Button
          disabled={phase !== "review" || pending || rows.length === 0}
          onClick={() =>
            start(async () => {
              const res = await saveMenuAction(
                restaurantId,
                rows.map((r) => ({ name: r.name, description: r.description, category: r.category, priceCents: r.priceCents, confidence: r.confidence, edited: r.edited })),
              );
              if (res.ok) onDone();
              else setError(res.error);
            })
          }
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} Confirmar cardápio <ArrowRight className="size-4" />
        </Button>
      </Nav>
    </div>
  );
}

/* ---------------- 4. Oferta ---------------- */
function StepOferta({ restaurantId, onBack, onDone }: { restaurantId: string; onBack: () => void; onDone: () => void }) {
  const [data, setData] = useState<OfferSuggestion | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [showAll, setShowAll] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    suggestOfferAction(restaurantId).then((res) => {
      if (res.ok) {
        setData(res);
        setSelected(res.chosenId);
      } else setError(res.error);
    });
  }, [restaurantId]);

  const chosen = useMemo(() => data?.candidates.find((c) => c.id === selected) ?? null, [data, selected]);
  const isAiChoice = data && selected === data.chosenId;

  if (!data) {
    return (
      <div>
        <Card className="flex items-center gap-4 p-8">
          {error ? (
            <AlertTriangle className="size-6 text-brand" />
          ) : (
            <Loader2 className="size-6 animate-spin text-brand" />
          )}
          <div>
            <p className="font-bold">{error ? "Não deu para sugerir uma oferta" : "Calculando as ofertas seguras para a sua margem…"}</p>
            <p className="text-sm text-muted">{error ?? "O código calcula a margem de cada opção. Depois, a IA escolhe a melhor entre as seguras e explica por quê."}</p>
          </div>
        </Card>
        <Nav onBack={onBack}><span /></Nav>
      </div>
    );
  }

  return (
    <div>
      {data.warning && <p className="mb-4 rounded-xl bg-warn-50 px-4 py-3 text-sm text-warn">⚠️ {data.warning}</p>}
      {chosen && (
        <Card className="overflow-hidden">
          <div className="border-b border-line bg-gradient-to-r from-brand-50 to-white p-6">
            <div className="flex flex-wrap items-center gap-2">
              {isAiChoice ? <Badge tone="brand"><Sparkles className="size-3" /> Sugestão da IA</Badge> : <Badge>Sua escolha</Badge>}
              <Badge tone="ok"><ShieldCheck className="size-3" /> margem de {Math.round(chosen.marginPct * 100)}% por resgate</Badge>
            </div>
            <p className="mt-3 text-3xl font-extrabold tracking-tight">{chosen.title}</p>
            <p className="mt-1 text-sm text-ink-soft">{chosen.conditions}</p>
          </div>
          <div className="grid gap-6 p-6 md:grid-cols-[1.3fr_1fr]">
            <div>
              {isAiChoice ? (
                <>
                  <p className="text-sm font-bold">Por que essa oferta</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{data.rationale}</p>
                  {data.ownerTip && <p className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm"><strong>Dica:</strong> {data.ownerTip}</p>}
                  {data.usedFallback && <p className="mt-2 text-xs text-muted">A IA não respondeu a tempo; usamos a regra padrão (maior lucro estimado).</p>}
                </>
              ) : (
                <p className="text-sm text-ink-soft">Você escolheu uma alternativa à sugestão da IA. Ela também passou na trava de margem.</p>
              )}
            </div>
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Estimativa semanal · ilustrativa</p>
              <Metric label="Clientes a mais no horário vazio" value={num(chosen.estExtraCustomersPerWeek)} />
              <Metric label="Faturamento extra" value={brl(chosen.estWeeklyRevenueCents)} />
              <Metric label="Lucro bruto extra" value={brl(chosen.estWeeklyContributionCents)} strong />
              <details className="text-xs text-muted">
                <summary className="cursor-pointer font-semibold">Premissas do cálculo</summary>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {chosen.assumptions.map((a) => <li key={a}>{a}</li>)}
                </ul>
              </details>
            </div>
          </div>
        </Card>
      )}

      <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-4 flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
        <ChevronDown className={cn("size-4 transition", showAll && "rotate-180")} /> Ver as {data.candidates.length} opções seguras {data.rejected.length > 0 && `e as ${data.rejected.length} descartadas`}
      </button>
      {showAll && (
        <Card className="mt-3 divide-y divide-line">
          {data.candidates.map((c: Candidate) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-3 px-5 py-3 text-sm hover:bg-paper">
              <input type="radio" name="offer" checked={selected === c.id} onChange={() => setSelected(c.id)} className="accent-[#EA1D2C]" />
              <span className="flex-1 font-semibold">
                {c.title} {c.id === data.chosenId && <Badge tone="brand" className="ml-1">IA</Badge>}
              </span>
              <span className="tabular text-muted">margem {Math.round(c.marginPct * 100)}%</span>
              <span className="w-28 text-right tabular font-semibold">{brl(c.estWeeklyContributionCents)}/sem</span>
            </label>
          ))}
          {data.rejected.map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-5 py-3 text-sm text-muted line-through decoration-brand/40">
              <ShieldCheck className="size-4 text-brand" />
              <span className="flex-1">{r.title}</span>
              <span className="no-underline">{r.reason}</span>
            </div>
          ))}
        </Card>
      )}
      <ErrorNote text={error} />
      <Nav onBack={onBack}>
        <Button
          disabled={!selected || pending}
          onClick={() =>
            start(async () => {
              const res = await approveOfferAction(restaurantId, selected!);
              if (res.ok) onDone();
              else setError(res.error);
            })
          }
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Aprovar oferta
        </Button>
      </Nav>
    </div>
  );
}

function Metric({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
      <span className="text-sm text-muted">{label}</span>
      <span className={cn("tabular font-bold", strong && "text-lg text-ok")}>{value}</span>
    </div>
  );
}

/* ---------------- 5. Kit ---------------- */
function StepKit({ restaurantId }: { restaurantId: string }) {
  const [kit, setKit] = useState<KitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    generateKitAction(restaurantId).then((res) => (res.ok ? setKit(res) : setError(res.error)));
  }, [restaurantId]);

  if (!kit) {
    return (
      <Card className="flex items-center gap-4 p-8">
        {error ? <AlertTriangle className="size-6 text-brand" /> : <Loader2 className="size-6 animate-spin text-brand" />}
        <div>
          <p className="font-bold">{error ? "Não deu para gerar o kit" : "Escrevendo o material do seu salão…"}</p>
          <p className="text-sm text-muted">{error ?? "A IA escreve no tom da casa; as condições oficiais da oferta saem do sistema."}</p>
        </div>
      </Card>
    );
  }

  const mins = Math.floor(kit.elapsedSeconds / 60);
  const secs = kit.elapsedSeconds % 60;
  const display = kit.pieces.find((p) => p.kind === "display_mesa");

  return (
    <div>
      <Card className="flex flex-wrap items-center justify-between gap-4 bg-ink p-6 text-white">
        <div>
          <p className="text-sm text-white/70">🎉 Salão ativado</p>
          <p className="text-2xl font-extrabold tracking-tight">
            Seu salão foi ativado em <span className="tabular text-brand-100">{mins}min{String(secs).padStart(2, "0")}s</span>
          </p>
        </div>
        <Link href={`/painel?r=${restaurantId}`} className={buttonClass("primary", "lg")}>
          Abrir meu painel <ArrowRight className="size-4" />
        </Link>
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card className="p-6">
          <Badge tone="brand">Display de mesa</Badge>
          <p className="mt-3 text-2xl font-extrabold tracking-tight">{kit.copy.headline}</p>
          <p className="mt-1 text-sm text-ink-soft">{kit.copy.subheadline}</p>
          <p className="mt-3 text-sm font-bold text-brand">{kit.copy.cta}</p>
          {kit.usedFallback && <p className="mt-2 text-xs text-muted">Texto padrão: a IA não respondeu a tempo.</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            {display && (
              <a href={`/kit/${display.id}/imprimir`} target="_blank" className={buttonClass("secondary", "sm")}>
                <Printer className="size-4" /> Imprimir display
              </a>
            )}
          </div>
        </Card>
        <Card className="p-6">
          <Badge>Roteiro do garçom · 15 segundos</Badge>
          <p className="mt-3 text-[15px] leading-relaxed">“{kit.copy.waiter_script}”</p>
        </Card>
      </div>
      <Card className="mt-4 p-6">
        <p className="font-bold">Todas as peças</p>
        <p className="mt-1 text-sm text-muted">Cada peça tem um QR próprio, para você saber qual traz mais clientes.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {kit.pieces
            .filter((p) => p.kind !== "roteiro_garcom")
            .map((p) => (
              <div key={p.id} className="rounded-xl border border-line p-4">
                <p className="text-sm font-bold">{PIECE_LABEL[p.kind]}</p>
                <p className="text-xs text-muted tabular">QR {p.code}</p>
                <div className="mt-3 flex gap-2">
                  {p.kind === "story_instagram" ? (
                    <a href={`/api/kit/${p.id}/png`} className={buttonClass("secondary", "sm")} download>
                      <Download className="size-4" /> PNG
                    </a>
                  ) : (
                    <a href={`/kit/${p.id}/imprimir`} target="_blank" className={buttonClass("secondary", "sm")}>
                      <Printer className="size-4" /> Imprimir
                    </a>
                  )}
                </div>
              </div>
            ))}
        </div>
      </Card>
      <p className="mt-4 text-sm text-muted">
        Dica: abra o painel e use o <strong>modo apresentação</strong> para mostrar o QR em tela cheia e testar com o seu celular.
      </p>
    </div>
  );
}
