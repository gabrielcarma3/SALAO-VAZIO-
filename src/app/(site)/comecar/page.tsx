import type { Metadata } from "next";
import { Wizard } from "./wizard";

export const metadata: Metadata = { title: "Ativar meu salão" };

export default function ComecarPage() {
  return <Wizard />;
}
