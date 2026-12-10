import "server-only";
import postgres from "postgres";

// Conexão direta com o Postgres (Supabase). Só existe no servidor.
// Em produção use a URL do pooler de transações do Supabase (porta 6543); `prepare: false` é exigido por ele.
// Contagens (bigint) devem ser convertidas com ::int nas consultas.
declare global {
  var __sql: postgres.Sql | undefined;
}

function getSql(): postgres.Sql {
  if (globalThis.__sql) return globalThis.__sql;
  const raw = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!raw) throw new Error("DATABASE_URL não configurada");
  // A integração Vercel + Supabase adiciona parâmetros que o Postgres não reconhece (ex.: supa, pgbouncer).
  const u = new URL(raw);
  for (const p of ["supa", "pgbouncer", "sslmode", "connection_limit"]) u.searchParams.delete(p);
  const url = u.toString();
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  globalThis.__sql = postgres(url, {
    prepare: false,
    max: isLocal ? 5 : 3,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: isLocal ? false : "require",
    transform: { undefined: null },
  });
  return globalThis.__sql;
}

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL ?? process.env.POSTGRES_URL);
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
