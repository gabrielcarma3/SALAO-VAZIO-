import type { Metadata } from "next";
import { after } from "next/server";
import { reseedNetworkIfStale } from "@/lib/demo/seed";
import { Badge, Card, Delta, SectionTitle, Stat } from "@/components/ui";
import { WeeklyBars } from "@/components/charts/weekly-bars";
import { ImpactSimulator } from "@/components/impact-simulator";
import { DbNotReady } from "@/components/db-not-ready";
import { networkMetrics } from "@/lib/metrics";
import { getSettings } from "@/lib/settings";
import { databaseStatus } from "@/lib/db/setup";
import { hasDatabase } from "@/lib/db";
import { KIND_LABEL, PIECE_LABEL, brl, num, pct } from "@/lib/labels";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const metadata: Metadata = { title: "Visão iFood" };

export default async function IfoodPage() {
  const status = hasDatabase() ? await databaseStatus() : null;
  if (!status?.ready) return <DbNotReady />;
  const [m, settings] = await Promise.all([networkMetrics(), getSettings()]);
  // Plano B do cron diário: se a rede simulada envelheceu, renova depois de entregar a página.
  after(() => reseedNetworkIfStale().catch((e) => console.error("[seed] falha ao renovar a rede", e)));

  const weekly = m.weekly.map((w, i) => {
    const d = new Date(w.week);
    return {
      label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(".", ""),
      value: w.redemptions,
      partial: i === m.weekly.length - 1,
    };
  });
  const aiCostBrl = m.ai.costPerRestaurantUsd != null ? m.ai.costPerRestaurantUsd * 5.4 : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionTitle
          eyebrow="Visão iFood · expansão do Comer Fora"
          title="O salão como canal de aquisição"
          desc="Quantos restaurantes ativaram o salão, quantos resgates isso gera e quanto custa ativar cada um."
        />
        <Badge tone="warn">Dados simulados: {m.activeRestaurants - m.liveRestaurants} restaurantes fictícios + {m.liveRestaurants} criados ao vivo</Badge>
      </div>

      {/* Métrica norte */}
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <Stat
          accent
          label="⭐ Resgates por restaurante ativo / semana"
          value={num(m.northStar, 1)}
          sub={<Delta cur={m.northStar} prev={m.northStarPrev} />}
        />
        <Stat label="Restaurantes com salão ativo" value={num(m.activeRestaurants)} sub={`+${m.newRestaurants7d} nos últimos 7 dias`} />
        <Stat label="Resgates nos últimos 7 dias" value={num(m.redemptions7d)} sub={<Delta cur={m.redemptions7d} prev={m.redemptionsPrev7d} />} />
        <Stat
          label="Tempo mediano até o kit"
          value={m.medianMinutesToKit != null ? `${num(m.medianMinutesToKit, 1)} min` : "—"}
          sub="do início do cadastro ao kit pronto"
        />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <div className="flex items-baseline justify-between">
            <p className="font-bold">Resgates por semana</p>
            <p className="text-xs text-muted">toda a rede · últimas 5 semanas</p>
          </div>
          <div className="mt-4">
            <WeeklyBars data={weekly} unit="resgates" />
          </div>
        </Card>
        <div className="grid gap-4">
          <Card className="p-6">
            <p className="font-bold">Crescimento do Comer Fora</p>
            <p className="mt-3 text-4xl font-extrabold tabular text-brand">{pct(m.newUserShare)}</p>
            <p className="text-sm text-muted">dos resgates (28 dias) vieram de quem <strong>nunca tinha usado</strong> o Comer Fora</p>
            <p className="mt-4 text-2xl font-extrabold tabular">{num(m.crossRestaurantConsumers)}</p>
            <p className="text-sm text-muted">usuários já voltaram ao Comer Fora em outro restaurante, de {num(m.totalConsumers)} no total</p>
          </Card>
          <Card className="p-6">
            <p className="font-bold">Custo de ativação</p>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted">IA por restaurante (medido)</p>
                <p className="text-2xl font-extrabold tabular">
                  {aiCostBrl != null ? brl(Math.max(1, Math.round(aiCostBrl * 100))) : "—"}
                </p>
                <p className="text-[11px] text-muted">
                  {m.ai.liveRestaurantsWithKit ? `${m.ai.liveRestaurantsWithKit} ativações reais, US$ ${m.ai.totalCostUsd.toFixed(3)}` : "aparece após o 1º cadastro real"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Visita comercial (premissa)</p>
                <p className="text-2xl font-extrabold tabular text-ink-soft">{brl(settings.visit_cost_brl * 100)}</p>
                <p className="text-[11px] text-muted">editável no /admin · câmbio US$ 1 = R$ 5,40</p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Peças */}
      <Card className="mt-4 overflow-hidden">
        <div className="flex items-baseline justify-between p-6 pb-3">
          <p className="font-bold">Qual peça converte mais</p>
          <p className="text-xs text-muted">últimos 28 dias</p>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-paper text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-6 py-2.5 font-semibold">Peça</th>
              <th className="px-3 py-2.5 text-right font-semibold">Escaneamentos</th>
              <th className="px-3 py-2.5 text-right font-semibold">Ativações</th>
              <th className="px-3 py-2.5 text-right font-semibold">Resgates</th>
              <th className="px-6 py-2.5 font-semibold">Escaneou → resgatou</th>
            </tr>
          </thead>
          <tbody>
            {m.byPiece.map((p) => {
              const conv = p.scans ? p.redemptions / p.scans : 0;
              return (
                <tr key={p.kind} className="border-t border-line">
                  <td className="px-6 py-3 font-semibold">{PIECE_LABEL[p.kind] ?? p.kind}</td>
                  <td className="px-3 py-3 text-right tabular">{num(p.scans)}</td>
                  <td className="px-3 py-3 text-right tabular">{num(p.activations)}</td>
                  <td className="px-3 py-3 text-right tabular">{num(p.redemptions)}</td>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-2 w-32 overflow-hidden rounded-full bg-black/5">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, conv * 100 * 2)}%` }} />
                      </div>
                      <span className="tabular font-semibold">{pct(conv)}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Impacto projetado */}
      <Card className="mt-4 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">Impacto projetado · ilustrativo</p>
        <p className="mt-1 text-xl font-extrabold tracking-tight">Quanto o salão pode contribuir para a meta de 5 milhões?</p>
        <div className="mt-6">
          <ImpactSimulator measuredPerWeek={m.northStar} measuredNewShare={m.newUserShare} />
        </div>
      </Card>

      {/* Recentes */}
      <Card className="mt-4 p-6">
        <p className="font-bold">Ativações mais recentes</p>
        <ul className="mt-3 divide-y divide-line">
          {m.recent.map((r) => (
            <li key={r.name + r.createdAt} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-semibold">
                {r.name} <span className="font-normal text-muted">· {KIND_LABEL[r.kind] ?? r.kind} · {r.neighborhood}, {r.city}</span>
              </span>
              <span className="flex items-center gap-2 text-muted">
                {r.minutesToKit != null ? `kit em ${num(r.minutesToKit, 1)} min` : "sem kit ainda"}
                {r.isSeed ? <Badge>simulado</Badge> : <Badge tone="ok">ao vivo</Badge>}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
