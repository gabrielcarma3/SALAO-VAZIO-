export const PIECE_LABEL: Record<string, string> = {
  display_mesa: "Display de mesa",
  adesivo_porta: "Adesivo de porta",
  story_instagram: "Story do Instagram",
  roteiro_garcom: "Roteiro do garçom",
};

export const KIND_LABEL: Record<string, string> = {
  executivo: "Comida executiva",
  pizzaria: "Pizzaria",
  japones: "Japonês",
  bar: "Bar e boteco",
  hamburgueria: "Hamburgueria",
  cafe: "Café e padaria",
  vegetariano: "Vegetariano",
  outro: "Outro",
};

export const TONE_LABEL: Record<string, string> = {
  acolhedor: "Acolhedor",
  jovem: "Jovem",
  sofisticado: "Sofisticado",
  divertido: "Divertido",
};

export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits).replace(".", ",")}%`;
export const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const num = (n: number, digits = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
