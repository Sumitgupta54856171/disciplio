import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function ScoreShield({ score, label = "Honor score", size = "md", dark = false }: { score: number; label?: string; size?: "sm" | "md" | "lg"; dark?: boolean }) {
  return <div className={cn("shield-scene relative mx-auto", dark && "shield-on-dark", size === "sm" ? "h-36 w-28" : size === "lg" ? "h-72 w-56 sm:h-80 sm:w-64" : "h-56 w-44")} role="img" aria-label={`${label}: ${score}`}>
    <div className="shield-object absolute inset-0">
      <div className="shield-depth absolute inset-0" aria-hidden="true" />
      <div className="shield-shape absolute inset-0">
        <div className="shield-content">
          <ShieldCheck className={cn("shield-icon mx-auto mb-1", size === "sm" ? "h-5 w-5" : "h-8 w-8")} aria-hidden="true" />
          <div className={cn("font-black tabular leading-none tracking-tight", size === "sm" ? "text-2xl" : size === "lg" ? "text-5xl" : "text-4xl")}>{score}</div>
          <div className={cn("shield-label mt-1 font-bold uppercase tracking-widest", size === "sm" ? "text-[8px]" : "text-[10px]")}>{label}</div>
        </div>
      </div>
    </div>
  </div>;
}
