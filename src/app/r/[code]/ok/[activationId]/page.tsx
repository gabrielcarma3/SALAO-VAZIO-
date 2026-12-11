import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { getConsumerId } from "@/lib/auth/session";
import { isUuid } from "@/lib/kit";
import { RedeemCode } from "./redeem-code";

export const dynamic = "force-dynamic";

export default async function ActivatedPage({ params }: { params: Promise<{ code: string; activationId: string }> }) {
  const { activationId } = await params;
  const consumerId = await getConsumerId();
  if (!consumerId || !isUuid(activationId)) notFound();
  const [a] = await sql<{ redeem_code: string; expires_at: Date; redeemed_at: Date | null; is_new_to_comer_fora: boolean; first_name: string | null; title: string; name: string }[]>`
    select a.redeem_code, a.expires_at, a.redeemed_at, a.is_new_to_comer_fora, a.first_name, o.title, r.name
    from activations a join offers o on o.id = a.offer_id join restaurants r on r.id = a.restaurant_id
    where a.id = ${activationId} and a.consumer_id = ${consumerId}`;
  if (!a) notFound();
  return (
    <RedeemCode
      activationId={activationId}
      code={a.redeem_code}
      expiresAt={a.expires_at.toISOString()}
      redeemed={Boolean(a.redeemed_at)}
      isNew={a.is_new_to_comer_fora}
      firstName={a.first_name}
      offerTitle={a.title}
      restaurant={a.name}
    />
  );
}
