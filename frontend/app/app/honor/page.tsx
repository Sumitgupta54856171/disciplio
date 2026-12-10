"use client";

import { ArrowDownRight, ArrowUpRight, FileQuestion, HeartHandshake, RotateCcw, Scale } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ScoreShield } from "@/components/score-shield";
import { useLiveData, useToast } from "@/components/providers";
import { ModernSelect } from "@/components/select";
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/utils";

export default function HonorPage() {
  const { data, mutate } = useLiveData();
  const { toast } = useToast();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [reason, setReason] = useState("Incorrect mission status");
  const [details, setDetails] = useState("");
  const [eventId, setEventId] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [pending, setPending] = useState(false);
  const difference = data.honesty.score - data.honesty.threshold;

  const submitReview = async () => {
    if (details.trim().length < 10) { setReviewError("Add at least 10 characters so the request has a clear reason."); return; }
    setPending(true); setReviewError("");
    try {
      await mutate("/reports", "POST", {
        kind: reason === "Appeal a reviewed decision" ? "appeal" : "review",
        ...(eventId ? { honestyLogId: eventId } : { targetUserId: data.profile.id }),
        reason: `${reason}: ${details.trim()}`,
      });
      setReviewOpen(false); setDetails(""); setEventId("");
      toast("The API confirmed your review or appeal request.");
    } catch (error) {
      setReviewError(errorMessage(error, "The request was not confirmed. Your details are preserved."));
    } finally { setPending(false); }
  };

  return <>
    <PageHeader title="Your permanent Honor" description="An append-only accountability history across weekly resets. It measures recorded platform events—not character, truthfulness, or verified productivity." actions={<Link href="/app/billing"><Button variant="outline">Accountability settings</Button></Link>} />
    <div className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]"><Card className="text-center"><ScoreShield score={data.honesty.score} size="lg" /><div className="mx-auto -mt-3 max-w-md"><div className="progress-strip relative mt-5 h-3"><span className="absolute inset-y-0 left-0" style={{ width: `${Math.min(100, data.honesty.score / 12)}%` }} /><span className="progress-threshold-marker absolute -top-2 h-7 w-1 rounded bg-gold" style={{ left: `${data.honesty.threshold / 12}%` }} aria-label={`${data.honesty.threshold} threshold marker`} /></div><div className="mt-2 flex justify-between text-xs font-semibold text-muted"><span>0</span><span className="text-warning">{data.honesty.threshold} threshold</span><span>1200</span></div></div><p className="mt-5 text-sm text-muted">Your score is <strong className="text-ink">{Math.abs(difference)} points {difference >= 0 ? "at or above" : "below"}</strong> the current threshold. Remaining below it does not create recurring charges under the stated policy.</p></Card>
      <div className="grid gap-4 sm:grid-cols-2"><Card><Scale className="text-primary" /><h2 className="mt-3 font-bold">Reference score events</h2><dl className="mt-3 space-y-2 text-sm"><div className="flex justify-between"><dt>Eligible completion</dt><dd className="font-bold text-success">+1</dd></div><div className="flex justify-between"><dt>Honest failure report</dt><dd className="font-bold text-success">+2</dd></div><div className="flex justify-between"><dt>Missed without report</dt><dd className="font-bold text-danger">−5</dd></div><div className="flex justify-between"><dt>Confirmed fraud after review</dt><dd className="font-bold text-danger">−20</dd></div></dl><p className="mt-3 text-xs text-muted">Reference policy only; the API ledger is authoritative. Failure rewards require anti-abuse controls. AI or timers cannot confirm fraud.</p></Card><Card><RotateCcw className="text-primary" /><h2 className="mt-3 font-bold">What survives Monday?</h2><p className="mt-2 text-sm text-muted">Honor, lifetime placement badges, XP, achievements, and longest streak persist. Only weekly ranking counters reset.</p><h3 className="mt-5 font-bold">Corrections, not erasure</h3><p className="mt-2 text-sm text-muted">Disputes create a review path. Valid corrections use compensating events while preserving the append-only record.</p><Link href="/app/league" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-primary">See weekly reset details</Link></Card></div></div>
    <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_.8fr]"><Card><div className="flex flex-wrap items-center justify-between gap-3"><div><div className="eyebrow">Append-only account ledger</div><h2 className="mt-1 text-xl font-black">Score timeline</h2></div><Badge>Server-provided events</Badge></div>{data.honesty.events.length ? <ol className="mt-5">{data.honesty.events.map((event) => <li key={event.id} className="grid gap-3 border-b border-line py-4 last:border-0 sm:grid-cols-[3rem_1fr_auto]"><span className={`inline-flex h-9 w-12 items-center justify-center rounded-xl text-sm font-black tabular ${event.delta > 0 ? "bg-success/10 text-success" : event.delta < 0 ? "bg-danger/10 text-danger" : "bg-canvas text-muted"}`}>{event.delta > 0 ? <ArrowUpRight className="mr-0.5" size={13} /> : event.delta < 0 ? <ArrowDownRight className="mr-0.5" size={13} /> : null}{event.delta > 0 ? "+" : ""}{event.delta}</span><div><h3 className="text-sm font-bold">{event.reason}</h3><p className="mt-1 text-xs text-muted">{formatDate(event.createdAt, { dateStyle: "medium", timeStyle: "short" })} · {event.policyVersion}{event.taskId ? ` · ${event.taskId}` : ""}</p></div><div className="text-left sm:text-right"><span className="text-lg font-black tabular">{event.balanceAfter}</span><span className="block text-[10px] uppercase text-muted">balance after</span></div></li>)}</ol> : <EmptyState title="No score events yet" description="Your current balance is shown above. Confirmed score events will appear here when the API returns them." />}</Card>
      <aside className="space-y-5"><Card><FileQuestion className="text-primary" /><h2 className="mt-3 font-bold">Something look wrong?</h2><p className="mt-2 text-sm text-muted">Request a neutral review of a mission event or appeal a reviewed decision. Private evidence is never shown on your public profile.</p><Button variant="outline" className="mt-4 w-full" onClick={() => { setReviewOpen(true); setReviewError(""); }}>Request review or appeal</Button></Card><Card><HeartHandshake className="text-primary" /><h2 className="mt-3 font-bold">Free recovery path</h2><p className="mt-2 text-sm text-muted">No payment is needed to reflect, adjust a commitment, or continue using core features.</p><Button variant="secondary" className="mt-4 w-full" onClick={() => setRecoveryOpen(true)}>Build a recovery plan</Button></Card></aside></div>
    <Modal open={reviewOpen} onClose={() => { if (!pending) setReviewOpen(false); }} title="Request a neutral review" description="Submit a review or appeal through POST /reports. Success appears only after API confirmation."><label htmlFor="review-event" className="text-sm font-bold">Related score event <span className="font-normal text-muted">(optional)</span></label><ModernSelect id="review-event" value={eventId} onValueChange={setEventId} options={[{ value: "", label: "General account review" }, ...data.honesty.events.map((event) => ({ value: event.id, label: `${event.reason} · ${formatDate(event.createdAt)}` }))]} className="mt-2" /><label htmlFor="review-reason" className="mt-4 block text-sm font-bold">Reason</label><ModernSelect id="review-reason" value={reason} onValueChange={setReason} options={["Incorrect mission status", "Duplicate score event", "Appeal a reviewed decision", "Other data concern"].map((item) => ({ value: item, label: item }))} className="mt-2" /><label className="mt-4 block text-sm font-bold">What should be reviewed?<textarea value={details} onChange={(event) => setDetails(event.target.value)} rows={4} className="mt-2 w-full rounded-xl border border-line bg-surface p-3 text-sm" placeholder="Describe the event and correction you are requesting. Avoid sensitive evidence." /></label>{reviewError && <p role="alert" className="mt-2 text-sm text-danger">{reviewError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={pending} onClick={() => setReviewOpen(false)}>Cancel</Button><Button loading={pending} onClick={() => void submitReview()}>Submit request</Button></div></Modal>
    <Modal open={recoveryOpen} onClose={() => setRecoveryOpen(false)} title="A free, nonfinancial reset" description="Use this practical checklist without enrolling in accountability payments."><ol className="space-y-3 text-sm">{["Choose one smaller personal practice block before another ranked mission.", "Review deadlines and preferred hours; timezone changes apply prospectively.", "Report open commitments honestly rather than waiting for a missed status.", "Ask for review if a recorded event is inaccurate."].map((item, index) => <li key={item} className="flex gap-3 rounded-xl bg-canvas p-3"><span className="font-black text-primary">{index + 1}</span>{item}</li>)}</ol><Link href="/app/missions" className="mt-5 block"><Button className="w-full">Choose a feasible mission</Button></Link></Modal>
  </>;
}
