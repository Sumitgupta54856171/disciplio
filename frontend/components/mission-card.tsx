"use client";

import { ArrowRight, CalendarClock, Check, Clock3, Flag, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { OutcomeDialog } from "@/components/outcome-dialog";
import { useLiveData, useToast } from "@/components/providers";
import { Badge, Button } from "@/components/ui";
import type { Mission } from "@/lib/types";
import { cn, formatDate, formatMinutes } from "@/lib/utils";

export function MissionCard({ mission, compact = false }: { mission: Mission; compact?: boolean }) {
  const { mutate, isMutating } = useLiveData();
  const { toast } = useToast();
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const run = async (action: "accept" | "decline") => {
    setPendingAction(action);
    try { await mutate(`/missions/${mission.id}/${action}`); toast(action === "accept" ? "Commitment accepted and confirmed by the API." : "Offer declined. No missed-task penalty applies."); }
    catch (error) { toast(error instanceof Error ? error.message : "The API did not confirm this action.", "error"); }
    finally { setPendingAction(null); }
  };
  const statusTone: "green" | "gold" | "red" | "blue" = mission.status === "COMPLETED" ? "green" : mission.status === "FAILED" || mission.status === "MISSED" ? "gold" : mission.status === "CANCELLED" ? "red" : "blue";
  return <article className={cn("surface-flat mission-card p-4 transition hover:border-primary/30", compact && "p-4")}>
    <div className="flex flex-wrap items-center gap-2"><Badge tone={statusTone}>{mission.status}</Badge><Badge>{mission.source}</Badge><span className="text-xs font-semibold text-muted">{mission.category}</span></div>
    <h3 className="mt-3 text-base font-bold tracking-tight"><Link className="hover:text-primary hover:underline" href={`/app/missions/${mission.id}`}>{mission.title}</Link></h3>
    {!compact && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{mission.description}</p>}
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted"><span className="inline-flex items-center gap-1.5"><Clock3 size={14} />{formatMinutes(mission.plannedMinutes)} · {mission.difficulty}</span><span className="inline-flex items-center gap-1.5"><CalendarClock size={14} />Due {formatDate(mission.dueAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></div>
    <div className={`mt-3 rounded-xl border px-3 py-2 text-xs font-semibold ${mission.rankingEligible ? "border-primary/20 bg-primary/6 text-primary" : "border-line bg-canvas text-muted"}`}>{mission.rankingEligible ? `Ranking eligible${mission.rankingSlot ? ` · slot ${mission.rankingSlot}/5` : " · >60 minutes"}` : `Personal credit only${mission.plannedMinutes === 60 ? " · exactly 60 minutes is not eligible" : mission.plannedMinutes < 60 ? " · 60 minutes or less" : " · source is not ranked"}`}</div>
    <div className="mt-4 flex flex-wrap gap-2">
      <Link href={`/app/missions/${mission.id}`}><Button variant="secondary" size="sm">View <ArrowRight size={15} /></Button></Link>
      {mission.status === "OFFERED" && <><Button size="sm" loading={pendingAction === "accept"} disabled={isMutating && pendingAction !== "accept"} onClick={() => void run("accept")}><Check size={15} /> Accept</Button><Button size="sm" variant="ghost" loading={pendingAction === "decline"} onClick={() => void run("decline")}><X size={15} /> Decline</Button></>}
      {mission.status === "ACCEPTED" && <Button size="sm" variant="outline" onClick={() => setOutcomeOpen(true)}><Flag size={15} /> Report outcome</Button>}
    </div>
    <OutcomeDialog mission={mission} open={outcomeOpen} onClose={() => setOutcomeOpen(false)} />
  </article>;
}
