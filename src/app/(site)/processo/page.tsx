import type { Metadata } from "next";
import { Bot, Database, FileCode2, ShieldAlert, Workflow } from "lucide-react";
import { Badge, Card, SectionTitle } from "@/components/ui";
import { hasDatabase, sql, withDbRetry } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Como foi feito" };

type EvalRow = { version: number | null; model: string | null; summary: { names: number; prices: number; invented: number; inventedOpportunities: number }; created_at: Date };

async function liveNumbers() {
  if (!hasDatabase()) return null;
  return withDbRetry(liveNumbersRaw).catch(() => null);
}

async function liveNumbersRaw() {
  {
    const [ai] = await sql<{ runs: number; cost: number; valid: number | null; fallback: number | null }[]>`
      select count(*)::int as runs, coalesce(sum(cost_usd),0)::float as cost, avg(schema_valid::int)::float as valid, avg(used_fallback::int)::float as fallback from ai_runs where model <> 'mock'`;
    const evals = await sql<EvalRow[]>`select version, model, summary, created_at from eval_runs where model <> 'simulado' order by created_at desc limit 6`.catch(() => [] as EvalRow[]);
    return { ai, evals };
  }
}

const PROMPT_STEPS = [
  { t: "1. Diagnóstico antes de código", d: "Li o briefing como dono do negócio: os números que contam a história (20% divulgam no salão, 75% só delivery, meta de 2,5 → 5 mi) e o que o Comer Fora já tem. Cinco ideias comparadas pelos critérios da banca; escolhi atacar a oferta (restaurantes) porque sem lugar para usar não há usuário ativo." },
  { t: "2. Prompt mestre (v1.0)", d: "Uma especificação completa que serve de prompt para a IA construtora: papel, regras inegociáveis, modelo de dados, fluxos, prompts do produto, riscos e fases com critério de aceite." },
  { t: "3. Revisão crítica (v1.1)", d: "Pedi à IA para revisar o próprio plano como dev sênior e como empreendedor. Ela encontrou um furo de negócio (a ativação na web não gerava usuário do Comer Fora → conta iFood simulada e métrica de novos usuários) e cortou peças frágeis (Realtime, PDF no servidor, fornecedor extra de rate limit)." },
  { t: "4. Decisões da construção (v1.2)", d: "Durante o código, cada decisão nova voltou para o documento antes de virar código (Next 16, driver Postgres direto, sem Storage, setup pelo admin). O repositório é a fonte da verdade, não a conversa." },
  { t: "5. Prompts do produto versionados", d: "Os 4 prompts do produto vivem no banco, com histórico. Uma versão nova só pode ser ativada depois de passar num teste; a leitura de cardápio é avaliada em 9 fotos degradadas com gabarito." },
];

const APIS = [
  { name: "Claude Sonnet 5.5 (Anthropic)", why: "Visão para ler o cardápio e raciocínio para escolher a oferta. Precisão vale mais que custo nessas duas etapas." },
  { name: "Claude Haiku 5.5 (Anthropic)", why: "Textos do kit e insight semanal: tarefas curtas, em que velocidade e custo (US$ 0,10 por milhão de tokens de entrada) importam mais." },
  { name: "Vercel AI SDK + Zod", why: "Saída estruturada validada; troca de provedor sem reescrever; streaming dos itens do cardápio na tela." },
  { name: "Next.js no Vercel (região São Paulo)", why: "Link público com deploy automático a cada commit; funções ao lado do banco." },
  { name: "Supabase Postgres (São Paulo)", why: "Dados guardados de verdade, acessados só pelo servidor (RLS sem políticas públicas)." },
  { name: "Claude Code + Claude (construção)", why: "A IA como desenvolvedora; eu como dono do produto aprovando cada fase pelo link." },
  { name: "Playwright + Vitest", why: "Teste do caminho completo (cadastro → kit → resgate) e do motor de oferta, onde mora o dinheiro." },
];

const RISKS = [
  { r: "IA inventar prato ou preço do cardápio", t: "Formato rígido, “null” em vez de chute, sinal de confiança, revisão do dono e avaliação com gabarito que mede preços inventados." },
  { r: "Oferta que dá prejuízo", t: "A IA não calcula: o código descarta toda oferta abaixo da margem mínima antes de a IA ver as opções. Testes unitários garantem." },
  { r: "Texto legal errado na peça", t: "As condições impressas vêm do banco, montadas por código. A IA escreve só o chamariz." },
  { r: "Instrução escondida na foto (prompt injection)", t: "Conteúdo tratado como dado, saída estruturada, nenhuma ferramenta ou ação disponível para o modelo." },
  { r: "Custo e abuso de um link público com IA", t: "Chave só no servidor, limite por IP, imagem limitada, teto de gasto na Anthropic e custo medido por chamada." },
  { r: "Fraude no resgate", t: "Código de uso único, com validade e validado pelo caixa." },
  { r: "LGPD", t: "Zero dados reais, nada de telefone ou CPF, consentimento opcional e desmarcado, foto descartada após a leitura, banco no Brasil." },
  { r: "A demo falhar ao vivo", t: "Modo demonstração, reset em 1 clique, fallback em cache, testes automáticos e vídeo de backup." },
];

