import { useId } from "react";
import { cn } from "@/lib/utils";

export function ProgressRing({ value, label, sublabel, size = "lg" }: { value: number; label: string; sublabel?: string; size?: "md" | "lg" }) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 88;
  const circumference = 2 * Math.PI * radius;
  const id = useId().replace(/:/g, "");
  const progressGradient = `${id}-progress`;
  const faceGradient = `${id}-face`;
  return <div className={cn("ring-shadow relative mx-auto", size === "lg" ? "h-56 w-56 sm:h-64 sm:w-64" : "h-44 w-44")} role="img" aria-label={`${label}${sublabel ? `, ${sublabel}` : ""}. ${Math.round(clamped)} percent elapsed`}>
    <div className="progress-ring-object absolute inset-0">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={progressGradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#A69AFF" />
            <stop offset=".48" stopColor="#6A5CF5" />
            <stop offset="1" stopColor="#A69AFF" />
          </linearGradient>
          <radialGradient id={faceGradient} cx="35%" cy="25%" r="85%">
            <stop offset="0" stopColor="var(--raised)" />
            <stop offset="1" stopColor="var(--surface)" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="97" fill="none" stroke="var(--gold)" strokeOpacity=".28" strokeWidth="2" />
        <circle cx="100" cy="100" r={radius} fill="none" stroke="var(--line)" strokeWidth="13" />
        <circle cx="100" cy="100" r={radius} fill="none" stroke="var(--raised)" strokeOpacity=".65" strokeWidth="2" />
        <circle cx="100" cy="100" r={radius} fill="none" stroke={`url(#${progressGradient})`} strokeWidth="12" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - clamped / 100)} className="transition-[stroke-dashoffset] duration-300" />
        <circle cx="100" cy="100" r="75" fill={`url(#${faceGradient})`} stroke="var(--gold)" strokeOpacity=".35" strokeWidth="2" />
        <circle cx="100" cy="100" r="69" fill="none" stroke="var(--raised)" strokeOpacity=".8" strokeWidth="1" />
      </svg>
    </div>
    <div className="progress-ring-value absolute inset-0 grid place-content-center text-center"><span className={cn("font-black tabular tracking-tight", size === "lg" ? "text-4xl" : "text-2xl")}>{label}</span>{sublabel && <span className="mt-1 text-xs font-semibold text-muted">{sublabel}</span>}</div>
  </div>;
}
