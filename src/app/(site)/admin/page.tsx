import type { Metadata } from "next";
import { Badge, Card, SectionTitle } from "@/components/ui";
import { isAdmin } from "@/lib/auth/session";
import { databaseStatus } from "@/lib/db/setup";
import { hasDatabase } from "@/lib/db";
import { isMock } from "@/lib/ai/run";
import { ActionButton, LoginForm } from "./forms";
import { reseedNetworkAction, resetDemoAction, setupAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <div className="mx-auto max-w-sm px-4 py-20">
        <Card className="p-6">
          <p className="text-xl font-extrabold">Admin do Salão Ativo</p>
          <p className="mt-1 mb-5 text-sm text-muted">Área do dono do produto: prompts, travas, log de IA e demo.</p>
          <LoginForm />
        </Card>
      </div>
    );
  }
  const db = hasDatabase() ? await databaseStatus() : { connected: false, ready: false, version: null, error: "DATABASE_URL ausente" };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionTitle eyebrow="Admin" title="Painel do dono do produto" desc="Mude a solução sem tocar em código." />
      <div className="mt-6 flex flex-wrap gap-2">
        <Badge tone={db.ready ? "ok" : "warn"}>Banco: {db.ready ? `pronto (v${db.version})` : db.connected ? "conectado, não preparado" : "sem conexão"}</Badge>
        <Badge tone={isMock() ? "warn" : "ok"}>IA: {isMock() ? "modo simulado (sem chave ou AI_MOCK=1)" : "Anthropic real"}</Badge>
        <Badge>Região: {process.env.VERCEL_REGION ?? "local"}</Badge>
      </div>
      {"error" in db && db.error && <p className="mt-3 text-sm text-brand-700">Erro de conexão: {db.error}</p>}

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card className="p-6">
          <p className="font-bold">Preparar banco de dados</p>
          <p className="mt-1 mb-4 text-sm text-muted">Cria as tabelas, as travas, os prompts v1, a demo e a rede simulada. Pode rodar de novo sem perder dados.</p>
          <ActionButton action={setupAction} label="Preparar banco" pendingLabel="Preparando…" variant="primary" />
        </Card>
        <Card className="p-6">
          <p className="font-bold">Zerar a demo</p>
          <p className="mt-1 mb-4 text-sm text-muted">Apaga escaneamentos e resgates da Cantina da Márcia. Use antes de cada apresentação.</p>
          <ActionButton action={resetDemoAction} label="Zerar demo" pendingLabel="Zerando…" variant="dark" confirm="Apagar os eventos da demo?" />
        </Card>
        <Card className="p-6">
          <p className="font-bold">Recriar rede simulada</p>
          <p className="mt-1 mb-4 text-sm text-muted">Gera de novo os 30 restaurantes fictícios e 4 semanas de histórico.</p>
          <ActionButton action={reseedNetworkAction} label="Recriar rede" pendingLabel="Gerando…" confirm="Recriar os dados simulados da rede?" />
        </Card>
      </div>
    </div>
  );
}
