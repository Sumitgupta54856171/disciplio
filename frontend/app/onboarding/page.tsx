"use client";

import { AlertCircle, ArrowLeft, ArrowRight, Check, Clock3, Globe2, LockKeyhole, LogIn, Target } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/brand";
import { ModernSelect } from "@/components/select";
import { useLiveDataState } from "@/components/providers";
import { Badge, Button, Card, EmptyState, LoadingState } from "@/components/ui";
import { api, errorMessage, isApiError } from "@/lib/api";

const goals = ["Build a project", "Learn to code", "Prepare for exams", "Read consistently", "Exercise sustainably", "Improve deep work"];
const interests = ["Coding", "Learning", "Career", "Wellbeing", "Organization", "Reflection"];
const steps = ["Goals", "Interests", "Time & place", "Schedule", "Privacy"];
const timezones = ["UTC", "America/Toronto", "America/New_York", "Europe/London", "Asia/Kolkata"];
const choiceClass = (selected: boolean) => `choice-3d flex min-h-12 items-center gap-2 rounded-xl border px-3 text-left text-sm font-semibold ${selected ? "border-primary bg-primary/10 text-primary" : "border-line bg-surface text-muted hover:border-primary/40"}`;

export default function OnboardingPage() {
  const router = useRouter();
  const state = useLiveDataState();
  const initialized = useRef(false);
  const [step, setStep] = useState(0);
  const [selectedGoals, setGoals] = useState<string[]>([]);
  const [selectedInterests, setInterests] = useState<string[]>([]);
  const [country, setCountry] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [availableMinutes, setAvailableMinutes] = useState(90);
  const [publicProfile, setPublicProfile] = useState(false);
  const [reminders, setReminders] = useState(true);
  const [aiConsent, setAiConsent] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (state.isUnauthenticated) router.replace("/login");
  }, [state.isUnauthenticated, router]);
  useEffect(() => {
    if (!state.data || initialized.current) return;
    initialized.current = true;
    setTimezone(state.data.settings.timezone || state.data.profile.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
    setCountry(state.data.profile.country ?? "");
    setPublicProfile(state.data.settings.publicProfile);
    setReminders(state.data.settings.deadlineReminders);
    setAiConsent(state.data.settings.aiConsent);
  }, [state.data]);

  const toggle = (value: string, list: string[], set: (next: string[]) => void) => set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  const next = () => {
    if (step === 0 && !selectedGoals.length) { setError("Choose at least one goal, or use Skip to continue without goal preferences."); return; }
    if (step === 1 && !selectedInterests.length) { setError("Choose at least one interest, or use Skip to continue without interest preferences."); return; }
    if (step === 2 && !timezone) { setError("Choose a timezone for local-day attribution."); return; }
    if (step === 3 && (!Number.isFinite(availableMinutes) || availableMinutes < 5 || availableMinutes > 480)) { setError("Choose between 5 and 480 available minutes."); return; }
    setError(""); setStep(Math.min(4, step + 1));
  };
  const finish = async () => {
    setPending(true); setError("");
    try {
      await api("/me/onboarding", {
        method: "PATCH",
        body: JSON.stringify({
          goals: selectedGoals,
          interests: selectedInterests,
          timezone,
          schedule: {
            preferredStartHour: Number(start.slice(0, 2)),
            preferredEndHour: Number(end.slice(0, 2)) || 24,
            availableMinutes,
          },
          privacy: { publicProfile, showStats: publicProfile },
        }),
      });
      await api("/me/profile", { method: "PATCH", body: JSON.stringify({ country: country || null }) });
      await api("/settings", {
        method: "PATCH",
        body: JSON.stringify({
          timezone,
          publicProfile,
          showStats: publicProfile,
          deadlineReminders: reminders,
          emailReminders: reminders,
          aiConsent,
        }),
      });
      await state.refresh();
      router.replace("/app");
    } catch (caught) {
      if (isApiError(caught, 401)) router.replace("/login");
      setError(errorMessage(caught, "Onboarding was not fully confirmed. Your choices are preserved; retry when ready."));
    } finally { setPending(false); }
  };

  if (state.isUnauthenticated) return <main id="main-content" className="grid min-h-dvh place-items-center px-5"><EmptyState icon={<LogIn />} title="Sign in to set up your account" description="Onboarding is available only with an authenticated session." action={<Link href="/login"><Button>Go to login</Button></Link>} /></main>;
  if (!state.data && state.error) return <main id="main-content" className="grid min-h-dvh place-items-center px-5"><EmptyState icon={<AlertCircle />} title="Account setup could not be loaded" description={state.error} action={<Button loading={state.isRefreshing} onClick={() => void state.refresh()}>Retry</Button>} /></main>;
  if (!state.data) return <main id="main-content" className="mx-auto max-w-3xl"><LoadingState label="Loading account setup" /></main>;

  return <main id="main-content" className="min-h-dvh px-4 py-5 sm:px-8"><div className="mx-auto max-w-3xl"><div className="flex items-center justify-between"><Brand /><Badge tone="blue">Account setup</Badge></div><div className="mt-8"><div className="flex items-center justify-between text-xs font-semibold text-muted"><span>Step {step + 1} of {steps.length}</span><span>{steps[step]}</span></div><div className="progress-strip mt-2 h-2"><span style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div></div><Card className="mt-5 min-h-[480px]">
    {step === 0 && <Step icon={<Target />} title="What would you like to build?" text="Choose goals for tailored suggestions. You can change them later; Honora will not turn them into obligations."><div className="grid gap-2 sm:grid-cols-2">{goals.map((goal) => <button key={goal} aria-pressed={selectedGoals.includes(goal)} className={choiceClass(selectedGoals.includes(goal))} onClick={() => toggle(goal, selectedGoals, setGoals)}>{selectedGoals.includes(goal) && <Check size={16} />}{goal}</button>)}</div></Step>}
    {step === 1 && <Step icon={<Target />} title="Choose your mission landscape" text="Interests shape categories, not your worth or rank. Declining an offer never causes a missed-task penalty."><div className="grid gap-2 sm:grid-cols-2">{interests.map((interest) => <button key={interest} aria-pressed={selectedInterests.includes(interest)} className={choiceClass(selectedInterests.includes(interest))} onClick={() => toggle(interest, selectedInterests, setInterests)}>{selectedInterests.includes(interest) && <Check size={16} />}{interest}</button>)}</div></Step>}
    {step === 2 && <Step icon={<Globe2 />} title="Set your local-day context" text="Timezone determines local-day slot limits and streaks. Changes apply prospectively and cannot reset an existing daily cap."><div className="grid min-w-0 gap-4 sm:grid-cols-2"><div><label htmlFor="onboarding-country" className="text-sm font-bold">Country <span className="font-normal text-muted">(optional)</span></label><ModernSelect id="onboarding-country" value={country} onValueChange={setCountry} options={[{ value: "", label: "Prefer not to say" }, { value: "CA", label: "Canada" }, { value: "IN", label: "India" }, { value: "BR", label: "Brazil" }, { value: "NO", label: "Norway" }, ...(country && !["CA", "IN", "BR", "NO"].includes(country) ? [{ value: country, label: country }] : [])]} className="mt-2" /></div><div><label htmlFor="onboarding-timezone" className="text-sm font-bold">Timezone</label><ModernSelect id="onboarding-timezone" value={timezone} onValueChange={setTimezone} options={[...timezones.map((item) => ({ value: item, label: item })), ...(!timezones.includes(timezone) ? [{ value: timezone, label: timezone }] : [])]} className="mt-2" /></div></div><p className="mt-5 rounded-xl bg-canvas p-3 text-xs text-muted">Weekly boundary: Monday 00:00 UTC. Local dates control the five-slot daily limit.</p></Step>}
    {step === 3 && <Step icon={<Clock3 />} title="Design a realistic schedule" text="Preferred hours guide suggestions only. Breaks, rest, and shorter personal sessions are valid choices."><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold">Preferred start<input type="time" value={start} onChange={(event) => setStart(event.target.value)} className="mt-2 block min-h-12 w-full rounded-xl border border-line bg-surface px-3" /></label><label className="text-sm font-bold">Preferred finish<input type="time" value={end} onChange={(event) => setEnd(event.target.value)} className="mt-2 block min-h-12 w-full rounded-xl border border-line bg-surface px-3" /></label></div><label className="mt-5 block text-sm font-bold">Available minutes per planning session<input type="number" min={5} max={480} value={availableMinutes} onChange={(event) => setAvailableMinutes(Number(event.target.value))} className="mt-2 block min-h-12 w-full rounded-xl border border-line bg-surface px-3" /></label><p className="mt-1 text-xs text-muted">The API uses this capacity to shape your initial offers; it does not record completed work.</p><label className="mt-5 flex min-h-12 items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={reminders} onChange={(event) => setReminders(event.target.checked)} className="h-5 w-5 accent-primary" /> Deadline reminders for accepted missions</label></Step>}
    {step === 4 && <Step icon={<LockKeyhole />} title="Choose what Honora may use" text="Core features work without public stats or AI processing. Financial accountability is a separate choice managed from billing."><div className="space-y-3"><Toggle checked={publicProfile} onChange={setPublicProfile} title="Public profile" text="Allow your display name, bio, public posts, and opted-in activity to be viewed." /><Toggle checked={aiConsent} onChange={setAiConsent} title="Allow AI processing" text="Off unless you choose it. Rules-based planning information remains available without consent." /><div className="rounded-xl border border-line bg-canvas p-4"><div className="text-sm font-bold">Financial accountability</div><p className="mt-1 text-xs text-muted">No financial consent is granted during onboarding. Review current billing availability and terms after entering your workspace.</p></div></div></Step>}
    {error && <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{error}</p>}
  </Card><div className="mt-5 flex flex-wrap items-center justify-between gap-2"><Button variant="ghost" disabled={step === 0 || pending} onClick={() => { setError(""); setStep(step - 1); }}><ArrowLeft size={17} /> Back</Button><div className="flex flex-wrap justify-end gap-2">{step < 4 && <Button variant="ghost" disabled={pending} onClick={() => { setError(""); setStep(step + 1); }}>Skip</Button>}{step < 4 ? <Button onClick={next}>Continue <ArrowRight size={17} /></Button> : <Button loading={pending} onClick={() => void finish()}>Save and open workspace <ArrowRight size={17} /></Button>}</div></div><p className="pb-6 pt-3 text-center text-xs text-muted">Your goals and schedule use PATCH /me/onboarding; country, reminders, and consent use their real profile/settings endpoints. You enter only after confirmation.</p></div></main>;
}

function Step({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children: React.ReactNode }) { return <div><div className="icon-tile grid h-11 w-11 place-items-center rounded-xl text-primary">{icon}</div><h1 className="mt-5 text-2xl font-black tracking-tight">{title}</h1><p className="mb-6 mt-2 text-sm leading-relaxed text-muted">{text}</p>{children}</div>; }
function Toggle({ checked, onChange, title, text }: { checked: boolean; onChange: (checked: boolean) => void; title: string; text: string }) { return <label className="flex min-h-16 cursor-pointer items-start gap-3 rounded-xl border border-line p-4"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1 h-5 w-5 accent-primary" /><span><span className="block text-sm font-bold">{title}</span><span className="mt-1 block text-xs text-muted">{text}</span></span></label>; }
