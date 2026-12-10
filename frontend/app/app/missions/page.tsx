"use client";

import { CalendarDays, Search, ShieldCheck, Target } from "lucide-react";
import { useMemo, useState } from "react";
import { MissionCard } from "@/components/mission-card";
import { useLiveData } from "@/components/providers";
import { ModernSelect } from "@/components/select";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { cn } from "@/lib/utils";

export default function MissionsPage() {
  const { data } = useLiveData();
  const [tab, setTab] = useState<"Offered" | "Today" | "History">("Offered");
  const [category, setCategory] = useState("All"); const [search, setSearch] = useState("");
  const categories = ["All", ...Array.from(new Set(data.missions.map((mission) => mission.category)))];
  const filtered = useMemo(() => data.missions.filter((mission) => {
    const inTab = tab === "Offered" ? mission.status === "OFFERED" : tab === "Today" ? mission.status === "ACCEPTED" : ["COMPLETED", "FAILED", "MISSED", "CANCELLED"].includes(mission.status);
    return inTab && (category === "All" || mission.category === category) && `${mission.title} ${mission.description ?? ""} ${mission.source}`.toLowerCase().includes(search.toLowerCase());
  }), [data.missions, tab, category, search]);
  return <>
    <PageHeader title="Missions" description="Inspect the terms, choose voluntarily, and report the real outcome. Offers carry no commitment until you accept." />
    <Card className="mb-5 border-primary/25 bg-primary/5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center"><ShieldCheck className="shrink-0 text-primary" size={26} /><div className="flex-1"><h2 className="font-bold">{data.stats.rankingSlotsUsed} of {data.stats.rankingSlotsLimit} ranking slots used today</h2><p className="mt-1 text-xs text-muted">Strictly more than 60 minutes is required. Exactly 60 minutes and personal-source tasks do not rank. The server validates the cap, including concurrent requests.</p></div><div className="flex gap-1">{Array.from({ length: 5 }, (_, index) => <span key={index} aria-label={`Slot ${index + 1}: ${index < data.stats.rankingSlotsUsed ? "used" : "available"}`} className={`h-8 w-7 rounded-lg border shadow-[var(--depth-control)] ${index < data.stats.rankingSlotsUsed ? "border-primary bg-primary" : "border-primary/25 bg-surface"}`} />)}</div></div>{data.stats.rankingSlotsUsed >= 5 && <p className="mt-3 text-xs font-semibold text-warning">Daily cap reached. Further ranked acceptance must be rejected by the API; personal tasks remain available.</p>}</Card>
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Mission views">{(["Offered", "Today", "History"] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={cn("min-h-11 rounded-xl border px-4 text-sm font-bold", tab === item ? "border-primary bg-primary text-on-primary" : "border-line bg-surface text-muted")}>{item} <span className="ml-1 opacity-70">{item === "Offered" ? data.missions.filter((m) => m.status === "OFFERED").length : item === "Today" ? data.missions.filter((m) => m.status === "ACCEPTED").length : data.missions.filter((m) => ["COMPLETED", "FAILED", "MISSED", "CANCELLED"].includes(m.status)).length}</span></button>)}</div>
    <div className="mb-5 flex min-w-0 flex-col gap-3 sm:flex-row"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3.5 text-muted" size={17} /><label htmlFor="mission-search" className="sr-only">Search missions</label><input id="mission-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, description, or source" className="min-h-12 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-sm outline-none focus:border-primary" /></div><label className="sr-only" htmlFor="category-filter">Category</label><ModernSelect id="category-filter" value={category} onValueChange={setCategory} options={categories.map((item) => ({ value: item, label: item }))} className="sm:w-auto" /></div>
    <div className="mb-4 flex items-center gap-2 text-xs text-muted"><Badge tone="blue">{tab}</Badge><span>{filtered.length} {filtered.length === 1 ? "mission" : "missions"} · current account records</span></div>
    {filtered.length ? <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{filtered.map((mission) => <MissionCard key={mission.id} mission={mission} />)}</div> : <EmptyState icon={tab === "History" ? <CalendarDays /> : <Target />} title={search || category !== "All" ? "No missions match these filters" : `No ${tab.toLowerCase()} missions`} description={search || category !== "All" ? "Clear the search or choose another category. No activity has been hidden or changed." : tab === "Offered" ? "You have reviewed every current offer. New suggestions can arrive after the next planning cycle." : tab === "Today" ? "You have no accepted commitments. Browse offers when you have realistic capacity." : "Outcome history will appear here after you report an accepted mission."} action={<button className="min-h-11 rounded-xl px-4 text-sm font-bold text-primary" onClick={() => { setSearch(""); setCategory("All"); }}>Clear filters</button>} />}
  </>;
}
