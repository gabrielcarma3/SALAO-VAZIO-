// Respostas determinísticas: usadas quando AI_MOCK=1 (testes) e como base dos fallbacks.
import { DEMO_MENUS, demoMenuAsOutput } from "@/lib/demo/menus";
import type { InsightOutput, KitCopyOutput, MenuOutput, OfferChoiceOutput } from "./schemas";

export function mockMenu(vars: Record<string, string>): MenuOutput {
  const menu = DEMO_MENUS.find((m) => m.id === vars.demo_menu_id) ?? DEMO_MENUS[0];
  return demoMenuAsOutput(menu);
}

export function mockOfferChoice(vars: Record<string, string>): OfferChoiceOutput {
  let ids: string[] = [];
  try {
    ids = (JSON.parse(vars.candidates_json || "[]") as { id: string }[]).map((c) => c.id);
  } catch {}
  const chosen = ids.find((i) => i.startsWith("dois_por_um")) ?? ids[0] ?? "";
  return {
    chosen_id: chosen,
    rationale:
      "Essa oferta traz gente nova justamente no horário em que o salão fica vazio, e a margem continua saudável porque o custo extra é só o da comida. É simples de explicar na mesa e fácil de lembrar.",
    owner_tip: "Coloque o display de mesa nas mesas perto da janela: é onde quem passa na calçada também enxerga.",
  };
}

export function fallbackKitCopy(vars: Record<string, string>): KitCopyOutput {
  const offer = vars.offer_title || "Oferta especial no salão";
  const name = vars.name || "nossa casa";
  return {
    headline: offer.length <= 40 ? offer : "Oferta especial no salão",
    subheadline: `Aproveite no ${name}: ative pelo Comer Fora em segundos.`.slice(0, 90),
    cta: "Aponte a câmera e ative",
    door_text: "Tem oferta do Comer Fora aqui dentro!",
    waiter_script: `Oi! Hoje vocês têm uma oferta do Comer Fora: ${offer.toLowerCase()}. É só apontar a câmera para o QR aqui da mesa e ativar, leva dez segundos.`.slice(0, 400),
    instagram_caption: `${offer} no ${name}, pelo iFood Comer Fora. Vem pra cá! 🍽️`.slice(0, 300),
    hashtags: ["comerfora", "salaoativo"],
  };
}

export function fallbackInsight(vars: Record<string, string>): InsightOutput {
  let scans = 0;
  try {
    scans = (JSON.parse(vars.metrics_json || "{}") as { scans?: number }).scans ?? 0;
  } catch {}
  if (scans < 10) {
    return {
      title: "Ainda poucos dados nesta semana",
      insight: `Foram ${scans} escaneamentos até agora, pouco para tirar conclusões. As peças precisam ser vistas por mais clientes.`,
      action: "Coloque um display em cada mesa e peça ao garçom para usar o roteiro em toda mesa nova.",
      metric_used: "escaneamentos",
    };
  }
  return {
    title: "Sua semana no salão",
    insight: `Foram ${scans} escaneamentos nesta semana. Veja na tabela por peça qual material converte melhor.`,
    action: "Reforce a peça com maior conversão e reposicione a de menor.",
    metric_used: "escaneamentos",
  };
}

export const MOCKS = {
  menu_extraction: mockMenu,
  offer_choice: mockOfferChoice,
  kit_copy: fallbackKitCopy,
  weekly_insight: fallbackInsight,
};
