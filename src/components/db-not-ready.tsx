import { Card, LinkButton } from "@/components/ui";

export function DbNotReady() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <Card className="p-8 text-center">
        <p className="text-2xl font-extrabold">O banco ainda não foi preparado</p>
        <p className="mt-2 text-muted">Abra o painel de administração e clique em “Preparar banco de dados”. Leva uns 20 segundos.</p>
        <LinkButton href="/admin" className="mt-6">Ir para o admin</LinkButton>
      </Card>
    </div>
  );
}
