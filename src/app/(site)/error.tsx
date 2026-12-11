"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@/components/ui";

// Se algo falhar ao carregar, tenta de novo sozinho uma vez; depois oferece o botão.
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const tried = useRef(false);
  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    const t = setTimeout(() => {
      router.refresh();
      reset();
    }, 800);
    return () => clearTimeout(t);
  }, [reset, router]);
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <Card className="p-8 text-center">
        <p className="text-xl font-extrabold">Ops, a página demorou para responder</p>
        <p className="mt-2 text-sm text-muted">Já estamos tentando de novo. Se não carregar, clique abaixo.</p>
        <Button
          className="mt-5"
          onClick={() => {
            router.refresh();
            reset();
          }}
        >
          Tentar de novo
        </Button>
      </Card>
    </div>
  );
}
