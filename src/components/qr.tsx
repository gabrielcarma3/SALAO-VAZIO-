import { qrSvg } from "@/lib/qr";
import { cn } from "@/lib/cn";

export async function Qr({ text, className, dark }: { text: string; className?: string; dark?: string }) {
  const svg = await qrSvg(text, { dark });
  return <div className={cn("[&>svg]:h-full [&>svg]:w-full", className)} dangerouslySetInnerHTML={{ __html: svg }} aria-label="QR code" role="img" />;
}
