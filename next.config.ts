import type { NextConfig } from "next";

// Cache Components desligado de propósito: quase todo o app é dinâmico (cookies, banco ao vivo,
// painel com polling). O modelo anterior de cache é mais simples de raciocinar e de manter. Ver CLAUDE.md.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["postgres"],
};

export default nextConfig;
