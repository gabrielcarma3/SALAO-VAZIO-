import { Card, LinkButton } from "@/components/ui";

export function NoRestaurant() {
  return (
    <Card className="mx-auto max-w-lg p-8 text-center">
      <p className="text-2xl font-extrabold">Nenhum restaurante neste navegador</p>
      <p className="mt-2 text-muted">Crie o seu em poucos minutos ou abra a demonstração da Cantina da Márcia.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <LinkButton href="/comecar">Ativar meu salão</LinkButton>
        <LinkButton href="/demo" variant="secondary">Abrir a demo</LinkButton>
      </div>
    </Card>
  );
}