export default async function ProcessoPage() {
  const live = await liveNumbers();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionTitle eyebrow="Material extra" title="Como o Salão Ativo foi construído" desc="Prompts, APIs e riscos: o raciocínio por trás do produto, com números medidos no próprio app." />

      <section className="mt-10">
        <h3 className="flex items-center gap-2 text-xl font-extrabold"><Bot className="size-5 text-brand" /> Prompts: como conversei com a IA</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {PROMPT_STEPS.map((s) => (
            <Card key={s.t} className="p-5">
              <p className="font-bold">{s.t}</p>
              <p className="mt-1 text-sm text-ink-soft">{s.d}</p>
            </Card>
          ))}
          <Card className="bg-ink p-5 text-white">
            <p className="font-bold">A regra que guiou tudo</p>
            <p className="mt-1 text-sm text-white/80">A IA escolhe, explica e escreve. Ela nunca calcula dinheiro.</p>
          </Card>
        </div>
        {live && live.evals.length > 0 && (
          <Card className="mt-4 overflow-x-auto">
            <p className="px-5 pt-5 font-bold">Avaliação da leitura de cardápio (9 fotos de celular, com gabarito)</p>
            <table className="mt-3 w-full text-sm">
              <thead className="bg-paper text-left text-xs uppercase tracking-wider text-muted">
                <tr><th className="px-5 py-2">Versão</th><th className="px-3 py-2">Modelo</th><th className="px-3 py-2 text-right">Itens achados</th><th className="px-3 py-2 text-right">Preços exatos</th><th className="px-5 py-2 text-right">Preços inventados</th></tr>
              </thead>
              <tbody>
                {live.evals.map((e, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="px-5 py-2 font-semibold">v{e.version}</td>
                    <td className="px-3 py-2 text-muted">{e.model}</td>
                    <td className="px-3 py-2 text-right tabular">{Math.round(e.summary.names * 100)}%</td>
                    <td className="px-3 py-2 text-right tabular">{Math.round(e.summary.prices * 100)}%</td>
                    <td className="px-5 py-2 text-right tabular">{e.summary.invented} de {e.summary.inventedOpportunities}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <section className="mt-12">
        <h3 className="flex items-center gap-2 text-xl font-extrabold"><FileCode2 className="size-5 text-brand" /> APIs e ferramentas: o que e por quê</h3>
        <Card className="mt-4 divide-y divide-line">
          {APIS.map((a) => (
            <div key={a.name} className="grid gap-1 px-5 py-3.5 md:grid-cols-[260px_1fr]">
              <p className="font-bold">{a.name}</p>
              <p className="text-sm text-ink-soft">{a.why}</p>
            </div>
          ))}
        </Card>
        {live && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge>{live.ai.runs} chamadas de IA registradas</Badge>
            <Badge>custo total US$ {live.ai.cost.toFixed(3)}</Badge>
            {live.ai.valid != null && <Badge tone="ok">{Math.round(live.ai.valid * 100)}% das saídas válidas</Badge>}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h3 className="flex items-center gap-2 text-xl font-extrabold"><Workflow className="size-5 text-brand" /> Arquitetura</h3>
        <Card className="mt-4 p-6">
          <div className="grid items-center gap-3 text-center text-sm md:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <div className="rounded-xl border border-line p-4"><p className="font-bold">Navegador</p><p className="text-xs text-muted">dono · cliente · iFood</p></div>
            <span className="text-muted">→</span>
            <div className="rounded-xl border-2 border-brand/40 p-4"><p className="font-bold">Servidor Next.js</p><p className="text-xs text-muted">porteiro: permissões, travas, limites</p></div>
            <span className="text-muted">→</span>
            <div className="grid gap-2">
              <div className="rounded-xl border border-line p-3"><Database className="mx-auto size-4 text-brand" /><p className="font-bold">Postgres</p></div>
              <div className="rounded-xl border border-line p-3"><Bot className="mx-auto size-4 text-brand" /><p className="font-bold">Claude</p></div>
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-muted">O navegador nunca fala direto com o banco nem com a IA. Toda resposta da IA passa por validação antes de chegar à tela.</p>
        </Card>
      </section>

      <section className="mt-12">
        <h3 className="flex items-center gap-2 text-xl font-extrabold"><ShieldAlert className="size-5 text-brand" /> Riscos e como tratei</h3>
        <Card className="mt-4 divide-y divide-line">
          {RISKS.map((x) => (
            <div key={x.r} className="grid gap-1 px-5 py-3.5 md:grid-cols-[260px_1fr]">
              <p className="font-bold">{x.r}</p>
              <p className="text-sm text-ink-soft">{x.t}</p>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}
