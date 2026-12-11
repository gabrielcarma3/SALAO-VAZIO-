import "server-only";
import { restaurantFeed, restaurantMetrics } from "@/lib/metrics";

export async function painelSnapshot(restaurantId: string) {
  const [metrics, feed] = await Promise.all([restaurantMetrics(restaurantId), restaurantFeed(restaurantId, 15)]);
  return { metrics, feed, at: new Date().toISOString() };
}
export type PainelSnapshot = Awaited<ReturnType<typeof painelSnapshot>>;
