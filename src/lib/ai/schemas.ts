import { z } from "zod";

// Formatos de saída FIXOS no código. O /admin edita instruções, nunca o formato.
export const CATEGORIES = ["entrada", "principal", "executivo", "pizza", "lanche", "sobremesa", "bebida", "outro"] as const;

export const menuItemSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(160).nullable(),
  category: z.enum(CATEGORIES),
  price_brl: z.number().min(0).max(2000).nullable(),
  confidence: z.enum(["alta", "media", "baixa"]),
});

export const menuSchema = z.object({
  items: z.array(menuItemSchema).max(80),
  warnings: z.array(z.string().max(160)).max(5),
});
export type MenuOutput = z.infer<typeof menuSchema>;

export const offerChoiceSchema = z.object({
  chosen_id: z.string().min(1),
  rationale: z.string().min(40).max(420),
  owner_tip: z.string().max(160),
});
export type OfferChoiceOutput = z.infer<typeof offerChoiceSchema>;

export const kitCopySchema = z.object({
  headline: z.string().min(3).max(40),
  subheadline: z.string().max(90),
  cta: z.string().min(2).max(28),
  door_text: z.string().max(60),
  waiter_script: z.string().min(20).max(400),
  instagram_caption: z.string().max(300),
  hashtags: z.array(z.string().max(30)).max(5),
});
export type KitCopyOutput = z.infer<typeof kitCopySchema>;

export const insightSchema = z.object({
  title: z.string().max(60),
  insight: z.string().max(260),
  action: z.string().max(140),
  metric_used: z.string().max(60),
});
export type InsightOutput = z.infer<typeof insightSchema>;

export const PROMPT_KEYS = ["menu_extraction", "offer_choice", "kit_copy", "weekly_insight"] as const;
export type PromptKey = (typeof PROMPT_KEYS)[number];

export const SCHEMAS = {
  menu_extraction: menuSchema,
  offer_choice: offerChoiceSchema,
  kit_copy: kitCopySchema,
  weekly_insight: insightSchema,
} as const;

export const PROMPT_LABELS: Record<PromptKey, string> = {
  menu_extraction: "Leitura do cardápio (visão)",
  offer_choice: "Escolha e explicação da oferta",
  kit_copy: "Textos do kit de salão",
  weekly_insight: "Insight semanal do painel",
};
