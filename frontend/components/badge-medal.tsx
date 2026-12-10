import { LockKeyhole, Medal, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

export function BadgeMedal({ name, rank, unlocked = true, size = "md", achievement = false }: { name: string; rank?: number; unlocked?: boolean; size?: "sm" | "md" | "lg"; achievement?: boolean }) {
  return <div role="img" aria-label={`${name}${rank !== undefined ? `, rank ${rank}` : ""}${unlocked ? "" : ", locked"}`} className={cn("medal relative grid shrink-0 place-items-center rounded-[30%]", !unlocked && "locked", size === "sm" ? "h-12 w-12" : size === "lg" ? "h-24 w-24" : "h-16 w-16")}>
    <div className="absolute inset-[5px] rounded-[28%] border border-white/45" aria-hidden="true" />
    <span className="medal-face relative z-1 grid place-items-center">{unlocked ? (achievement ? <Medal size={size === "lg" ? 34 : 23} /> : <Shield size={size === "lg" ? 36 : 24} />) : <LockKeyhole size={size === "lg" ? 30 : 21} />}</span>
    {rank !== undefined && <span className={cn("medal-face absolute bottom-1 z-2 font-black tabular", size === "lg" ? "text-sm" : "text-[10px]")}>{rank}</span>}
  </div>;
}
