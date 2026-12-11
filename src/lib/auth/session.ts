import "server-only";
import { cookies } from "next/headers";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

// Cookies httpOnly assinados com HMAC-SHA256. Sem biblioteca extra: fácil de auditar.
function secret() {
  const s = env("SESSION_SECRET");
  if (!s || s.length < 16) {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET ausente ou curto");
    return "dev-secret-dev-secret-dev-secret";
  }
  return s;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function seal(data: unknown): string {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function unseal<T>(value: string | undefined): T | null {
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()) as T;
  } catch {
    return null;
  }
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");

const base = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

// ---- Dono de restaurante -------------------------------------------------
type OwnerCookie = { r: { id: string; t: string }[] };
const OWNER = "sa_owner";

export async function getOwnerGrants(): Promise<OwnerCookie["r"]> {
  const jar = await cookies();
  return unseal<OwnerCookie>(jar.get(OWNER)?.value)?.r ?? [];
}

export async function addOwnerGrant(restaurantId: string, token: string) {
  const jar = await cookies();
  const current = (await getOwnerGrants()).filter((g) => g.id !== restaurantId);
  const next: OwnerCookie = { r: [{ id: restaurantId, t: token }, ...current].slice(0, 10) };
  jar.set(OWNER, seal(next), { ...base, maxAge: 60 * 60 * 24 * 30 });
}

// ---- Consumidor (conta iFood simulada) -----------------------------------
const CONSUMER = "sa_consumer";
export async function getConsumerId(): Promise<string | null> {
  const jar = await cookies();
  return unseal<{ c: string }>(jar.get(CONSUMER)?.value)?.c ?? null;
}
export async function setConsumerId(id: string) {
  const jar = await cookies();
  jar.set(CONSUMER, seal({ c: id }), { ...base, maxAge: 60 * 60 * 24 * 180 });
}

// ---- Admin -----------------------------------------------------------------
const ADMIN = "sa_admin";
export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  const v = unseal<{ exp: number }>(jar.get(ADMIN)?.value);
  return Boolean(v && v.exp > Date.now());
}
export async function grantAdmin() {
  const jar = await cookies();
  jar.set(ADMIN, seal({ exp: Date.now() + 8 * 3600_000 }), { ...base, maxAge: 8 * 3600 });
}
export function checkPasscode(input: string) {
  const expected = env("ADMIN_PASSCODE");
  if (!expected) return false;
  const a = Buffer.from(sha256(input.trim()));
  const b = Buffer.from(sha256(expected));
  return timingSafeEqual(a, b);
}
