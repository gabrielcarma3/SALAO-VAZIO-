import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Salão Ativo · protótipo para o iFood Comer Fora", template: "%s · Salão Ativo" },
  description:
    "Transforme qualquer restaurante em ponto de ativação do Comer Fora em 5 minutos: oferta segura, kit de salão gerado por IA e cada cliente medido. Protótipo de case, dados fictícios.",
};

export const viewport: Viewport = { themeColor: "#EA1D2C" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full">
      <body className="min-h-full flex flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
