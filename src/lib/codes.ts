import { randomInt } from "node:crypto";

// Alfabeto sem caracteres ambíguos (sem O/0, I/1/L).
export const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function randomCode(length: number, rand: (max: number) => number = randomInt) {
  let s = "";
  for (let i = 0; i < length; i++) s += ALPHABET[rand(ALPHABET.length)];
  return s;
}

export const pieceCode = () => randomCode(8);
export const redeemCode = () => randomCode(6);

export function normalizeRedeemCode(input: string) {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
}
