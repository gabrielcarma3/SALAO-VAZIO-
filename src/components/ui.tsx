import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "dark";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-600 shadow-sm shadow-brand/20",
  secondary: "bg-white text-ink border border-line hover:border-ink/20",
  ghost: "text-ink-soft hover:bg-black/5",
  dark: "bg-ink text-white hover:bg-black",
};
const SIZES = { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-[15px]", lg: "h-13 px-6 text-base" };

export function buttonClass(variant: Variant = "primary", size: keyof typeof SIZES = "md", extra?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}

export function Button({ variant = "primary", size = "md", className, ...p }: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return <button className={buttonClass(variant, size, className)} {...p} />;
}

export function LinkButton({ variant = "primary", size = "md", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return <Link className={buttonClass(variant, size, className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-xl2 bg-white border border-line shadow-card", className)} {...p} />;
}

export function Badge({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: "neutral" | "brand" | "ok" | "warn" | "dark" }) {
  const tones = {
    neutral: "bg-black/5 text-ink-soft",
    brand: "bg-brand-50 text-brand-700",
    ok: "bg-ok-50 text-ok",
    warn: "bg-warn-50 text-warn",
    dark: "bg-ink text-white",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone], className)} {...p} />;
}

export function Label({ children, hint, htmlFor }: { children: ReactNode; hint?: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="text-sm font-semibold text-ink">{children}</span>
      {hint && <span className="block text-xs text-muted mt-0.5">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full h-11 rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10 placeholder:text-muted/70";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={cn(inputClass, p.className)} />;
}

export function SectionTitle({ eyebrow, title, desc }: { eyebrow?: string; title: ReactNode; desc?: ReactNode }) {
  return (
    <div>
      {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">{eyebrow}</p>}
      <h2 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight">{title}</h2>
      {desc && <p className="mt-2 text-muted max-w-2xl">{desc}</p>}
    </div>
  );
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <Card className={cn("p-5", accent && "ring-2 ring-brand/15 border-brand/30")}>
      <p className="text-sm text-muted font-medium">{label}</p>
      <p className={cn("mt-1 text-3xl font-extrabold tabular tracking-tight", accent && "text-brand")}>{value}</p>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </Card>
  );
}

export function Delta({ cur, prev, suffix = "" }: { cur: number; prev: number; suffix?: string }) {
  if (!prev) return <span className="text-muted">sem base anterior</span>;
  const pct = ((cur - prev) / prev) * 100;
  const up = pct >= 0;
  return (
    <span className={up ? "text-ok font-semibold" : "text-brand-700 font-semibold"}>
      {up ? "▲" : "▼"} {Math.abs(pct).toFixed(0)}%{suffix} <span className="text-muted font-normal">vs. 7 dias antes</span>
    </span>
  );
}
