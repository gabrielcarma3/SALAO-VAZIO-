import "server-only";
import { sql, withDbRetry } from "@/lib/db";
import type { KitCopyOutput } from "@/lib/ai/schemas";

export type PieceBundle = {
  piece: { id: string; kind: string; code: string };
  restaurant: { id: string; name: string; neighborhood: string; city: string; is_demo: boolean };
  offer: { id: string; title: string; conditions: string; days: number[]; start_hour: number; end_hour: number; status: string };
  copy: KitCopyOutput;
};

export function getPieceBundle(where: { id?: string; code?: string }): Promise<PieceBundle | null> {
  return withDbRetry(() => getPieceBundleRaw(where));
}

async function getPieceBundleRaw(where: { id?: string; code?: string }): Promise<PieceBundle | null> {
  const [row] = await sql<{
    piece_id: string; kind: string; code: string;
    r_id: string; r_name: string; neighborhood: string; city: string; is_demo: boolean;
    o_id: string; title: string; conditions: string; days: number[]; start_hour: number; end_hour: number; status: string;
    copy: KitCopyOutput;
  }[]>`
    select p.id as piece_id, p.kind, p.code,
           r.id as r_id, r.name as r_name, r.neighborhood, r.city, r.is_demo,
           o.id as o_id, o.title, o.conditions, o.days, o.start_hour, o.end_hour, o.status,
           k.copy
    from kit_pieces p
    join kits k on k.id = p.kit_id
    join offers o on o.id = k.offer_id
    join restaurants r on r.id = p.restaurant_id
    where ${where.id ? sql`p.id = ${where.id}` : sql`p.code = ${where.code ?? ""}`}
    limit 1`;
  if (!row) return null;
  return {
    piece: { id: row.piece_id, kind: row.kind, code: row.code },
    restaurant: { id: row.r_id, name: row.r_name, neighborhood: row.neighborhood, city: row.city, is_demo: row.is_demo },
    offer: { id: row.o_id, title: row.title, conditions: row.conditions, days: row.days, start_hour: row.start_hour, end_hour: row.end_hour, status: row.status },
    copy: row.copy,
  };
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
