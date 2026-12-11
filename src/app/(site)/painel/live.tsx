"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import useSWR from "swr";
import Link from "next/link";
import { BadgeCheck, Loader2, ScanLine, Sparkles, Smartphone, Ticket } from "lucide-react";
import { Badge, Button, Card, Delta, LinkButton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { PIECE_LABEL, brl, num, pct } from "@/lib/labels";
import type { PainelSnapshot } from "@/lib/painel";
import type { InsightOutput } from "@/lib/ai/schemas";
import { generateInsightAction } from "./actions";

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));

function timeAgo(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 10) return "agora";
  if (s < 60) return `há ${s}s`;
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return `há ${Math.floor(s / 86400)} d`;
}

export function LivePainel({ restaurantId, initial, insight: initialInsight, hasKit }: { restaurantId: string; initial: PainelSnapshot; insight: InsightOutput | null; hasKit: boolean }) {
  const { data } = useSWR<PainelSnapshot>(`/api/painel/eventos?r=${restaurantId}`, fetcher, { refreshInterval: 2000, fallbackData: initial, revalidateOnFocus: true });
  const snap = data ?? initial;
  const m = snap.metrics;
  const seen = useRef<Set<string>>(new Set(initial.feed.map((f) => f.id)));
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [, tick] = useState(0);

  useEffect(() => {
    const novos = snap.feed.filter((f) => !seen.current.has(f.id)).map((f) => f.id);
    if (novos.length) {
      novos.forEach((id) => seen.current.add(id));
      setFresh(new Set(novos));
      const t = setTimeout(() => setFresh(new Set()), 2500);
      return () => clearTimeout(t);
    }
  }, [snap.feed]);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, []);

  const scanToAct = m.scans ? Math.min(1, m.activations / m.scans) : 0;
  const actToRed = m.activations ? Math.min(1, m.redemptions / m.activations) : 0;

  return (
    <div className="space-y-4">
      {!hasKit && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="font-semibold">Este restaurante ainda não tem kit de salão.</p>
          <LinkButton href="/comecar">Terminar a ativação</LinkButton>
        </Card>
      )}
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm text-muted">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-ok" />
          </span>
          Ao vivo · últimos 7 dias
        </p>
        <div className="flex gap-2">
          <LinkButton href={`/painel/kit?r=${restaurantId}`} variant="secondary" size="sm">Mostrar QR</LinkButton>
          <LinkButton href={`/painel/caixa?r=${restaurantId}`} size="sm">Abrir caixa</LinkButton>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <BigStat icon={ScanLine} label="Escaneamentos" value={m.scans} prev={m.prev.scans} />
        <BigStat icon={Smartphone} label="Ativações" value={m.activations} prev={m.prev.activations} sub={`${num(m.newCustomers)} novos no Comer Fora`} />
        <BigStat icon={Ticket} label="Resgates no caixa" value={m.redemptions} prev={m.prev.redemptions} accent />
        <Card className="p-5">
          <p className="text-sm font-medium text-muted">Receita registrada</p>
          <p className="mt-1 text-3xl font-extrabold tabular tracking-tight">{brl(m.revenueCents)}</p>
          <div className="mt-1 text-xs">{m.prev.revenueCents ? <Delta cur={m.revenueCents} prev={m.prev.revenueCents} /> : <span className="text-muted">valor informado pelo caixa</span>}</div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <Card className="p-6">
            <p className="font-bold">Funil do salão</p>
            <div className="mt-4 grid grid-cols-3 items-end gap-3 text-center">
              {[
                { label: "Escanearam", v: m.scans },
                { label: "Ativaram", v: m.activations, rate: scanToAct },
                { label: "Resgataram", v: m.redemptions, rate: actToRed },
              ].map((s, i) => {
                const max = Math.max(1, m.scans, m.activations, m.redemptions);
                return (
                  <div key={s.label}>
                    <div className="mx-auto flex h-28 w-full max-w-[120px] items-end overflow-hidden rounded-xl bg-black/[0.04]">
                      <div className={cn("w-full rounded-xl transition-all duration-500", i === 2 ? "bg-brand" : i === 1 ? "bg-brand/60" : "bg-brand/30")} style={{ height: `${Math.max(4, (s.v / max) * 100)}%` }} />
                    </div>
                    <p className="mt-2 text-xl font-extrabold tabular">{num(s.v)}</p>
                    <p className="text-xs text-muted">{s.label}{s.rate !== undefined && ` · ${pct(s.rate)}`}</p>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card className="overflow-hidden">
            <p className="p-6 pb-3 font-bold">Desempenho por peça</p>
            <table className="w-full text-sm">
              <thead className="bg-paper text-left text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-6 py-2 font-semibold">Peça</th>
                  <th className="px-3 py-2 text-right font-semibold">Escaneou</th>
                  <th className="px-3 py-2 text-right font-semibold">Ativou</th>
                  <th className="px-6 py-2 text-right font-semibold">Resgatou</th>
                </tr>
              </thead>
              <tbody>
                {m.byPiece.map((p) => (
                  <tr key={p.code} className="border-t border-line">
                    <td className="px-6 py-2.5 font-semibold">{PIECE_LABEL[p.kind]}</td>
                    <td className="px-3 py-2.5 text-right tabular">{num(p.scans)}</td>
                    <td className="px-3 py-2.5 text-right tabular">{num(p.activations)}</td>
                    <td className="px-6 py-2.5 text-right tabular font-semibold">{num(p.redemptions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <InsightCard restaurantId={restaurantId} initial={initialInsight} />
        </div>

        <Card className="p-6">
          <p className="font-bold">Acontecendo agora</p>
          <ul className="mt-3 space-y-1" aria-live="polite">
            {snap.feed.length === 0 && (
              <li className="rounded-xl bg-paper p-4 text-sm text-muted">
                Nenhum evento ainda. Abra <Link className="font-semibold text-brand underline" href={`/painel/kit?r=${restaurantId}`}>Kit e QR</Link> e escaneie o display com o celular.
              </li>
            )}
            {snap.feed.map((e) => (
              <li key={e.id} className={cn("flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm", fresh.has(e.id) && "animate-flash")}>
                <span className="mt-0.5 text-base">{e.type === "scan" ? "📱" : e.type === "activation" ? "✨" : "✅"}</span>
                <span className="flex-1">
                  {e.type === "scan" && <>Alguém escaneou o <strong>{PIECE_LABEL[e.piece]?.toLowerCase()}</strong></>}
                  {e.type === "activation" && <>{e.isNew ? <strong>Novo cliente do Comer Fora</strong> : "Um cliente"} ativou a oferta</>}
                  {e.type === "redemption" && <>Resgate validado no caixa {e.isNew && <Badge tone="brand" className="ml-1">novo usuário</Badge>}</>}
                </span>
                <span className="whitespace-nowrap text-xs text-muted">{timeAgo(e.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function BigStat({ icon: Icon, label, value, prev, sub, accent }: { icon: typeof ScanLine; label: string; value: number; prev: number; sub?: string; accent?: boolean }) {
  const [bump, setBump] = useState(false);
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setBump(true);
      const t = setTimeout(() => setBump(false), 600);
      return () => clearTimeout(t);
    }
  }, [value]);
  return (
    <Card className={cn("p-5 transition", accent && "ring-2 ring-brand/15 border-brand/30", bump && "scale-[1.03]")}>
      <p className="flex items-center gap-1.5 text-sm font-medium text-muted"><Icon className="size-4" /> {label}</p>
      <p className={cn("mt-1 text-3xl font-extrabold tabular tracking-tight", accent && "text-brand")}>{num(value)}</p>
      <div className="mt-1 text-xs">{sub ? <span className="text-muted">{sub}</span> : <Delta cur={value} prev={prev} />}</div>
    </Card>
  );
}

function InsightCard({ restaurantId, initial }: { restaurantId: string; initial: InsightOutput | null }) {
  const [insight, setInsight] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold"><Sparkles className="size-4 text-brand" /> Análise da semana</p>
        <Button
          size="sm"
          variant="secondary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await generateInsightAction(restaurantId);
              if (res.ok) setInsight(res.insight);
              else setError(res.error);
            })
          }
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {insight ? "Atualizar análise" : "Gerar análise"}
        </Button>
      </div>
      {insight ? (
        <div className="mt-3">
          <p className="text-lg font-extrabold">{insight.title}</p>
          <p className="mt-1 text-sm text-ink-soft">{insight.insight}</p>
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-ok-50 px-4 py-3 text-sm text-ok">
            <BadgeCheck className="mt-0.5 size-4 shrink-0" /> <span><strong>Próximo passo:</strong> {insight.action}</span>
          </p>
          <p className="mt-2 text-[11px] text-muted">A IA só interpreta números já calculados pelo sistema.</p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">A IA lê os números da semana e sugere uma ação concreta.</p>
      )}
      {error && <p className="mt-2 text-sm text-brand-700">{error}</p>}
    </Card>
  );
}
