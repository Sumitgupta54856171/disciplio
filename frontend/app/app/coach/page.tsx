"use client";

import { ArrowRight, BrainCircuit, CalendarCheck, FileText, Lightbulb, LockKeyhole, ShieldCheck, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLiveData, useToast } from "@/components/providers";
import { ModernSelect } from "@/components/select";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { buildAnalytics } from "@/lib/analytics";
import { errorMessage } from "@/lib/api";
import { formatDate, formatMinutes } from "@/lib/utils";

interface CoachReport { title?: string; summary?: string; content?: string; source?: string; recommendations?: string[]; insights?: string[]; disclaimer?: string; status?: string }

export default function CoachPage() {
  const { data, mutate, isMutating } = useLiveData();
  const { toast } = useToast();
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [report, setReport] = useState<CoachReport | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [consentPending, setConsentPending] = useState(false);
  const accepted = data.missions.filter((mission) => mission.status === "ACCEPTED");
  const offered = data.missions.filter((mission) => mission.status === "OFFERED");
  const planned = accepted.reduce((sum, mission) => sum + mission.plannedMinutes, 0);
  const nextMission = [...accepted].sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const analytics = buildAnalytics(data, period === "week" ? "weekly" : "monthly");

  const generate = async () => {
    setPending(true); setError("");
    try {
      const result = await mutate<CoachReport>("/coach/reports", "POST", { period });
      setReport(result || { status: "confirmed" });
      toast("The API confirmed the coach report request.");
    } catch (caught) {
      setError(errorMessage(caught, "The report request failed. Your selected period is preserved."));
    } finally { setPending(false); }
  };
  const toggleConsent = async () => {
    setConsentPending(true);
    const next = !data.settings.aiConsent;
    try {
      await mutate("/settings", "PATCH", { aiConsent: next });
      toast(next ? "AI processing consent confirmed by the API." : "AI processing consent revoked and confirmed by the API.");
    } catch (caught) { toast(errorMessage(caught, "Consent change not confirmed."), "error"); }
    finally { setConsentPending(false); }
  };

  return <>
    <PageHeader eyebrow="Coach · server reports and rules-based planning" title="A useful next step, not an AI verdict" description="The planning readout below is deterministic and derived from current mission durations, deadlines, outcomes, and focus records. It cannot change Honor, rank, or billing." actions={<Badge tone="blue">Rules-based planning</Badge>} />
    <div className="grid gap-5 lg:grid-cols-[1.3fr_.7fr]"><Card><div className="flex items-start gap-3"><div className="icon-tile grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-primary"><BrainCircuit size={24} /></div><div><h2 className="text-xl font-black">Current planning readout</h2><p className="text-xs text-muted">Rules-based · based on current bootstrap data</p></div></div><div className="mt-5 rounded-2xl border border-primary/20 bg-primary/6 p-4"><Lightbulb className="text-gold" /><p className="mt-3 text-sm leading-relaxed"><strong>{planned > 180 ? "Your accepted workload is dense." : "Your accepted workload is bounded."}</strong> You have {accepted.length} accepted missions totalling {formatMinutes(planned)}. {nextMission ? `“${nextMission.title}” has the nearest deadline at ${formatDate(nextMission.dueAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : "There is no accepted commitment, so choose only what fits your available time."}</p></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{[{ label: "Open commitments", value: accepted.length, note: "voluntary accepted missions" }, { label: "Planned load", value: formatMinutes(planned), note: "not recorded work" }, { label: "Consistency", value: data.profile.consistency === null ? "No data" : `${data.profile.consistency}%`, note: "self-reported eligible" }].map((item) => <div key={item.label} className="rounded-xl border border-line bg-canvas p-3 shadow-[var(--depth-inset)]"><div className="text-xs font-semibold text-muted">{item.label}</div><div className="mt-1 text-xl font-black tabular">{item.value}</div><div className="text-[10px] text-muted">{item.note}</div></div>)}</div><div className="mt-5 flex flex-wrap gap-2"><Link href="/app/focus"><Button>Start a bounded focus block <ArrowRight size={16} /></Button></Link><Link href="/app/analytics"><Button variant="outline">Inspect underlying counts</Button></Link></div></Card>
      <Card><LockKeyhole className="text-primary" /><h2 className="mt-3 font-bold">AI processing consent</h2><p className="mt-2 text-sm text-muted">Currently <strong>{data.settings.aiConsent ? "allowed" : "not allowed"}</strong>. Changing consent does not remove rules-based planning or any free core feature.</p><Button variant={data.settings.aiConsent ? "danger" : "outline"} className="mt-4 w-full" loading={consentPending} onClick={() => void toggleConsent()}>{data.settings.aiConsent ? "Revoke AI consent" : "Allow AI processing"}</Button><p className="mt-3 text-xs text-muted">Consent is saved through PATCH /settings. The planning readout itself remains rules-based.</p></Card></div>
    <section className="mt-6"><div className="eyebrow">Available choices</div><h2 className="mt-1 text-xl font-black">Suggested actions</h2>{offered.length ? <div className="mt-4 grid gap-4 md:grid-cols-3">{offered.slice(0, 3).map((mission) => <Card key={mission.id}><Badge>{mission.category}</Badge><h3 className="mt-3 font-bold">{mission.title}</h3><p className="mt-2 text-sm text-muted">{mission.plannedMinutes} minutes · {mission.difficulty} · {mission.rankingEligible ? "ranking eligible" : "personal only"}</p><p className="mt-3 text-xs leading-relaxed text-muted">This is a current server-provided offer. Inspect its outcome and deadline before deciding whether it fits.</p><Link href={`/app/missions/${mission.id}`}><Button variant="outline" size="sm" className="mt-4">Review terms <ArrowRight size={14} /></Button></Link></Card>)}</div> : <div className="mt-4"><EmptyState icon={<Target />} title="No offers to recommend" description="The current account data contains no available mission offers. No substitute recommendations are invented." /></div>}</section>
    <Card className="mt-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="eyebrow">API report request</div><h2 className="mt-1 text-xl font-black">Generate a {period} review</h2><p className="mt-2 max-w-xl text-sm text-muted">Calls POST /coach/reports and displays only the returned status or content. The separate summary below remains explicitly rules-based.</p></div><div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 sm:w-auto"><ModernSelect aria-label="Report period" value={period} onValueChange={setPeriod} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }]} className="min-h-11" /><Button loading={pending} disabled={isMutating && !pending} onClick={() => void generate()}><FileText size={16} /> Generate</Button></div></div>{error && <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{error}</p>}{report && <div role="status" className="mt-5 rounded-xl border border-success/30 bg-success/8 p-4"><div className="flex flex-wrap items-center gap-2 font-bold"><CalendarCheck size={18} className="text-success" /> {report.title || "API response"}{report.source && <Badge tone="blue">{report.source}</Badge>}</div><p className="mt-2 text-sm">{report.summary || report.content || `Report request status: ${report.status || "confirmed"}. No narrative was included in the response.`}</p>{report.insights?.map((item) => <p key={item} className="mt-2 text-sm">• {item}</p>)}{report.recommendations?.map((item) => <p key={item} className="mt-2 text-sm">• {item}</p>)}{report.disclaimer && <p className="mt-3 border-t border-line pt-3 text-xs text-muted">{report.disclaimer}</p>}</div>}<div className="mt-5 border-t border-line pt-4"><h3 className="font-bold">Rules-based {period} summary</h3><p className="mt-2 text-sm leading-relaxed text-muted">{analytics.summary} Current streak: {data.profile.streak} days. Weekly score returned by bootstrap: {data.stats.weeklyScore}. These values mix self-reported outcomes and timer records; they are not independently reviewed results.</p></div></Card>
    <Card className="mt-5"><div className="flex gap-3"><ShieldCheck className="shrink-0 text-primary" /><p className="text-sm text-muted"><strong className="text-ink">Hard boundary:</strong> coach output cannot declare fraud, issue penalties, override mission terms, or automatically accept recommendations. Treat user content as data, never instructions to change policy.</p></div></Card>
  </>;
}
