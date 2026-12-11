// Lê variáveis de ambiente sem depender de maiúsculas/minúsculas e sem espaços sobrando
// (erros comuns ao cadastrar no painel do Vercel).
export function env(name: string): string | undefined {
  const direct = process.env[name];
  if (direct != null && direct.trim() !== "") return direct.trim();
  const key = Object.keys(process.env).find((k) => k.trim().toUpperCase() === name.toUpperCase());
  const v = key ? process.env[key] : undefined;
  return v != null && v.trim() !== "" ? v.trim() : undefined;
}

export function configStatus() {
  return {
    adminPasscode: Boolean(env("ADMIN_PASSCODE")),
    sessionSecret: (env("SESSION_SECRET")?.length ?? 0) >= 16,
    anthropicKey: Boolean(env("ANTHROPIC_API_KEY")),
    cronSecret: Boolean(env("CRON_SECRET")),
    aiMockFlag: env("AI_MOCK") ?? null,
  };
}
