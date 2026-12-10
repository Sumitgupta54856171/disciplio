"use client";

import { CheckCircle2, HeartHandshake } from "lucide-react";
import { useRef, useState } from "react";
import { useLiveData, useToast } from "@/components/providers";
import { Button, Modal } from "@/components/ui";
import type { Mission } from "@/lib/types";
import { stableIdempotencyKey } from "@/lib/utils";

export function OutcomeDialog({ mission, open, onClose }: { mission: Mission; open: boolean; onClose: () => void }) {
  const { mutate } = useLiveData();
  const { toast } = useToast();
  const [outcome, setOutcome] = useState<"COMPLETED" | "FAILED">("COMPLETED");
  const [reflection, setReflection] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keyRef = useRef<string | null>(null);
  if (!keyRef.current) keyRef.current = stableIdempotencyKey(`outcome-${mission.id}`);

  const submit = async () => {
    setPending(true); setError(null);
    try {
      await mutate(`/missions/${mission.id}/outcome`, "POST", { outcome, reflection: reflection.trim() || undefined, idempotencyKey: keyRef.current });
      toast(outcome === "COMPLETED" ? "Completion report confirmed by the API. It remains self-reported, not independently verified." : "Failure report confirmed. Thank you for reporting clearly—no shame, just a useful next step.");
      onClose();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The outcome was not confirmed. Retry with the same idempotency key.";
      setError(message); toast(message, "error");
    } finally { setPending(false); }
  };
  return <Modal open={open} onClose={() => { if (!pending) onClose(); }} title="Report the mission outcome" description="One outcome is recorded with idempotency protection. Retries reuse the same submission key.">
    <div className="rounded-xl border border-line bg-canvas p-3"><p className="font-bold">{mission.title}</p><p className="text-xs text-muted">{mission.plannedMinutes} planned minutes · {mission.rankingEligible ? "ranking eligible" : "personal / not ranking eligible"}</p></div>
    <fieldset className="mt-5"><legend className="mb-2 text-sm font-bold">What happened?</legend><div className="grid grid-cols-2 gap-2">
      <button type="button" aria-pressed={outcome === "COMPLETED"} onClick={() => setOutcome("COMPLETED")} className={`choice-3d flex min-h-16 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold ${outcome === "COMPLETED" ? "border-primary bg-primary/10 text-primary" : "border-line bg-surface text-muted"}`}><CheckCircle2 size={18} /> Complete</button>
      <button type="button" aria-pressed={outcome === "FAILED"} onClick={() => setOutcome("FAILED")} className={`choice-3d flex min-h-16 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold ${outcome === "FAILED" ? "border-gold bg-gold/10 text-ink" : "border-line bg-surface text-muted"}`}><HeartHandshake size={18} /> Report failure</button>
    </div></fieldset>
    <div className="mt-4 rounded-xl border border-line p-3 text-sm"><div className="flex justify-between gap-3"><span className="text-muted">Provisional Honor effect</span><span className="font-bold text-primary">{mission.rankingEligible ? outcome === "COMPLETED" ? "+1" : "+2" : "No ranked effect"}</span></div><p className="mt-2 text-xs leading-relaxed text-muted">Proposed policy only; the API is authoritative. {outcome === "FAILED" ? "Failure earns no completion credit. Positive failure deltas may have anti-abuse limits." : "Completion may affect weekly rank if eligible. This report is not independent verification."}</p></div>
    <label htmlFor={`reflection-${mission.id}`} className="mt-4 block text-sm font-bold">Private reflection <span className="font-normal text-muted">(optional)</span></label>
    <textarea id={`reflection-${mission.id}`} value={reflection} onChange={(event) => setReflection(event.target.value)} maxLength={1200} rows={4} placeholder={outcome === "FAILED" ? "What got in the way, and what would make a retry more feasible?" : "What did you finish, and what remains?"} className="mt-2 w-full resize-y rounded-xl border border-line bg-surface p-3 text-sm outline-none focus:border-primary" />
    <p className="mt-1 text-xs text-muted">Keep evidence private. Do not include sensitive client or personal information. {reflection.length}/1200</p>
    {error && <p role="alert" className="mt-3 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{error} Your reflection is preserved.</p>}
    <div className="modal-actions mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button><Button loading={pending} onClick={() => void submit()}>{outcome === "COMPLETED" ? "Submit completion" : "Submit honest failure"}</Button></div>
  </Modal>;
}
