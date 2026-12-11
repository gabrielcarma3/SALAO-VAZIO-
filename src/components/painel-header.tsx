import Link from "next/link";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KIND_LABEL } from "@/lib/labels";
import type { Restaurant } from "@/lib/restaurants";

const TABS = [
  { href: "/painel", label: "Visão geral" },
  { href: "/painel/caixa", label: "Caixa" },
  { href: "/painel/kit", label: "Kit e QR" },
  { href: "/painel/oferta", label: "Oferta e cardápio" },
];

export function PainelHeader({ r, active }: { r: Restaurant; active: string }) {
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight">{r.name}</h1>
        {r.is_demo && <Badge tone="dark">demo</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted">{KIND_LABEL[r.kind] ?? r.kind} · {r.neighborhood}, {r.city} · {r.seats} lugares</p>
      <nav className="mt-4 flex gap-1 overflow-x-auto border-b border-line" aria-label="Seções do painel">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={`${t.href}?r=${r.id}`}
            className={cn("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold", active === t.href ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
