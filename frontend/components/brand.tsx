import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Brand({ inverse = false, compact = false, href = "/" }: { inverse?: boolean; compact?: boolean; href?: string }) {
  return <Link href={href} className={cn("inline-flex min-h-11 items-center gap-2.5 font-extrabold tracking-tight", inverse ? "text-[#F1F2F8]" : "text-ink")} aria-label="Honora home"><span className={cn("brand-mark relative grid h-9 w-9 place-items-center rounded-xl", inverse && "border-gold/40 text-[#F1F2F8]")}><ShieldCheck className="relative z-1" size={21} strokeWidth={2.2} /></span>{!compact && <span className="text-xl">Honora</span>}</Link>;
}
