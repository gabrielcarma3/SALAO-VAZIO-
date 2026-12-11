import { LogoMark } from "@/components/brand";

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="flex items-center justify-between bg-brand px-4 py-3 text-white">
        <span className="text-[15px] font-extrabold tracking-tight">Comer Fora</span>
        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">simulação do app</span>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10 pt-5">{children}</main>
      <footer className="flex items-center justify-center gap-2 px-4 pb-6 text-[11px] text-muted">
        <LogoMark size={14} /> Salão Ativo · protótipo de case, não oficial · dados fictícios
      </footer>
    </div>
  );
}
