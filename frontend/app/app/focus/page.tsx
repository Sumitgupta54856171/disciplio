"use client";

import { Clock3, Coffee, History, Pause, Play, RotateCcw, Square, TimerReset } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ProgressRing } from "@/components/progress-ring";
import { useLiveData, useToast } from "@/components/providers";
import { ModernSelect } from "@/components/select";
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from "@/components/ui";
import type { FocusSession } from "@/lib/types";
import { formatDate, formatMinutes } from "@/lib/utils";

interface TimerState { session: FocusSession; baseActiveSeconds: number; runningSince: string | null }
const STORAGE_KEY = "honora-active-focus-v1";
const clock = (seconds: number) => `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export default function FocusPage() {
  const { data, mutate, isMutating } = useLiveData(); const { toast } = useToast();
  const [selectedMission, setSelectedMission] = useState(""); const [preset, setPreset] = useState(50); const [custom, setCustom] = useState(50);
  const [timer, setTimer] = useState<TimerState | null>(null); const [now, setNow] = useState(Date.now()); const [pending, setPending] = useState(false); const [error, setError] = useState(""); const [finishOpen, setFinishOpen] = useState(false); const [recovered, setRecovered] = useState(false);
  const plannedMinutes = preset === -1 ? custom : preset;
  useEffect(() => {
    try { const raw = window.localStorage.getItem(STORAGE_KEY); if (raw) { const saved = JSON.parse(raw) as TimerState; if (saved.session?.id && saved.session.status !== "COMPLETED") { setTimer(saved); setRecovered(true); } } } catch { window.localStorage.removeItem(STORAGE_KEY); }
  }, []);
  useEffect(() => { if (timer) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timer)); else window.localStorage.removeItem(STORAGE_KEY); }, [timer]);
  useEffect(() => { if (timer?.session.status !== "ACTIVE") return; const interval = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(interval); }, [timer?.session.status]);
  const activeSeconds = timer ? Math.min(timer.session.plannedMinutes * 60, timer.baseActiveSeconds + (timer.session.status === "ACTIVE" && timer.runningSince ? Math.max(0, Math.floor((now - new Date(timer.runningSince).getTime()) / 1000)) : 0)) : 0;
  const totalSeconds = timer ? timer.session.plannedMinutes * 60 : plannedMinutes * 60;
  const elapsed = Math.min(activeSeconds, totalSeconds); const remaining = Math.max(0, totalSeconds - elapsed); const progress = totalSeconds ? elapsed / totalSeconds * 100 : 0;
  const currentMission = data.missions.find((mission) => mission.id === timer?.session.missionId);

  const start = async () => {
    if (!Number.isFinite(plannedMinutes) || plannedMinutes < 1 || plannedMinutes > 240) { setError("Choose a custom duration between 1 and 240 minutes."); return; }
    setPending(true); setError("");
    try {
      const session = await mutate<FocusSession>("/focus/sessions", "POST", { missionId: selectedMission || undefined, plannedMinutes });
      if (!session?.id) throw new Error("The API response did not include a focus session. The timer was not started locally.");
      setTimer({ session, baseActiveSeconds: session.activeSeconds, runningSince: session.status === "ACTIVE" ? session.startedAt : null }); setNow(Date.now());
      toast("Focus session started and confirmed by the API. Timer data is not proof of work.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "The session was not confirmed."); } finally { setPending(false); }
  };
  const control = async (action: "PAUSE" | "RESUME" | "FINISH") => {
    if (!timer) return; setPending(true); setError("");
    try {
      const result = await mutate<FocusSession>(`/focus/sessions/${timer.session.id}`, "PATCH", { action });
      if (action === "FINISH") {
        setTimer(null); setFinishOpen(false); toast(`Focus session finished with ${formatMinutes(Math.floor(elapsed / 60))} recorded active time. This does not report mission completion.`);
      } else if (action === "PAUSE") {
        setTimer({ session: { ...timer.session, ...(result?.id ? result : {}), status: "PAUSED" }, baseActiveSeconds: elapsed, runningSince: null }); toast("Timer paused. Paused time is not counted as active work.", "info");
      } else {
        const resumedAt = new Date().toISOString(); setNow(Date.now()); setTimer({ session: { ...timer.session, ...(result?.id ? result : {}), status: "ACTIVE" }, baseActiveSeconds: elapsed, runningSince: resumedAt }); toast("Timer resumed.");
      }
    } catch (caught) { const message = caught instanceof Error ? caught.message : "Timer change not confirmed."; setError(message); toast(message, "error"); } finally { setPending(false); }
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.code === "Space" && timer && !pending && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLSelectElement) && !(event.target instanceof HTMLTextAreaElement) && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); void control(timer.session.status === "ACTIVE" ? "PAUSE" : "RESUME"); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [timer, pending, elapsed]);
  const history = useMemo(() => data.focusSessions.filter((session) => session.status === "COMPLETED").slice(0, 8), [data.focusSessions]);
  return <>
    <PageHeader title="Focus studio" description="A recoverable timer for deliberate work—not a surveillance tool or proof of completion. Spacebar pauses or resumes an active session." actions={recovered ? <Badge tone="gold"><RotateCcw size={13} /> Recovered locally</Badge> : undefined} />
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]"><Card className="focus-scene overflow-hidden"><div className="mb-5 text-center"><Badge tone={timer?.session.status === "ACTIVE" ? "green" : timer?.session.status === "PAUSED" ? "gold" : "neutral"}>{timer ? timer.session.status : "READY"}</Badge><p className="mt-2 text-sm text-muted">{currentMission ? currentMission.title : timer ? "Personal focus session" : "Choose a feasible block and optional mission"}</p></div><ProgressRing value={progress} label={clock(timer ? remaining : totalSeconds)} sublabel={timer ? `${clock(elapsed)} active · ${formatMinutes(timer.session.plannedMinutes)} planned` : "remaining"} /><div className="sr-only" role="timer" aria-live="off">{clock(remaining)} remaining, {clock(elapsed)} elapsed</div><p aria-live="polite" className="mt-3 min-h-5 text-center text-sm text-muted">{timer?.session.status === "ACTIVE" ? "Timer running" : timer?.session.status === "PAUSED" ? "Paused; no paused time is added" : "Ready when you are"}</p>
      {!timer ? <div className="mx-auto mt-5 max-w-lg"><div className="grid grid-cols-2 gap-2 min-[390px]:grid-cols-4" role="group" aria-label="Focus duration">{[25, 50, 90, -1].map((minutes) => <button key={minutes} aria-pressed={preset === minutes} onClick={() => setPreset(minutes)} className={`choice-3d min-h-11 rounded-xl border px-2 text-sm font-bold ${preset === minutes ? "border-primary bg-primary/10 text-primary" : "border-line bg-surface text-muted"}`}>{minutes === -1 ? "Custom" : `${minutes}m`}</button>)}</div>{preset === -1 && <label className="mt-3 block text-sm font-bold">Custom minutes <input type="number" min={1} max={240} value={custom} onChange={(e) => setCustom(Number(e.target.value))} className="mt-2 block min-h-12 w-full rounded-xl border border-line bg-surface px-3" /></label>}<label htmlFor="focus-mission" className="mt-4 block text-sm font-bold">Associated mission <span className="font-normal text-muted">(optional)</span></label><ModernSelect id="focus-mission" value={selectedMission} onValueChange={setSelectedMission} options={[{ value: "", label: "Personal work · no mission" }, ...data.missions.filter((m) => m.status === "ACCEPTED").map((m) => ({ value: m.id, label: m.title }))]} className="mt-2" /><Button className="mt-4 w-full" loading={pending} disabled={isMutating && !pending} onClick={() => void start()}><Play size={18} /> Start {formatMinutes(plannedMinutes)} session</Button></div> : <div className="mx-auto mt-6 flex max-w-md flex-col gap-2 sm:flex-row sm:justify-center"><Button variant="outline" loading={pending} onClick={() => void control(timer.session.status === "ACTIVE" ? "PAUSE" : "RESUME")}>{timer.session.status === "ACTIVE" ? <><Pause size={17} /> Pause</> : <><Play size={17} /> Resume</>}</Button><Button variant="secondary" disabled={pending} onClick={() => setFinishOpen(true)}><Square size={16} /> Finish session</Button></div>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{error}</p>}
    </Card>
    <div className="space-y-5"><Card><Coffee className="text-gold" /><h2 className="mt-3 font-bold">Interruptions are ordinary</h2><p className="mt-2 text-sm leading-relaxed text-muted">Pause when you step away. Finish early to save only recorded active time, then separately report the mission outcome honestly. Planned minutes do not become completed minutes by waiting.</p></Card><Card><TimerReset className="text-primary" /><h2 className="mt-3 font-bold">Recovery & limits</h2><p className="mt-2 text-sm leading-relaxed text-muted">The active timer state is kept in this browser for refresh recovery. The API is authoritative for session history. One active session per user is the proposed server constraint.</p></Card><Card><div className="text-2xl font-black tabular">{formatMinutes(data.stats.focusMinutesToday)}</div><div className="text-xs font-semibold text-muted">Recorded focus today · current account stats</div><div className="mt-3 text-2xl font-black tabular">{formatMinutes(data.stats.focusMinutesWeek)}</div><div className="text-xs font-semibold text-muted">Recorded this week · capped separately for rank</div></Card></div></div>
    <section className="mt-7"><div className="mb-4 flex items-center gap-2"><History className="text-primary" /><h2 className="text-xl font-black">Session history</h2></div>{history.length ? <div className="surface overflow-hidden"><div className="hidden grid-cols-[1fr_8rem_8rem_10rem] gap-3 border-b border-line bg-canvas px-4 py-3 text-xs font-bold text-muted sm:grid"><span>Session</span><span>Planned</span><span>Active</span><span>Started</span></div>{history.map((session) => <div key={session.id} className="grid gap-2 border-b border-line px-4 py-4 text-sm last:border-0 sm:grid-cols-[1fr_8rem_8rem_10rem] sm:items-center"><span className="font-bold">{data.missions.find((m) => m.id === session.missionId)?.title || "Personal focus"}<span className="block text-xs font-normal text-muted sm:hidden">{formatDate(session.startedAt)}</span></span><span className="tabular text-muted"><span className="sm:hidden">Planned: </span>{formatMinutes(session.plannedMinutes)}</span><span className="tabular"><span className="sm:hidden">Active: </span>{formatMinutes(Math.round(session.activeSeconds / 60))}</span><span className="hidden text-xs text-muted sm:block">{formatDate(session.startedAt)}</span></div>)}</div> : <EmptyState icon={<Clock3 />} title="No completed sessions" description="Finish a confirmed focus session to create a history entry. Starting a timer does not report a mission outcome." />}</section>
    <Modal open={finishOpen} onClose={() => setFinishOpen(false)} title="Finish this focus session?" description={`${clock(elapsed)} of active time will be submitted. This does not mark the associated mission complete.`}><div className="rounded-xl bg-canvas p-4 text-sm text-muted">If the work itself is finished or unsuccessful, open the mission afterward and submit a separate honest outcome.</div><div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setFinishOpen(false)}>Keep timer</Button><Button loading={pending} onClick={() => void control("FINISH")}>Finish and save time</Button></div></Modal>
  </>;
}
