"use client";
import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { loginAction, type ActionState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <Input name="passcode" type="password" placeholder="Código de acesso" autoFocus required />
      <Button disabled={pending} className="w-full">{pending ? "Entrando…" : "Entrar"}</Button>
      {state?.message && <p className="text-sm text-brand-700">{state.message}</p>}
    </form>
  );
}

export function ActionButton({ action, label, pendingLabel, variant = "secondary", confirm }: { action: () => Promise<ActionState>; label: string; pendingLabel: string; variant?: "primary" | "secondary" | "dark"; confirm?: string }) {
  const [state, run, pending] = useActionState(async () => action(), undefined);
  return (
    <form
      action={run}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="space-y-2"
    >
      <Button variant={variant} disabled={pending}>{pending ? pendingLabel : label}</Button>
      {state?.message && <p className={state.ok ? "text-sm text-ok" : "text-sm text-brand-700"}>{state.message}</p>}
      {state?.log && (
        <ul className="text-sm text-ok">
          {state.log.map((l) => <li key={l}>✓ {l}</li>)}
        </ul>
      )}
    </form>
  );
}
