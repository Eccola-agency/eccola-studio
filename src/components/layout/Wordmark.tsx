import { cn } from "@/lib/utils";

/** Marca tipográfica provisional. Se sustituye automáticamente por el logo cargado en Identidad corporativa. */
export function Wordmark({ className, light, logoUrl, name = "eccola" }: { className?: string; light?: boolean; logoUrl?: string | null; name?: string }) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt={name} className={cn("h-7 w-auto max-w-[150px] object-contain object-left", className)} />;
  }
  return (
    <span className={cn("display inline-flex items-baseline text-[1.6rem] font-medium lowercase leading-none", light ? "text-crema" : "text-navy", className)}>
      {name.toLowerCase()}<span className="text-rosa">.</span>
    </span>
  );
}
