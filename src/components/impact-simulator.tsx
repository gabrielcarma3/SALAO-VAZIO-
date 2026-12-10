"use client";
import { useState } from "react";

// Projeção ILUSTRATIVA: todas as premissas visíveis e editáveis; o cálculo é feito aqui, por código.
export function ImpactSimulator({ measuredPerWeek, measuredNewShare }: { measuredPerWeek: number; measuredNewShare: number }) {
  const [adoption, setAdoption] = useState(30); // % dos restaurantes com salão
  const [perWeek, setPerWeek] = useState(Math.max(1, Math.round(measuredPerWeek)));
  const [visitsPerUser, setVisitsPerUser] = useState(1.6);

  const restaurantsWithSalon = 100_000; // 25% de 400 mil parceiros (briefing)
  const adopting = Math.round(restaurantsWithSalon * (adoption / 100));
  const monthlyRedemptions = adopting * perWeek * 4.3;
  const monthlyActiveUsers = monthlyRedemptions / visitsPerUser;
  const gap = 2_500_000; // de 2,5 para 5 mi
  const share = Math.min(1, monthlyActiveUsers / gap);

  const fmt = (n: number) => Math.round(n).toLocaleString("pt-BR");

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
      <div className="space-y-5">
        <Slider label="Restaurantes com salão que adotam o kit" value={adoption} min={5} max={80} step={5} onChange={setAdoption} display={`${adoption}% · ${fmt(adopting)} restaurantes`} />
        <Slider label="Resgates por restaurante por semana" value={perWeek} min={1} max={40} step={1} onChange={setPerWeek} display={`${perWeek} (medido na rede: ${measuredPerWeek.toFixed(1).replace(".", ",")})`} />
        <Slider label="Visitas por usuário por mês" value={visitsPerUser} min={1} max={4} step={0.1} onChange={setVisitsPerUser} display={visitsPerUser.toFixed(1).replace(".", ",")} />
        <p className="text-xs text-muted">
          Base: 100 mil restaurantes com salão (25% dos 400 mil parceiros, segundo o briefing). Projeção ilustrativa, não é previsão.
          Na rede simulada, {Math.round(measuredNewShare * 100)}% dos resgates vêm de quem nunca tinha usado o Comer Fora.
        </p>
      </div>
      <div className="flex flex-col justify-center rounded-xl2 bg-ink p-6 text-white">
        <p className="text-sm text-white/70">Usuários ativos por mês gerados pelo salão</p>
        <p className="mt-1 text-5xl font-extrabold tabular tracking-tight">{fmt(monthlyActiveUsers)}</p>
        <p className="mt-1 text-sm text-white/70">{fmt(monthlyRedemptions)} resgates por mês</p>
        <div className="mt-6">
          <div className="flex justify-between text-xs text-white/70">
            <span>Contribuição para a meta (+2,5 mi)</span>
            <span className="tabular font-semibold text-white">{Math.round(share * 100)}%</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${share * 100}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Slider(p: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; display: string }) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold">{p.label}</span>
        <span className="text-sm tabular text-ink-soft">{p.display}</span>
      </div>
      <input
        type="range"
        min={p.min}
        max={p.max}
        step={p.step}
        value={p.value}
        onChange={(e) => p.onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[#EA1D2C]"
      />
    </label>
  );
}
