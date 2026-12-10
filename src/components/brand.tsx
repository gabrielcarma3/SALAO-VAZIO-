import Link from "next/link";

export function LogoMark({ size = 32 }: { size?: number }) {
  // Marca própria do protótipo (não é o logotipo do iFood): uma mesa vista de cima com um QR.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#EA1D2C" />
      <circle cx="16" cy="16" r="9.5" fill="#fff" />
      <rect x="11.5" y="11.5" width="4" height="4" rx="1" fill="#EA1D2C" />
      <rect x="16.5" y="11.5" width="4" height="4" rx="1" fill="#1D1D1F" />
      <rect x="11.5" y="16.5" width="4" height="4" rx="1" fill="#1D1D1F" />
      <rect x="16.5" y="16.5" width="4" height="4" rx="1" fill="#EA1D2C" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-extrabold tracking-tight text-lg">
      <LogoMark />
      <span>
        Salão Ativo
        <span className="ml-2 hidden sm:inline text-xs font-semibold text-muted align-middle">para o Comer Fora</span>
      </span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/demo" className="rounded-full px-3 py-2 text-ink-soft hover:bg-black/5">Demo</Link>
          <Link href="/ifood" className="rounded-full px-3 py-2 text-ink-soft hover:bg-black/5">Visão iFood</Link>
          <Link href="/processo" className="hidden md:inline rounded-full px-3 py-2 text-ink-soft hover:bg-black/5">Como foi feito</Link>
          <Link href="/comecar" className="ml-1 rounded-full bg-brand px-4 py-2 text-white hover:bg-brand-600">Ativar meu salão</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print mt-auto border-t border-line bg-white/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          <strong className="text-ink-soft">Protótipo de case para processo seletivo</strong> · não oficial · sem vínculo com o iFood · todos os dados são fictícios.
        </p>
        <p>
          <Link href="/processo" className="underline underline-offset-2 hover:text-ink">Como foi construído</Link>
          {" · "}
          <Link href="/admin" className="underline underline-offset-2 hover:text-ink">Admin</Link>
        </p>
      </div>
    </footer>
  );
}
