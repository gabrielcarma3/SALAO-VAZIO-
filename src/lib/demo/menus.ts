// Cardápios FICTÍCIOS usados no botão "Usar um cardápio de exemplo", nos testes e no gabarito da avaliação.
// As imagens em /public/demo-menus são geradas a partir destes dados (scripts/render-menus.ts).
import type { MenuOutput } from "@/lib/ai/schemas";

export type DemoMenu = {
  id: string;
  restaurant: string;
  kind: string;
  tagline: string;
  theme: "cantina" | "pizzaria" | "cafe";
  sections: { title: string; items: { name: string; description?: string; price: number | null; category: MenuOutput["items"][number]["category"] }[] }[];
  footer?: string;
};

export const DEMO_MENUS: DemoMenu[] = [
  {
    id: "cantina-da-marcia",
    restaurant: "Cantina da Márcia",
    kind: "executivo",
    tagline: "Comida caseira desde 2009 · Cambuí",
    theme: "cantina",
    sections: [
      {
        title: "Pratos executivos",
        items: [
          { name: "Executivo de frango grelhado", description: "Arroz, feijão, salada e fritas", price: 32.9, category: "executivo" },
          { name: "Executivo de bife acebolado", description: "Arroz, feijão, farofa e salada", price: 36.9, category: "executivo" },
          { name: "Executivo de tilápia", description: "Arroz de brócolis e legumes", price: 38.9, category: "executivo" },
          { name: "Executivo vegetariano", description: "Escondidinho de abóbora e salada", price: 29.9, category: "executivo" },
          { name: "Parmegiana da casa", description: "Frango ou carne, arroz e fritas", price: 42.9, category: "executivo" },
        ],
      },
      {
        title: "Para começar",
        items: [
          { name: "Caldinho de feijão", price: 12.0, category: "entrada" },
          { name: "Bolinho de mandioca com carne seca", description: "6 unidades", price: 24.0, category: "entrada" },
          { name: "Pastel de queijo", description: "4 unidades", price: 19.0, category: "entrada" },
        ],
      },
      {
        title: "Sobremesas",
        items: [
          { name: "Pudim de leite", price: 12.9, category: "sobremesa" },
          { name: "Mousse de maracujá", price: 11.9, category: "sobremesa" },
          { name: "Doce do dia", description: "Pergunte ao garçom", price: null, category: "sobremesa" },
        ],
      },
      {
        title: "Bebidas",
        items: [
          { name: "Suco natural", description: "Laranja, limão ou abacaxi", price: 9.9, category: "bebida" },
          { name: "Refrigerante lata", price: 6.5, category: "bebida" },
          { name: "Água mineral", price: 4.5, category: "bebida" },
          { name: "Café expresso", price: 5.0, category: "bebida" },
        ],
      },
    ],
    footer: "Taxa de serviço opcional de 10%",
  },
  {
    id: "forno-da-praca",
    restaurant: "Forno da Praça",
    kind: "pizzaria",
    tagline: "Pizzas de fermentação natural · Barão Geraldo",
    theme: "pizzaria",
    sections: [
      {
        title: "Pizzas salgadas (8 pedaços)",
        items: [
          { name: "Margherita", description: "Molho de tomate, muçarela e manjericão", price: 59.0, category: "pizza" },
          { name: "Calabresa", description: "Calabresa artesanal e cebola roxa", price: 62.0, category: "pizza" },
          { name: "Quatro queijos", description: "Muçarela, provolone, gorgonzola e parmesão", price: 69.0, category: "pizza" },
          { name: "Portuguesa", description: "Presunto, ovo, cebola e azeitona", price: 66.0, category: "pizza" },
          { name: "Frango com requeijão", price: 64.0, category: "pizza" },
          { name: "Abobrinha com burrata", description: "Abobrinha assada, burrata e pesto", price: 78.0, category: "pizza" },
        ],
      },
      {
        title: "Pizzas doces (4 pedaços)",
        items: [
          { name: "Banana com canela", price: 39.0, category: "sobremesa" },
          { name: "Chocolate com morango", price: 45.0, category: "sobremesa" },
        ],
      },
      {
        title: "Entradas",
        items: [
          { name: "Pão de alho da casa", price: 22.0, category: "entrada" },
          { name: "Bruschetta de tomate", description: "3 unidades", price: 26.0, category: "entrada" },
        ],
      },
      {
        title: "Bebidas",
        items: [
          { name: "Refrigerante 600 ml", price: 9.0, category: "bebida" },
          { name: "Suco de uva integral", price: 12.0, category: "bebida" },
          { name: "Água com gás", price: 5.5, category: "bebida" },
          { name: "Chopp da casa 300 ml", price: 14.0, category: "bebida" },
        ],
      },
    ],
    footer: "Massa de longa fermentação · borda recheada +R$ 12",
  },
  {
    id: "cafe-ipe-amarelo",
    restaurant: "Café Ipê Amarelo",
    kind: "cafe",
    tagline: "Café especial e cozinha leve · Taquaral",
    theme: "cafe",
    sections: [
      {
        title: "Cafés",
        items: [
          { name: "Espresso", price: 6.0, category: "bebida" },
          { name: "Cappuccino", price: 11.0, category: "bebida" },
          { name: "Latte de baunilha", price: 13.5, category: "bebida" },
          { name: "Coado do dia", description: "Grão selecionado pelo barista", price: null, category: "bebida" },
        ],
      },
      {
        title: "Para comer",
        items: [
          { name: "Pão na chapa", price: 8.0, category: "lanche" },
          { name: "Tostex de presunto e queijo", price: 18.0, category: "lanche" },
          { name: "Croissant de amêndoas", price: 16.0, category: "lanche" },
          { name: "Sanduíche de frango com pesto", price: 26.0, category: "lanche" },
          { name: "Tapioca de queijo coalho", price: 17.0, category: "lanche" },
        ],
      },
      {
        title: "Doces",
        items: [
          { name: "Bolo de cenoura com chocolate", description: "Fatia", price: 12.0, category: "sobremesa" },
          { name: "Cookie de chocolate meio amargo", price: 9.0, category: "sobremesa" },
          { name: "Brownie com sorvete", price: 19.0, category: "sobremesa" },
        ],
      },
    ],
    footer: "Wi-Fi no balcão · aceitamos todos os cartões",
  },
];

/** Gabarito no formato de saída da IA (usado como mock, como fallback em cache e na avaliação). */
export function demoMenuAsOutput(menu: DemoMenu): MenuOutput {
  return {
    items: menu.sections.flatMap((s) =>
      s.items.map((it) => ({
        name: it.name,
        description: it.description ?? null,
        category: it.category,
        price_brl: it.price,
        confidence: it.price == null ? ("baixa" as const) : ("alta" as const),
      })),
    ),
    warnings: [],
  };
}

export function findDemoMenu(id: string | null | undefined) {
  return DEMO_MENUS.find((m) => m.id === id) ?? null;
}
