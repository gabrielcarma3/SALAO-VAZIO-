import "server-only";
import postgres from "postgres";

// Conexão direta com o Postgres (Supabase). Só existe no servidor.
// Em produção use a URL do pooler de transações do Supabase (porta 6543); `prepare: false` é exigido por ele.
// Contagens (bigint) devem ser convertidas com ::int nas consultas.
//
// Função serverless fica "congelada" entre requisições e o pooler do Supabase fecha conexões paradas.
// Reaproveitar uma conexão morta faz a consulta ficar pendurada sem erro. Por isso:
//   1. depois de IDLE_RESET_MS sem uso, o cliente é descartado e recriado;
//   2. withDbRetry limita o tempo de uma leitura e tenta de novo com um cliente novo.
declare global {
  var __sql: postgres.Sql | undefined;
  var __sqlLastUse: number | undefined;
}

const IDLE_RESET_MS = 15_000;

/**
 * URL do banco. Aceita DATABASE_URL ou as variáveis criadas pela integração Vercel + Supabase,
 * com ou sem prefixo (POSTGRES_URL, SUPABASE_POSTGRES_URL, STORAGE_POSTGRES_URL...). Prefere a conexão com pooler.
 */
export function databaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const keys = Object.keys(process.env);
  const pooled = keys.find((k) => /(^|_)POSTGRES_URL$/.test(k) && process.env[k]);
  const anyPg = keys.find((k) => /(^|_)POSTGRES_URL_NON_POOLING$/.test(k) && process.env[k]);
  return (pooled && process.env[pooled]) || (anyPg && process.env[anyPg]) || undefined;
}

export function hasDatabase() {
  return Boolean(databaseUrl());
}

function create(): postgres.Sql {
  const raw = databaseUrl();
  if (!raw) throw new Error("DATABASE_URL não configurada");
  // A integração Vercel + Supabase adiciona parâmetros que o Postgres não reconhece (ex.: supa, pgbouncer).
  const u = new URL(raw);
  for (const p of ["supa", "pgbouncer", "sslmode", "connection_limit"]) u.searchParams.delete(p);
  const isLocal = /localhost|127\.0\.0\.1/.test(u.hostname);
  return postgres(u.toString(), {
    prepare: false,
    max: isLocal ? 5 : 3,
    idle_timeout: 10,
    max_lifetime: 60 * 5,
    connect_timeout: 10,
    ssl: isLocal ? false : "require",
    transform: { undefined: null },
  });
}

/** Descarta o cliente atual (sem esperar) para a próxima consulta abrir conexões novas. */
export function resetSql() {
  const old = globalThis.__sql;
  globalThis.__sql = undefined;
  old?.end({ timeout: 0 }).catch(() => {});
}

function getSql(): postgres.Sql {
  const now = Date.now();
  if (globalThis.__sql && globalThis.__sqlLastUse && now - globalThis.__sqlLastUse > IDLE_RESET_MS) resetSql();
  globalThis.__sqlLastUse = now;
  if (!globalThis.__sql) globalThis.__sql = create();
  return globalThis.__sql;
}

// Proxy preguiçoso: a conexão só é criada na primeira consulta (o build não precisa do banco).
export const sql = new Proxy(function () {} as unknown as postgres.Sql, {
  apply(_t, _this, args) {
    return (getSql() as unknown as (...a: unknown[]) => unknown)(...args);
  },
  get(_t, prop) {
    const real = getSql() as unknown as Record<string | symbol, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});

const TRANSIENT = /ECONNRESET|EPIPE|ETIMEDOUT|ECONNREFUSED|CONNECTION_CLOSED|CONNECTION_ENDED|CONNECTION_DESTROYED|CONNECT_TIMEOUT|terminat|timeout|socket hang up|too many clients|Max client connections|DB_SLOW/i;

export function isTransientDbError(e: unknown) {
  const err = e as { code?: string; message?: string };
  return TRANSIENT.test(`${err?.code ?? ""} ${err?.message ?? ""}`);
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error("DB_SLOW: consulta passou do limite"), { code: "DB_SLOW" })), ms);
    p.then((v) => (clearTimeout(t), resolve(v)), (e) => (clearTimeout(t), reject(e)));
  });
}

/**
 * Leitura com limite de tempo: se a conexão caiu ou travou, descarta o cliente e tenta de novo uma vez.
 * Use nas leituras das páginas (o que a pessoa espera para ver a tela).
 */
export async function withDbRetry<T>(fn: () => Promise<T>, timeoutMs = 8000): Promise<T> {
  try {
    return await withTimeout(fn(), timeoutMs);
  } catch (e) {
    if (!isTransientDbError(e)) throw e;
    console.warn("[db] conexão instável, tentando de novo com conexão nova:", (e as Error).message);
    resetSql();
    return withTimeout(fn(), timeoutMs);
  }
}
