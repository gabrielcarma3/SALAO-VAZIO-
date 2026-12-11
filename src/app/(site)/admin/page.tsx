import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, SectionTitle } from "@/components/ui";
import { isAdmin } from "@/lib/auth/session";
import { databaseStatus } from "@/lib/db/setup";
import { hasDatabase, sql, withDbRetry } from "@/lib/db";
import { isMock } from "@/lib/ai/run";
import { listPromptVersions } from "@/lib/ai/prompts";
import { PROMPT_KEYS, PROMPT_LABELS } from "@/lib/ai/schemas";
import { getSettings, SETTINGS_META } from "@/lib/settings";
import { cn } from "@/lib/cn";
import { num } from "@/lib/labels";
import { ActionButton, LoginForm } from "./forms";
import { PromptEditor, SettingsForm } from "./editors";
import { deleteLiveRestaurantAction, reseedNetworkAction, resetDemoAction, setupAction } from "./actions";
import { EvalRunner } from "./eval-runner";
import { SCHEMA_VERSION } from "@/lib/db/schema.sql";
import { EVAL_VARIANTS } from "@/lib/ai/eval";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const TABS = [
  { id: "prompts", label: "Prompts" },
  { id: "travas", label: "Travas" },
  { id: "avaliacao", label: "Avaliação" },
  { id: "log", label: "Log de IA" },
  { id: "demo", label: "Demo e banco" },
];

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; key?: string }> }) {
  if (!(await isAdmin())) {
    return (
      <div className="mx-auto max-w-sm px-4 py-20">
        <Card className="p-6">
          <p className="text-xl font-extrabold">Admin do Salão Ativo</p>
          <p className="mb-5 mt-1 text-sm text-muted">Área do dono do produto: prompts, travas, log de IA e demo.</p>
          <LoginForm />
        </Card>
      </div>
    );
  }
  const sp = await searchParams;
  const db = hasDatabase() ? await databaseStatus() : { connected: false, ready: false, version: null, error: "DATABASE_URL ausente" };
  const tab = db.ready ? sp.tab ?? "prompts" : "demo";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionTitle eyebrow="Admin" title="Painel do dono do produto" desc="Mude a solução sem tocar em código: instruções da IA, travas financeiras e dados da demo." />
      <div className="mt-5 flex flex-wrap gap-2">
        <Badge tone={db.ready ? "ok" : "warn"}>Banco: {db.ready ? `pronto (v${db.version})` : db.connected ? "conectado, não preparado" : "sem conexão"}</Badge>
        <Badge tone={isMock() ? "warn" : "ok"}>IA: {isMock() ? "modo simulado" : "Anthropic real"}</Badge>
        <Badge>Região: {process.env.VERCEL_REGION ?? "local"}</Badge>
      </div>
      {"error" in db && db.error && <p className="mt-3 text-sm text-brand-700">Erro de conexão: {db.error}</p>}
      {db.ready && (db.version ?? 0) < SCHEMA_VERSION && (
        <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 border-warn/30 bg-warn-50 p-4">
          <p className="text-sm text-warn"><strong>Atualização do banco disponível</strong> (v{db.version} → v{SCHEMA_VERSION}). Não apaga nada.</p>
          <ActionButton action={setupAction} label="Atualizar banco" pendingLabel="Atualizando…" variant="dark" />
        </Card>
      )}

      <nav className="mt-6 flex gap-1 border-b border-line" aria-label="Seções do admin">
        {TABS.map((t) => (
          <Link key={t.id} href={`/admin?tab=${t.id}`} className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold", tab === t.id ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}>
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {tab === "prompts" && <PromptsTab selected={sp.key} />}
        {tab === "travas" && <TravasTab />}
        {tab === "avaliacao" && <EvalTab />}
        {tab === "log" && <LogTab />}
        {tab === "demo" && <DemoTab />}
      </div>
    </div>
  );
}

async function PromptsTab({ selected }: { selected?: string }) {
  const key = (PROMPT_KEYS as readonly string[]).includes(selected ?? "") ? (selected as (typeof PROMPT_KEYS)[number]) : "kit_copy";
  const versions = await listPromptVersions(key);
  return (
    <div className="grid gap-4 md:grid-cols-[240px_1fr]">
      <Card className="h-fit p-2">
        {PROMPT_KEYS.map((k) => (
          <Link key={k} href={`/admin?tab=prompts&key=${k}`} className={cn("block rounded-xl px-3 py-2.5 text-sm font-semibold", k === key ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-black/5")}>
            {PROMPT_LABELS[k]}
          </Link>
        ))}
        <p className="px-3 pb-2 pt-3 text-[11px] leading-snug text-muted">O formato de saída de cada prompt é fixo no código: editar instruções nunca quebra a tela.</p>
      </Card>
      <PromptEditor
        promptKey={key}
        label={PROMPT_LABELS[key]}
        versions={versions.map((v) => ({
          id: v.id,
          version: v.version,
          model: v.model,
          temperature: v.temperature,
          system: v.system_prompt,
          template: v.user_template,
          notes: v.notes,
          active: v.is_active,
          tested: Boolean(v.last_test_ok_at),
          createdAt: v.created_at.toISOString(),
        }))}
      />
    </div>
  );
}

async function TravasTab() {
  const s = await getSettings();
  return (
    <Card className="max-w-2xl p-6">
      <p className="font-bold">Travas financeiras e premissas</p>
      <p className="mb-5 mt-1 text-sm text-muted">São aplicadas por código antes de a IA ver qualquer oferta.</p>
      <SettingsForm values={s} meta={SETTINGS_META} />
    </Card>
  );
}

async function LogTab() {
  const [agg] = await sql<{ runs: number; cost: number; p50: number | null; p95: number | null; valid: number | null; fallback: number | null }[]>`
    select count(*)::int as runs, coalesce(sum(cost_usd),0)::float as cost,
      percentile_cont(0.5) within group (order by latency_ms)::float as p50,
      percentile_cont(0.95) within group (order by latency_ms)::float as p95,
      avg(schema_valid::int)::float as valid, avg(used_fallback::int)::float as fallback
    from ai_runs where created_at > now() - interval '30 days'`;
  const [quality] = await sql<{ items: number; edited: number; negatives: number }[]>`
    select (select count(*)::int from menu_items mi join restaurants r on r.id = mi.restaurant_id where not r.is_seed and not r.is_demo) as items,
           (select count(*)::int from menu_items mi join restaurants r on r.id = mi.restaurant_id where not r.is_seed and not r.is_demo and mi.edited_by_owner) as edited,
           (select count(*)::int from offers where margin_pct < 0) as negatives`;
  const runs = await sql<{ key: string; model: string; latency_ms: number; cost_usd: number | null; schema_valid: boolean; retried: boolean; used_fallback: boolean; error: string | null; created_at: Date; version: number | null }[]>`
    select ar.key, ar.model, ar.latency_ms, ar.cost_usd::float as cost_usd, ar.schema_valid, ar.retried, ar.used_fallback, ar.error, ar.created_at, pv.version
    from ai_runs ar left join prompt_versions pv on pv.id = ar.prompt_version_id
    order by ar.created_at desc limit 40`;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-5">
        <Mini label="Chamadas (30 dias)" value={num(agg.runs)} />
        <Mini label="Custo total" value={`US$ ${agg.cost.toFixed(4)}`} />
        <Mini label="Latência p50 / p95" value={agg.p50 ? `${(agg.p50 / 1000).toFixed(1)}s / ${(agg.p95! / 1000).toFixed(1)}s` : "—"} />
        <Mini label="Saídas válidas" value={agg.valid != null ? `${Math.round(agg.valid * 100)}%` : "—"} />
        <Mini label="Itens do cardápio corrigidos pelo dono" value={quality.items ? `${Math.round((quality.edited / quality.items) * 100)}%` : "—"} />
      </div>
      <p className="text-sm text-muted">Ofertas com margem negativa já criadas: <strong className={quality.negatives ? "text-brand" : "text-ok"}>{quality.negatives}</strong> (a trava garante zero).</p>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-paper text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2">Quando</th><th className="px-3 py-2">Prompt</th><th className="px-3 py-2">Modelo</th>
              <th className="px-3 py-2 text-right">Latência</th><th className="px-3 py-2 text-right">Custo</th><th className="px-4 py-2">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-4 py-2 text-muted tabular">{r.created_at.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "medium" })}</td>
                <td className="px-3 py-2 font-semibold">{r.key}{r.version ? ` · v${r.version}` : ""}</td>
                <td className="px-3 py-2 text-muted">{r.model}</td>
                <td className="px-3 py-2 text-right tabular">{(r.latency_ms / 1000).toFixed(1)}s</td>
                <td className="px-3 py-2 text-right tabular">{r.cost_usd != null ? `$${r.cost_usd.toFixed(5)}` : "—"}</td>
                <td className="px-4 py-2">
                  {r.used_fallback ? <Badge tone="warn" title={r.error ?? ""}>fallback</Badge> : r.retried ? <Badge>válida após nova tentativa</Badge> : <Badge tone="ok">válida</Badge>}
                </td>
              </tr>
            ))}
            {runs.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">Nenhuma chamada ainda.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-extrabold tabular">{value}</p>
    </Card>
  );
}

async function DemoTab() {
  return (
    <div className="space-y-4">
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="p-6">
        <p className="font-bold">Preparar banco de dados</p>
        <p className="mb-4 mt-1 text-sm text-muted">Cria as tabelas, as travas, os prompts v1, a demo e a rede simulada. Pode rodar de novo sem perder dados.</p>
        <ActionButton action={setupAction} label="Preparar banco" pendingLabel="Preparando…" variant="primary" />
      </Card>
      <Card className="p-6">
        <p className="font-bold">Zerar a demo</p>
        <p className="mb-4 mt-1 text-sm text-muted">Apaga escaneamentos e resgates da Cantina da Márcia. Use antes de cada apresentação.</p>
        <ActionButton action={resetDemoAction} label="Zerar demo" pendingLabel="Zerando…" variant="dark" confirm="Apagar os eventos da demo?" />
      </Card>
      <Card className="p-6">
        <p className="font-bold">Recriar rede simulada</p>
        <p className="mb-4 mt-1 text-sm text-muted">Gera de novo os 30 restaurantes fictícios e 4 semanas de histórico.</p>
        <ActionButton action={reseedNetworkAction} label="Recriar rede" pendingLabel="Gerando…" confirm="Recriar os dados simulados da rede?" />
      </Card>
    </div>
    <LiveRestaurants />
    </div>
  );
}

async function LiveRestaurants() {
  type Row = { id: string; name: string; kind: string; neighborhood: string; city: string; created_at: Date; kits: number; activations: number };
  let rows: Row[] = [];
  try {
    rows = await withDbRetry(
      () => sql<Row[]>`
        select r.id, r.name, r.kind, r.neighborhood, r.city, r.created_at,
          (select count(*)::int from kits k where k.restaurant_id = r.id) as kits,
          (select count(*)::int from activations a where a.restaurant_id = r.id) as activations
        from restaurants r where not r.is_demo and not r.is_seed
        order by r.created_at desc limit 60`,
    );
  } catch {
    return null;
  }
  const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return (
    <Card className="p-6">
      <p className="font-bold">Restaurantes criados ao vivo ({rows.length})</p>
      <p className="mb-4 mt-1 text-sm text-muted">
        Criados por quem testou o link (você e os avaliadores). Aparecem na Visão iFood como &quot;ao vivo&quot;. Apague os seus testes antes de enviar o link; a demo e a rede simulada não podem ser apagadas aqui.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nenhum ainda.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold">{r.name}</p>
                <p className="text-xs text-muted">
                  {r.neighborhood}, {r.city} · criado em {fmt.format(new Date(r.created_at))} · {r.kits ? "com kit" : "sem kit"} · {r.activations} ativações
                </p>
              </div>
              <ActionButton action={deleteLiveRestaurantAction.bind(null, r.id)} label="Apagar" pendingLabel="Apagando…" confirm={`Apagar "${r.name}" e todos os dados dele?`} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function EvalTab() {
  const versions = await listPromptVersions("menu_extraction");
  let runs: { id: string; version: number | null; model: string | null; summary: Record<string, number>; created_at: Date }[] = [];
  try {
    runs = await sql`select id, version, model, summary, created_at from eval_runs order by created_at desc limit 12`;
  } catch {
    // tabela criada na v2 do banco
  }
  return (
    <div className="space-y-4">
      <Card className="p-6">
        <p className="font-bold">Avaliação da leitura de cardápio</p>
        <p className="mt-1 text-sm text-muted">
          Roda a versão escolhida em 9 fotos de celular ({EVAL_VARIANTS.map((v) => v.label).join("; ")}) dos 3 cardápios fictícios e compara com o gabarito.
          Leva cerca de 1 minuto e custa alguns centavos.
        </p>
        <EvalRunner versions={versions.map((v) => ({ id: v.id, version: v.version, active: v.is_active }))} />
      </Card>
      <LastEvalMistakes />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-paper text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2">Quando</th><th className="px-3 py-2">Versão</th><th className="px-3 py-2">Modelo</th>
              <th className="px-3 py-2 text-right">Itens achados</th><th className="px-3 py-2 text-right">Preços exatos</th><th className="px-3 py-2 text-right">Categorias</th>
              <th className="px-3 py-2 text-right">Preços inventados</th><th className="px-4 py-2 text-right">Tempo médio</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="px-4 py-2 text-muted">{r.created_at.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td>
                <td className="px-3 py-2 font-semibold">v{r.version}</td>
                <td className="px-3 py-2 text-muted">{r.model}</td>
                <td className="px-3 py-2 text-right tabular">{Math.round(r.summary.names * 100)}%</td>
                <td className="px-3 py-2 text-right tabular">{Math.round(r.summary.prices * 100)}%</td>
                <td className="px-3 py-2 text-right tabular">{Math.round(r.summary.categories * 100)}%</td>
                <td className="px-3 py-2 text-right tabular">{r.summary.invented} de {r.summary.inventedOpportunities}</td>
                <td className="px-4 py-2 text-right tabular">{(r.summary.avgLatencyMs / 1000).toFixed(1)}s</td>
              </tr>
            ))}
            {runs.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-muted">Nenhuma avaliação ainda.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

const MISTAKE_LABEL: Record<string, string> = {
  faltou: "não encontrou",
  categoria: "categoria",
  preco: "preço diferente",
  inventou_preco: "inventou preço",
  extra: "item a mais",
};

async function LastEvalMistakes() {
  let row: { version: number | null; results: { image: string; label: string; mistakes?: { item: string; kind: string; expected?: string; got?: string }[] }[] } | undefined;
  try {
    [row] = await sql`select version, results from eval_runs where model <> 'simulado' order by created_at desc limit 1`;
  } catch {
    return null;
  }
  if (!row) return null;
  const withMistakes = row.results.filter((r) => r.mistakes && r.mistakes.length);
  if (!row.results.some((r) => r.mistakes)) return null; // avaliação antiga, sem detalhes
  return (
    <Card className="p-6">
      <p className="font-bold">Onde a v{row.version} errou na última avaliação</p>
      {withMistakes.length === 0 ? (
        <p className="mt-2 text-sm text-ok">Nenhum erro nas 9 fotos.</p>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {withMistakes.map((r) => (
            <div key={r.image} className="rounded-xl border border-line p-3 text-sm">
              <p className="font-semibold">{r.image.split("--")[0].replace(/-/g, " ")} · <span className="font-normal text-muted">{r.label}</span></p>
              <ul className="mt-1.5 space-y-1">
                {r.mistakes!.map((m, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-1.5">
                    <Badge tone={m.kind === "inventou_preco" ? "brand" : "warn"}>{MISTAKE_LABEL[m.kind] ?? m.kind}</Badge>
                    <span>{m.item}</span>
                    {m.expected && <span className="text-muted">· esperado: {m.expected} · veio: {m.got}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
