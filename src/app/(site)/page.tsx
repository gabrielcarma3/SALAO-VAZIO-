import { ArrowRight, Camera, ChartNoAxesCombined, QrCode, ShieldCheck, Sparkles, Store, Smartphone, Building2 } from "lucide-react";
import { Card, LinkButton, SectionTitle } from "@/components/ui";
import { Qr } from "@/components/qr";
import { appUrl } from "@/lib/qr";

export default function Home() {
  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 -z-10 h-[520px] bg-gradient-to-b from-brand-50 via-cream/60 to-transparent" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-white px-3 py-1 text-xs font-bold text-brand">
              <Sparkles className="size-3.5" /> Protótipo para o iFood Comer Fora
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
              Todo salão pode virar vitrine do Comer Fora.{" "}
              <span className="text-brand">Em 5 minutos.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">
              O dono tira uma foto do cardápio. A IA sugere uma oferta que <strong>cabe na margem</strong>, escreve o material da mesa e o roteiro do garçom.
              Cada QR mede quem escaneou, ativou e resgatou.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/comecar" size="lg">
                Ativar meu salão <ArrowRight className="size-4" />
              </LinkButton>
              <LinkButton href="/demo" variant="secondary" size="lg">
                Ver a demo da Dona Márcia
              </LinkButton>
            </div>
            <p className="mt-4 text-sm text-muted">Sem cadastro. Use um cardápio de exemplo se não tiver um à mão.</p>
          </div>

          {/* Display de mesa ilustrativo */}
          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-brand/10 blur-2xl" />
            <div className="rotate-[-2deg] rounded-[1.75rem] bg-white p-6 shadow-2xl shadow-brand/10 ring-1 ring-line">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">Comer Fora</span>
                <span className="text-xs font-semibold text-muted">Cantina da Márcia</span>
              </div>
              <p className="mt-5 text-3xl font-extrabold leading-tight tracking-tight">Terça a quinta é dia de 2 por 1</p>
              <p className="mt-2 text-sm text-ink-soft">Pediu um executivo? O segundo é por nossa conta, das 15h às 18h.</p>
              <div className="mt-5 flex items-end gap-4">
                <Qr text={`${appUrl()}/demo`} className="size-32 shrink-0 rounded-xl bg-white p-2 ring-1 ring-line" />
                <div className="pb-1">
                  <p className="text-sm font-bold">Aponte a câmera</p>
                  <p className="text-xs text-muted">e ative em 10 segundos, sem baixar nada.</p>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -right-3 rotate-[3deg] rounded-2xl bg-ink px-4 py-3 text-white shadow-xl">
              <p className="text-[11px] uppercase tracking-wider text-white/60">ao vivo no painel</p>
              <p className="text-sm font-bold">✅ Novo cliente ativou a oferta</p>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEMA */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <SectionTitle
          eyebrow="O problema"
          title="O Comer Fora não tem problema de demanda. Tem problema de vitrine."
          desc="O cliente está sentado no salão com o app no bolso, mas nada na mesa avisa que existe uma oferta para ele."
        />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            { n: "20%", t: "dos restaurantes ativos divulgam o Comer Fora no salão", s: "80% da vitrine física está apagada" },
            { n: "75%", t: "dos 400 mil parceiros operam só com delivery", s: "muitos têm salão e ainda não usam o programa" },
            { n: "2,5 → 5 mi", t: "meta de usuários ativos do Comer Fora até 2028", s: "dobrar exige mais lugares onde usar" },
          ].map((x) => (
            <Card key={x.n} className="p-6">
              <p className="text-4xl font-extrabold tracking-tight text-brand tabular">{x.n}</p>
              <p className="mt-2 font-semibold">{x.t}</p>
              <p className="mt-1 text-sm text-muted">{x.s}</p>
            </Card>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Números fictícios fornecidos no briefing do case.</p>
      </section>

      {/* COMO FUNCIONA */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <SectionTitle eyebrow="Como funciona" title="Do cardápio ao primeiro cliente, sem visita comercial" />
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              { i: Camera, t: "Foto do cardápio", d: "A IA lê os pratos e preços. O dono confere e corrige o que precisar." },
              { i: ShieldCheck, t: "Oferta que cabe na margem", d: "O código calcula a margem de cada opção. A IA escolhe entre as seguras e explica." },
              { i: QrCode, t: "Kit de salão pronto", d: "Display de mesa, adesivo de porta, story e roteiro do garçom, cada um com QR próprio." },
              { i: ChartNoAxesCombined, t: "Cada cliente medido", d: "Escaneou, ativou e resgatou aparecem no painel em tempo real." },
            ].map((s, idx) => (
              <div key={s.t} className="relative rounded-xl2 border border-line p-5">
                <span className="absolute right-4 top-4 text-sm font-extrabold text-brand/30">0{idx + 1}</span>
                <s.i className="size-6 text-brand" />
                <p className="mt-3 font-bold">{s.t}</p>
                <p className="mt-1 text-sm text-muted">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TRÊS PORTAS */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <SectionTitle eyebrow="Experimente" title="Três pontos de vista do mesmo produto" />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <EntryCard icon={Store} title="Sou dono de restaurante" desc="Crie um restaurante do zero com um cardápio de exemplo e chegue ao kit em poucos minutos." href="/comecar" cta="Ativar meu salão" />
          <EntryCard icon={Smartphone} title="Sou o cliente na mesa" desc="Abra o painel da Dona Márcia, escaneie o QR com o celular e veja o seu resgate aparecer ao vivo." href="/demo" cta="Abrir a demo" />
          <EntryCard icon={Building2} title="Sou do time do iFood" desc="Veja a rede: restaurantes ativos, resgates por semana, novos usuários e custo de ativação." href="/ifood" cta="Ver a visão iFood" />
        </div>
      </section>

      {/* GUARDRAILS */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <Card className="grid gap-6 bg-ink p-8 text-white md:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-100">A regra de ouro</p>
            <h3 className="mt-2 text-2xl font-extrabold tracking-tight">A IA escolhe, explica e escreve. Ela nunca calcula dinheiro.</h3>
          </div>
          <ul className="grid gap-3 text-sm text-white/80 sm:grid-cols-2">
            <li>• Margem, desconto e estimativas são calculados por código, com testes.</li>
            <li>• Ofertas abaixo da margem mínima são descartadas antes de chegar à IA.</li>
            <li>• As condições impressas na peça saem do banco, nunca do texto da IA.</li>
            <li>• Toda resposta da IA é validada; se falhar, entra um texto seguro.</li>
          </ul>
        </Card>
      </section>
    </div>
  );
}

function EntryCard({ icon: Icon, title, desc, href, cta }: { icon: typeof Store; title: string; desc: string; href: string; cta: string }) {
  return (
    <Card className="flex flex-col p-6">
      <Icon className="size-7 text-brand" />
      <p className="mt-4 text-lg font-bold">{title}</p>
      <p className="mt-1 flex-1 text-sm text-muted">{desc}</p>
      <LinkButton href={href} variant="secondary" className="mt-5 self-start">
        {cta} <ArrowRight className="size-4" />
      </LinkButton>
    </Card>
  );
}
