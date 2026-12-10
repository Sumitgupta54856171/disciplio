"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Bell, Bot, Download, Globe2, Languages, LockKeyhole, LogOut, Moon, ShieldAlert, Sun, Trash2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLiveData, useTheme, useToast } from "@/components/providers";
import { ModernSelect } from "@/components/select";
import { Button, Card, Modal, PageHeader } from "@/components/ui";
import { api, errorMessage, isApiError } from "@/lib/api";
import type { Settings } from "@/lib/types";

const timezones = ["UTC", "America/Toronto", "America/New_York", "Europe/London", "Asia/Kolkata"];

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, mutate } = useLiveData();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [settings, setSettings] = useState(data.settings);
  const [pending, setPending] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deletionReason, setDeletionReason] = useState("");
  const [requestError, setRequestError] = useState("");

  useEffect(() => setSettings(data.settings), [data.settings]);
  useEffect(() => { if (theme !== data.settings.theme) setTheme(data.settings.theme); }, [data.settings.theme]);

  const update = async <K extends keyof Settings>(key: K, value: Settings[K]) => {
    const previous = settings[key];
    setSettings((current) => ({ ...current, [key]: value }));
    setPending(key);
    if (key === "theme") setTheme(value as "light" | "dark");
    try {
      await mutate("/settings", "PATCH", { [key]: value });
      toast(`${settingLabel(key)} saved and confirmed by the API.`);
    } catch (error) {
      setSettings((current) => ({ ...current, [key]: previous }));
      if (key === "theme") setTheme(previous as "light" | "dark");
      toast(errorMessage(error, "Setting not confirmed; the previous value was restored."), "error");
    } finally { setPending(null); }
  };

  const exportData = async () => {
    setPending("export"); setRequestError("");
    try {
      const payload = await api<unknown>("/me/export");
      const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `honora-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast("Your server-provided JSON export was downloaded.");
    } catch (error) {
      if (isApiError(error, 401)) router.replace("/login");
      setRequestError(errorMessage(error, "The export could not be downloaded."));
      toast(errorMessage(error, "The export could not be downloaded."), "error");
    } finally { setPending(null); }
  };

  const requestDeletion = async () => {
    if (confirmation !== "DELETE") { setRequestError("Type DELETE exactly to confirm this request."); return; }
    setPending("delete"); setRequestError("");
    try {
      await mutate("/me/deletion-request", "POST", { reason: deletionReason.trim() || undefined });
      setDeleteOpen(false); setConfirmation(""); setDeletionReason("");
      toast("The API confirmed your account deletion request. Your account has not been deleted by this screen.");
    } catch (error) {
      setRequestError(errorMessage(error, "The deletion request was not confirmed. Your entries are preserved."));
    } finally { setPending(null); }
  };

  const logout = async () => {
    setPending("logout"); setRequestError("");
    try {
      await api("/auth/logout", { method: "POST" });
      queryClient.clear();
      window.localStorage.removeItem("honora-active-focus-v1");
      router.replace("/login");
    } catch (error) {
      if (isApiError(error, 401)) {
        queryClient.clear();
        router.replace("/login");
      } else setRequestError(errorMessage(error, "Logout was not confirmed. You remain on this page."));
    } finally { setPending(null); }
  };

  return <>
    <PageHeader title="Settings & privacy" description="Control presentation, reminders, public information, and optional processing. Changes are shown as saved only after API confirmation." />
    {requestError && !deleteOpen && <p role="alert" className="mb-5 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{requestError}</p>}
    <div className="grid gap-5 lg:grid-cols-2"><Card><div className="flex items-center gap-3"><User className="text-primary" /><h2 className="text-lg font-bold">Account & public profile</h2></div><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted">Display name</dt><dd className="font-semibold">{data.profile.name}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Username</dt><dd>@{data.profile.username}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Account email</dt><dd className="break-all">{data.profile.email}</dd></div></dl><Link href={`/app/profile/${data.profile.username}`}><Button variant="outline" className="mt-4">Edit public profile</Button></Link><div className="mt-5 border-t border-line pt-4"><ToggleRow label="Public profile" description="Allow your basic profile and public posts to be viewed." checked={settings.publicProfile} pending={pending === "publicProfile"} onChange={(value) => void update("publicProfile", value)} /><ToggleRow label="Show opted-in stats" description="Include rank, streak, focus, and badge counts on your public profile." checked={settings.showStats} pending={pending === "showStats"} onChange={(value) => void update("showStats", value)} /></div></Card>
      <Card><div className="flex items-center gap-3"><Globe2 className="text-primary" /><h2 className="text-lg font-bold">Time, language & theme</h2></div><label htmlFor="settings-timezone" className="mt-4 block text-sm font-bold">Timezone</label><ModernSelect id="settings-timezone" value={settings.timezone} disabled={pending === "timezone"} onValueChange={(value) => void update("timezone", value)} options={[...timezones.map((item) => ({ value: item, label: item })), ...(!timezones.includes(settings.timezone) ? [{ value: settings.timezone, label: settings.timezone }] : [])]} className="mt-2" /><p className="mt-1 text-xs text-muted">Changes apply prospectively. They cannot reset today's local ranking cap or rewrite prior streak attribution.</p><label htmlFor="settings-language" className="mt-4 block text-sm font-bold"><Languages className="mr-2 inline" size={16} /> Language</label><ModernSelect id="settings-language" value={settings.language} disabled={pending === "language"} onValueChange={(value) => void update("language", value)} options={[{ value: "en", label: "English" }]} className="mt-2" /><p className="mt-1 text-xs text-muted">English is currently available.</p><fieldset className="mt-4"><legend className="text-sm font-bold">Theme</legend><div className="mt-2 grid grid-cols-2 gap-2"><Button variant={theme === "light" ? "primary" : "secondary"} loading={pending === "theme" && theme === "light"} onClick={() => void update("theme", "light")}><Sun size={16} /> Light</Button><Button variant={theme === "dark" ? "primary" : "secondary"} loading={pending === "theme" && theme === "dark"} onClick={() => void update("theme", "dark")}><Moon size={16} /> Dark</Button></div><p className="mt-1 text-xs text-muted">Theme is stored in this browser and saved to your account settings.</p></fieldset></Card>
      <Card><div className="flex items-center gap-3"><Bell className="text-primary" /><h2 className="text-lg font-bold">Notifications</h2></div><div className="mt-4"><ToggleRow label="Email reminders" description="Account and planning reminders when email delivery is configured." checked={settings.emailReminders} pending={pending === "emailReminders"} onChange={(value) => void update("emailReminders", value)} /><ToggleRow label="Deadline reminders" description="Remind me about accepted mission deadlines." checked={settings.deadlineReminders} pending={pending === "deadlineReminders"} onChange={(value) => void update("deadlineReminders", value)} /><ToggleRow label="Weekly digest" description="A weekly summary of recorded activity." checked={settings.weeklyDigest} pending={pending === "weeklyDigest"} onChange={(value) => void update("weeklyDigest", value)} /></div><p className="mt-3 text-xs text-muted">Preferences control server behavior; they do not prove that an email provider delivered a message.</p></Card>
      <Card><div className="flex items-center gap-3"><Bot className="text-primary" /><h2 className="text-lg font-bold">Optional processing & accountability</h2></div><div className="mt-4"><ToggleRow label="AI processing consent" description="Allow consented data to be used when an AI service is configured. Rules-based insights work without it." checked={settings.aiConsent} pending={pending === "aiConsent"} onChange={(value) => void update("aiConsent", value)} /></div><Link href="/app/coach" className="inline-flex min-h-11 items-center text-sm font-bold text-primary">Open transparent coach</Link><div className="mt-4 rounded-xl border border-line bg-canvas p-4"><div className="flex items-center gap-2"><LockKeyhole size={17} className="text-primary" /><h3 className="font-bold">Financial consent: {settings.financialConsent ? "granted" : "not granted"}</h3></div><p className="mt-2 text-sm text-muted">Review server-provided billing status and terms before any financial action. This screen does not create consent or payment authorization.</p><Link href="/app/billing" className="inline-flex min-h-11 items-center text-sm font-bold text-primary">Open billing and accountability terms</Link></div></Card></div>
    <Card className="mt-5"><div className="flex items-center gap-3"><ShieldAlert className="text-primary" /><h2 className="text-lg font-bold">Data & session</h2></div><div className="mt-4 grid gap-4 sm:grid-cols-3"><div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--depth-flat)]"><Download className="text-primary" /><h3 className="mt-2 font-bold">Download your data</h3><p className="mt-1 text-xs text-muted">Fetch the JSON export returned by GET /me/export.</p><Button variant="outline" size="sm" className="mt-3" loading={pending === "export"} onClick={() => void exportData()}>Download JSON export</Button></div><div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--depth-flat)]"><Trash2 className="text-danger" /><h3 className="mt-2 font-bold">Request deletion</h3><p className="mt-1 text-xs text-muted">Submit a reviewable deletion request; this does not claim immediate erasure.</p><Button variant="danger" size="sm" className="mt-3" onClick={() => { setDeleteOpen(true); setRequestError(""); }}>Request account deletion</Button></div><div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--depth-flat)]"><LogOut className="text-primary" /><h3 className="mt-2 font-bold">Account session</h3><p className="mt-1 text-xs text-muted">Ask the API to invalidate your authentication session.</p><Button variant="outline" size="sm" className="mt-3" loading={pending === "logout"} onClick={() => void logout()}>Sign out</Button></div></div></Card>
    <Modal open={deleteOpen} onClose={() => { if (pending !== "delete") setDeleteOpen(false); }} title="Request account deletion" description="The request is sent to the API. This dialog does not delete your account or claim that retention obligations have completed."><label className="text-sm font-bold">Reason <span className="font-normal text-muted">(optional)</span><textarea value={deletionReason} onChange={(event) => setDeletionReason(event.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" placeholder="Add context for the deletion review." /></label><label className="mt-4 block text-sm font-bold">Type DELETE to confirm<input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-3" autoComplete="off" /></label>{requestError && <p role="alert" className="mt-2 text-sm text-danger">{requestError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={pending === "delete"} onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" loading={pending === "delete"} onClick={() => void requestDeletion()}>Submit deletion request</Button></div></Modal>
  </>;
}

function settingLabel(key: keyof Settings) { return ({ theme: "Theme", language: "Language", timezone: "Timezone", emailReminders: "Email reminders", deadlineReminders: "Deadline reminders", weeklyDigest: "Weekly digest", publicProfile: "Public profile", showStats: "Public stats", aiConsent: "AI consent", financialConsent: "Financial consent" })[key]; }
function ToggleRow({ label, description, checked, pending, onChange }: { label: string; description: string; checked: boolean; pending: boolean; onChange: (checked: boolean) => void }) { return <div className="flex min-h-16 items-center gap-4 border-b border-line py-3 last:border-0"><div className="min-w-0 flex-1"><div className="text-sm font-bold">{label}</div><p className="mt-1 text-xs text-muted">{description}</p></div><button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={pending} onClick={() => onChange(!checked)} className="toggle-3d relative shrink-0"><span aria-hidden="true" /></button></div>; }
