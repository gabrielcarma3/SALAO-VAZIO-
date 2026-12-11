"use server";
import { sql } from "@/lib/db";
import { getConsumerId, setConsumerId } from "@/lib/auth/session";
import { allow, allowIp, clientFingerprint } from "@/lib/ratelimit";
import { getPieceBundle } from "@/lib/kit";
import { redeemCode } from "@/lib/codes";
import { getSettings } from "@/lib/settings";
import { offerIsLiveNow } from "@/lib/restaurants";

/** Registra o escaneamento (chamado pelo navegador: robôs de pré-visualização de link não contam). */
export async function recordScanAction(code: string) {
  if (!/^[A-Z0-9]{8}$/.test(code)) return;
  const { visitorHash } = await clientFingerprint();
  if (!(await allowIp("scan", 120, 60))) return;
  const b = await getPieceBundle({ code });
  if (!b) return;
  // um escaneamento por visitante por peça a cada 5 minutos (evita inflar com recarregamentos)
  if (!(await allow(`scan:${b.piece.id}:${visitorHash}`, 1, 300))) return;
  await sql`insert into scans (piece_id, restaurant_id, visitor_hash) values (${b.piece.id}, ${b.restaurant.id}, ${visitorHash})`;
}

async function activeOfferFor(restaurantId: string) {
  const [o] = await sql<{ id: string; days: number[]; start_hour: number; end_hour: number }[]>`
    select id, days, start_hour, end_hour from offers where restaurant_id = ${restaurantId} and status = 'ativa' limit 1`;
  return o ?? null;
}

export async function activateAction(code: string, input: { name?: string; consent?: boolean }): Promise<{ ok: true; activationId: string } | { ok: false; error: string }> {
  if (!/^[A-Z0-9]{8}$/.test(code)) return { ok: false, error: "QR inválido." };
  if (!(await allowIp("activate", 60, 600))) return { ok: false, error: "Muitas ativações seguidas. Espere alguns minutos." };
  const b = await getPieceBundle({ code });
  if (!b) return { ok: false, error: "Este QR não existe mais." };
  const offer = b.offer.status === "ativa" ? b.offer : await activeOfferFor(b.restaurant.id);
  if (!offer) return { ok: false, error: "Esta oferta foi encerrada pelo restaurante." };
  if (!b.restaurant.is_demo && !offerIsLiveNow(offer)) return { ok: false, error: "A oferta ainda não está valendo neste horário." };

  const settings = await getSettings();
  let consumerId = await getConsumerId();
  if (consumerId) {
    const [exists] = await sql`select 1 from consumers where id = ${consumerId}`;
    if (!exists) consumerId = null;
  }
  const displayName = input.name?.trim().slice(0, 30) || null;
  if (!consumerId) {
    const [c] = await sql<{ id: string }[]>`insert into consumers (display_name) values (${displayName}) returning id`;
    consumerId = c.id;
    await setConsumerId(consumerId);
  }

  // reaproveita uma ativação ainda válida neste restaurante
  const [existing] = await sql<{ id: string }[]>`
    select id from activations where consumer_id = ${consumerId} and restaurant_id = ${b.restaurant.id}
      and redeemed_at is null and expires_at > now() order by created_at desc limit 1`;
  if (existing) return { ok: true, activationId: existing.id };

  const [{ prior }] = await sql<{ prior: number }[]>`select count(*)::int as prior from activations where consumer_id = ${consumerId} and redeemed_at is not null`;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [a] = await sql<{ id: string }[]>`
        insert into activations (piece_id, restaurant_id, offer_id, consumer_id, is_new_to_comer_fora, redeem_code, first_name, consent_contact, expires_at)
        values (${b.piece.id}, ${b.restaurant.id}, ${offer.id}, ${consumerId}, ${prior === 0}, ${redeemCode()}, ${displayName},
                ${Boolean(input.consent)}, now() + make_interval(mins => ${settings.code_ttl_minutes}))
        returning id`;
      return { ok: true, activationId: a.id };
    } catch (e) {
      if (!(e instanceof Error && /activations_active_code/.test(e.message))) throw e;
    }
  }
  return { ok: false, error: "Não foi possível gerar o código. Tente de novo." };
}

export async function activationStatusAction(activationId: string) {
  const consumerId = await getConsumerId();
  if (!consumerId) return null;
  const [a] = await sql<{ redeemed_at: Date | null; expires_at: Date }[]>`
    select redeemed_at, expires_at from activations where id = ${activationId} and consumer_id = ${consumerId}`;
  if (!a) return null;
  return { redeemed: Boolean(a.redeemed_at), expiresAt: a.expires_at.toISOString() };
}
