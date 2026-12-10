"use client";

import { CalendarDays, Check, ChevronDown, Info, Target, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLiveData, useToast } from "@/components/providers";
import { Badge, Button, Card, EmptyState, Modal, PageHeader } from "@/components/ui";
import type { Challenge } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function ChallengesPage() {
  const { data, mutate } = useLiveData();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Challenge | null>(null);
  const [joining, setJoining] = useState(false);

  const join = async () => {
    if (!selected) return;
    setJoining(true);
    try {
      await mutate(`/challenges/${selected.id}/join`);
      toast("Challenge joined and confirmed by the API. Ranking limits still apply.");
      setSelected(null);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Join was not confirmed.", "error");
    } finally {
      setJoining(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Optional challenges"
        description="Goal-based events for deliberate practice. Joining never bypasses daily ranking caps, creates a payment commitment, or turns an achievement into an official placement badge."
      />
      <Card className="mb-5">
        <div className="flex gap-3">
          <Info className="shrink-0 text-primary" />
          <p className="text-sm text-muted">
            <strong className="text-ink">Scope note:</strong> full private groups, messaging, and group-specific leaderboards are later-phase features. Challenge details and participant totals below come from the current account API response.
          </p>
        </div>
      </Card>

      {data.challenges.length ? <div className="grid gap-5 lg:grid-cols-3">
        {data.challenges.map((challenge) => (
          <Card key={challenge.id} className="flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="blue">{challenge.category}</Badge>
              {challenge.joined && <Badge tone="green"><Check size={12} /> Joined</Badge>}
            </div>
            <h2 className="mt-4 text-xl font-black tracking-tight">{challenge.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{challenge.description}</p>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1"><CalendarDays size={14} /> {formatDate(challenge.startsAt)} – {formatDate(challenge.endsAt)}</span>
              <span className="inline-flex items-center gap-1"><Users size={14} /> {challenge.participants} members</span>
            </div>
            <div className="mt-5">
              <div className="flex justify-between text-xs font-semibold"><span>Progress</span><span className="tabular">{challenge.progress}%</span></div>
              <div className="progress-strip mt-2 h-3" role="progressbar" aria-valuenow={challenge.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${challenge.title} progress`}>
                <span style={{ width: `${challenge.progress}%` }} />
              </div>
            </div>
            <details className="mt-5 rounded-xl border border-line bg-surface px-3">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-bold">Rules &amp; requirements <ChevronDown size={16} /></summary>
              <ul className="space-y-2 pb-4 text-xs leading-relaxed text-muted">
                {challenge.rules.map((rule) => <li key={rule} className="flex gap-2"><Target className="mt-0.5 shrink-0 text-primary" size={13} />{rule}</li>)}
              </ul>
              <p className="border-t border-line py-3 text-xs text-muted">Duration: {challenge.durationLabel}. Completion awards, if any, are ordinary achievements.</p>
            </details>
            <div className="mt-auto pt-5">
              {challenge.joined ? (
                <Link href="/app/missions" className="block"><Button variant="outline" className="w-full">View linked mission options</Button></Link>
              ) : (
                <Button className="w-full" onClick={() => setSelected(challenge)}>Review and join</Button>
              )}
            </div>
          </Card>
        ))}
      </div> : <EmptyState icon={<Target />} title="No challenges available" description="The current account data contains no challenges. New events will appear only when returned by the API." />}

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Join “${selected.title}”?` : "Join challenge"}
        description="Joining is optional and creates no financial commitment."
      >
        <div className="rounded-xl bg-canvas p-4 text-sm text-muted">Progress derives from accepted activity under the stated rules. Your five daily ranking slots and strictly-over-60-minute eligibility rule remain unchanged.</div>
        {selected && <ul className="mt-4 space-y-2 text-sm">{selected.rules.map((rule) => <li key={rule} className="flex gap-2"><Check className="shrink-0 text-primary" size={17} />{rule}</li>)}</ul>}
        <div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setSelected(null)}>Not now</Button><Button loading={joining} onClick={() => void join()}>Confirm join</Button></div>
      </Modal>
    </>
  );
}
