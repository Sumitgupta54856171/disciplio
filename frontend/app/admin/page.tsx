"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, FileClock, Flag, Gavel, LockKeyhole, LogIn, Search, Settings2, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Brand } from "@/components/brand";
import { useToast } from "@/components/providers";
import { ModernSelect } from "@/components/select";
import { Avatar, Badge, Button, Card, EmptyState, LoadingState, Modal, PageHeader } from "@/components/ui";
import { api, errorMessage, isApiError } from "@/lib/api";
import type { AdminCase, AdminFeatureFlag, AdminOverview, AdminUser } from "@/lib/types";
import { formatDate } from "@/lib/utils";

type QueueCase = AdminCase & { queueKind: string };
type ReportStatus = "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "DISMISSED";

export default function AdminPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [selectedCase, setSelectedCase] = useState<QueueCase | null>(null);
  const [caseStatus, setCaseStatus] = useState<ReportStatus>("UNDER_REVIEW");
  const [caseReason, setCaseReason] = useState("");
  const [caseResolution, setCaseResolution] = useState("");
  const [flagTarget, setFlagTarget] = useState<AdminFeatureFlag | null>(null);
  const [flagReason, setFlagReason] = useState("");
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [weekStart, setWeekStart] = useState("");
  const [finalizationReason, setFinalizationReason] = useState("");
  const [userTarget, setUserTarget] = useState<AdminUser | null>(null);
  const [userStatus, setUserStatus] = useState<"ACTIVE" | "SUSPENDED">("ACTIVE");
  const [userReason, setUserReason] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const query = useQuery({ queryKey: ["admin", "overview"], queryFn: () => api<AdminOverview>("/admin/overview"), retry: false });
  const overview = query.data;
  const cases = useMemo<QueueCase[]>(() => {
    if (!overview) return [];
    const term = search.trim().toLowerCase();
    const appealIds = new Set(overview.appeals.map((item) => item.id));
    return [
      ...overview.reports.filter((item) => !appealIds.has(item.id)).map((item) => ({ ...item, queueKind: "Report" })),
      ...overview.appeals.map((item) => ({ ...item, queueKind: "Appeal" })),
    ].filter((item) => `${item.subject ?? ""} ${item.title ?? ""} ${item.summary ?? ""} ${item.reason ?? ""} ${item.status ?? ""}`.toLowerCase().includes(term));
  }, [overview, search]);

  useEffect(() => { if (isApiError(query.error, 401)) router.replace("/login"); }, [query.error, router]);

  const runAction = async (key: string, path: string, method: "POST" | "PATCH", body: unknown, success: string): Promise<boolean> => {
    setPending(key); setActionError("");
    try {
      await api(path, { method, body: JSON.stringify(body) });
      await query.refetch();
      toast(success);
      return true;
    } catch (error) {
      if (isApiError(error, 401)) router.replace("/login");
      setActionError(errorMessage(error, "The administrator action was not confirmed. Your entries are preserved."));
      return false;
    } finally { setPending(null); }
  };

  const reviewCase = async () => {
    if (!selectedCase) return;
    if (caseReason.trim().length < 3) { setActionError("Enter at least 3 characters documenting the review reason."); return; }
    const confirmed = await runAction(`case-${selectedCase.id}`, `/admin/reports/${encodeURIComponent(selectedCase.id)}`, "PATCH", { status: caseStatus, reason: caseReason.trim(), resolution: caseResolution.trim() || undefined }, "Report review confirmed by the API and added to the audit trail.");
    if (confirmed) { setSelectedCase(null); setCaseReason(""); setCaseResolution(""); }
  };
  const updateFlag = async () => {
    if (!flagTarget) return;
    if (flagReason.trim().length < 3) { setActionError("Enter at least 3 characters documenting the flag change."); return; }
    const current = enabledValue(flagTarget);
    if (current === null) { setActionError("This structured flag requires a dedicated editor; no change was made."); return; }
    const value = typeof flagTarget.value === "boolean" ? { enabled: !current } : { ...(flagTarget.value as Record<string, unknown>), enabled: !current };
    const confirmed = await runAction(`flag-${flagTarget.key}`, `/admin/feature-flags/${encodeURIComponent(flagTarget.key)}`, "PATCH", { value, reason: flagReason.trim() }, `Feature flag ${flagTarget.key} updated and confirmed by the API.`);
    if (confirmed) { setFlagTarget(null); setFlagReason(""); }
  };
  const finalizeWeek = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) { setActionError("Choose the Monday week-start date to finalize."); return; }
    if (finalizationReason.trim().length < 3) { setActionError("Enter at least 3 characters documenting finalization."); return; }
    const confirmed = await runAction("finalize-week", "/admin/finalize/weekly", "POST", { weekStart, reason: finalizationReason.trim() }, "Weekly finalization confirmed by the API.");
    if (confirmed) { setFinalizeOpen(false); setWeekStart(""); setFinalizationReason(""); }
  };
  const updateUserStatus = async () => {
    if (!userTarget) return;
    if (userReason.trim().length < 3) { setActionError("Enter at least 3 characters documenting the status change."); return; }
    const confirmed = await runAction(`user-${userTarget.id}`, `/admin/users/${encodeURIComponent(userTarget.id)}/status`, "PATCH", { status: userStatus, reason: userReason.trim() }, "User status confirmed by the API.");
    if (confirmed) { setUserTarget(null); setUserReason(""); }
  };

  if (isApiError(query.error, 401)) return <AdminFrame><EmptyState icon={<LogIn />} title="Administrator sign in required" description="Your session is not authenticated." action={<Link href="/login"><Button>Go to login</Button></Link>} /></AdminFrame>;
  if (isApiError(query.error, 403)) return <AdminFrame><EmptyState icon={<LockKeyhole />} title="Permission denied" description="The API rejected access to administrator data. This account does not have the required permission; hidden navigation is not treated as authorization." action={<Link href="/app"><Button variant="outline">Return to workspace</Button></Link>} /></AdminFrame>;
  if (query.isPending) return <AdminFrame><LoadingState label="Loading administrator overview" /></AdminFrame>;
  if (query.isError || !overview) return <AdminFrame><EmptyState icon={<AlertTriangle />} title="Administrator data could not be loaded" description={errorMessage(query.error, "The overview response was empty.")} action={<Button loading={query.isFetching} onClick={() => void query.refetch()}>Retry</Button>} /></AdminFrame>;

  const flags = normalizeFlags(overview.featureFlags);
  return <AdminFrame>
    <PageHeader eyebrow="Authorized administration" title="Trust & operations" description="Live users, reports, appeals, audit events, and feature flags returned by GET /admin/overview. Privileged writes require a reason and complete only after API confirmation." actions={<Button variant="outline" loading={query.isFetching} onClick={() => void query.refetch()}>Refresh overview</Button>} />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{ label: "Users returned", value: overview.users.length, icon: Users }, { label: "Pending review", value: overview.pendingReviewCount, icon: Flag }, { label: "Appeals returned", value: overview.appeals.length, icon: Gavel }, { label: "Feature flags", value: flags.length, icon: Settings2 }].map(({ label, value, icon: Icon }) => <Card key={label}><Icon className="text-primary" /><div className="mt-2 text-2xl font-black tabular">{value}</div><div className="text-xs text-muted">{label}</div></Card>)}</div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.35fr_.85fr]"><Card><div className="flex flex-col gap-3 sm:flex-row sm:items-center"><div><div className="eyebrow">Moderation & appeals</div><h2 className="mt-1 text-xl font-black">Review queue</h2></div><div className="relative sm:ml-auto"><Search className="absolute left-3 top-3.5 text-muted" size={16} /><label htmlFor="admin-search" className="sr-only">Search reports and appeals</label><input id="admin-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cases" className="min-h-12 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm" /></div></div>{cases.length ? <div className="mt-4 space-y-3">{cases.map((item) => <CaseCard key={`${item.queueKind}-${item.id}`} item={item} onReview={() => { setSelectedCase(item); setCaseStatus(item.status === "OPEN" ? "UNDER_REVIEW" : "RESOLVED"); setActionError(""); }} />)}</div> : <div className="mt-4"><EmptyState title={search ? "No matching cases" : "No reports or appeals"} description={search ? "Clear the search to restore the live queue." : "The API returned an empty moderation and appeal queue."} action={search ? <Button variant="outline" onClick={() => setSearch("")}>Clear search</Button> : undefined} /></div>}</Card>
      <Card><ShieldCheck className="text-primary" /><div className="eyebrow mt-3">Privileged workflow</div><h2 className="mt-1 text-xl font-black">Weekly finalization</h2><p className="mt-2 text-sm text-muted">Finalize a specific Monday week start through the authoritative server workflow. The operation requires a documented reason and may create permanent placement awards.</p><Button variant="gold" className="mt-4 w-full" onClick={() => { setFinalizeOpen(true); setActionError(""); }}>Finalize a week</Button><p className="mt-2 text-xs text-muted">The frontend does not predict awards or mark a week finalized locally.</p></Card></div>
    <div className="mt-5 grid gap-5 lg:grid-cols-2"><Card><div className="flex items-center gap-2"><Settings2 className="text-primary" /><h2 className="font-bold">Feature flags</h2></div>{flags.length ? <div className="mt-3">{flags.map((flag) => { const enabled = enabledValue(flag); return <div key={flag.key} className="flex min-h-14 flex-wrap items-center gap-3 border-b border-line py-2"><span className="min-w-0 flex-1 break-words text-sm font-semibold">{flag.key}{flag.version !== undefined && <span className="block text-xs text-muted">Version {flag.version}</span>}</span><Badge tone={enabled ? "green" : "neutral"}>{enabled === null ? "Structured" : enabled ? "On" : "Off"}</Badge><Button variant="ghost" size="sm" disabled={enabled === null} title={enabled === null ? "This structured value has no generic enabled toggle" : `Change ${flag.key} with a documented reason`} onClick={() => { setFlagTarget(flag); setActionError(""); }}>{enabled ? "Disable" : "Enable"}</Button></div>; })}</div> : <div className="mt-4"><EmptyState title="No feature flags returned" description="There are no server-provided flags to display." /></div>}<p className="mt-3 text-xs text-muted">Boolean enabled controls call PATCH /admin/feature-flags/:key. Other structured values remain read-only.</p></Card>
      <Card><div className="flex items-center gap-2"><FileClock className="text-primary" /><h2 className="font-bold">Audit timeline</h2></div><p className="mt-1 text-xs text-muted">Entries returned by the administrator API.</p>{overview.audit.length ? <ol className="mt-4 max-h-96 space-y-3 overflow-y-auto">{overview.audit.map((entry, index) => <li key={entry.id ?? `${entry.createdAt}-${index}`} className="border-l-2 border-primary/25 pl-3 text-sm"><span className="text-xs text-muted">{entry.createdAt ? formatDate(entry.createdAt, { dateStyle: "medium", timeStyle: "short" }) : "Timestamp not supplied"}{entry.actor ?? entry.actorId ? ` · ${entry.actor ?? entry.actorId}` : ""}</span><p className="mt-1">{entry.action ?? entry.message ?? "Audit event"}{entry.entityType ? ` · ${entry.entityType}` : ""}{entry.entityId ? ` / ${entry.entityId}` : ""}</p>{entry.details !== undefined && <p className="mt-1 break-words text-xs text-muted">{formatDetails(entry.details)}</p>}</li>)}</ol> : <div className="mt-4"><EmptyState title="No audit events returned" description="The live audit collection is empty." /></div>}</Card></div>
    <Card className="mt-5"><div className="flex items-center justify-between gap-3"><div><div className="eyebrow">Directory</div><h2 className="mt-1 font-bold">Users</h2></div><Badge>{overview.users.length} returned</Badge></div>{overview.users.length ? <><p className="px-4 pt-3 text-xs text-muted lg:hidden">Scroll horizontally to review all user columns and actions.</p><div className="table-scroll mt-2" role="region" aria-label="Administrator user directory; scroll horizontally to review all columns" tabIndex={0}><table className="w-full min-w-[760px] text-sm"><thead className="bg-canvas text-xs text-muted"><tr><th className="p-3 text-left">User</th><th className="p-3 text-left">Email</th><th className="p-3 text-left">Role</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Created</th><th className="p-3 text-right">Action</th></tr></thead><tbody>{overview.users.map((user) => <tr key={user.id} className="border-t border-line"><th className="p-3 text-left"><span className="flex items-center gap-2"><Avatar name={user.profile?.name ?? user.name ?? user.profile?.username ?? user.username ?? "User"} size="sm" /><span>{user.profile?.name ?? user.name ?? "Name unavailable"}<span className="block text-xs font-normal text-muted">@{user.profile?.username ?? user.username ?? user.id}</span></span></span></th><td className="p-3 text-muted">{user.email ?? "Not supplied"}</td><td className="p-3">{user.role ?? "Not supplied"}</td><td className="p-3">{user.status ?? "Not supplied"}</td><td className="p-3 text-muted">{user.createdAt ? formatDate(user.createdAt) : "Not supplied"}</td><td className="p-3 text-right"><Button variant="ghost" size="sm" onClick={() => { setUserTarget(user); setUserStatus(user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"); setActionError(""); }}>Change status</Button></td></tr>)}</tbody></table></div></> : <div className="mt-4"><EmptyState title="No users returned" description="The live administrator directory is empty." /></div>}</Card>

    <Modal open={!!selectedCase} onClose={() => { if (!pending) setSelectedCase(null); }} title={selectedCase ? `Review ${selectedCase.id}` : "Review case"} description="Submit a status, reason, and optional resolution through PATCH /admin/reports/:id."><label htmlFor="case-status" className="text-sm font-bold">Review status</label><ModernSelect id="case-status" value={caseStatus} onValueChange={setCaseStatus} options={[{ value: "OPEN", label: "Open" }, { value: "UNDER_REVIEW", label: "Under review" }, { value: "RESOLVED", label: "Resolved" }, { value: "DISMISSED", label: "Dismissed" }]} className="mt-2" /><label className="mt-4 block text-sm font-bold">Required reason<textarea value={caseReason} onChange={(event) => setCaseReason(event.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" /></label><label className="mt-4 block text-sm font-bold">Resolution <span className="font-normal text-muted">(optional)</span><textarea value={caseResolution} onChange={(event) => setCaseResolution(event.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" /></label>{actionError && <p role="alert" className="mt-2 text-sm text-danger">{actionError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={!!pending} onClick={() => setSelectedCase(null)}>Cancel</Button><Button loading={pending === `case-${selectedCase?.id}`} onClick={() => void reviewCase()}>Confirm review</Button></div></Modal>
    <Modal open={!!flagTarget} onClose={() => { if (!pending) setFlagTarget(null); }} title={flagTarget ? `Change ${flagTarget.key}` : "Change feature flag"} description="The enabled value and your reason are sent to the administrator API."><p className="rounded-xl bg-canvas p-4 text-sm text-muted">Current value: <strong className="text-ink">{flagTarget && enabledValue(flagTarget) ? "Enabled" : "Disabled"}</strong>. This operation affects live server configuration.</p><label className="mt-4 block text-sm font-bold">Required reason<textarea value={flagReason} onChange={(event) => setFlagReason(event.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" /></label>{actionError && <p role="alert" className="mt-2 text-sm text-danger">{actionError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={!!pending} onClick={() => setFlagTarget(null)}>Cancel</Button><Button loading={pending === `flag-${flagTarget?.key}`} onClick={() => void updateFlag()}>Confirm flag change</Button></div></Modal>
    <Modal open={finalizeOpen} onClose={() => { if (!pending) setFinalizeOpen(false); }} title="Finalize a weekly leaderboard" description="This privileged operation can create permanent placement results. It runs only through POST /admin/finalize/weekly."><label className="text-sm font-bold">Monday week start<input type="date" value={weekStart} onChange={(event) => setWeekStart(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-3" /></label><label className="mt-4 block text-sm font-bold">Required reason<textarea value={finalizationReason} onChange={(event) => setFinalizationReason(event.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" /></label>{actionError && <p role="alert" className="mt-2 text-sm text-danger">{actionError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={!!pending} onClick={() => setFinalizeOpen(false)}>Cancel</Button><Button variant="gold" loading={pending === "finalize-week"} onClick={() => void finalizeWeek()}>Confirm finalization</Button></div></Modal>
    <Modal open={!!userTarget} onClose={() => { if (!pending) setUserTarget(null); }} title={userTarget ? `Change status for ${userTarget.profile?.username ?? userTarget.id}` : "Change user status"} description="Submit the new status and a documented reason. Suspension also revokes server sessions."><label htmlFor="user-status" className="text-sm font-bold">New status</label><ModernSelect id="user-status" value={userStatus} onValueChange={setUserStatus} options={[{ value: "ACTIVE", label: "Active" }, { value: "SUSPENDED", label: "Suspended" }]} className="mt-2" /><label className="mt-4 block text-sm font-bold">Required reason<textarea value={userReason} onChange={(event) => setUserReason(event.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" /></label>{actionError && <p role="alert" className="mt-2 text-sm text-danger">{actionError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={!!pending} onClick={() => setUserTarget(null)}>Cancel</Button><Button variant={userStatus === "SUSPENDED" ? "danger" : "primary"} loading={pending === `user-${userTarget?.id}`} onClick={() => void updateUserStatus()}>Confirm status change</Button></div></Modal>
  </AdminFrame>;
}

function AdminFrame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-canvas"><header className="admin-header border-b px-4 py-3 text-white sm:px-6"><div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3"><Brand inverse /><Badge tone="blue" className="border-white/20 bg-white/10 text-white">Administration</Badge><Link href="/app" className="ml-auto inline-flex min-h-11 items-center gap-2 text-sm font-bold"><ArrowLeft size={16} /> User workspace</Link></div></header><main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main></div>;
}

function CaseCard({ item, onReview }: { item: QueueCase; onReview: () => void }) {
  return <article className="surface-flat rounded-xl p-4"><div className="flex flex-wrap items-center gap-2"><Badge tone={item.queueKind === "Appeal" ? "gold" : "blue"}>{item.queueKind}</Badge><span className="break-all text-xs text-muted">{item.id} · {item.status ?? "Status not supplied"}</span></div><h3 className="mt-3 font-bold">{item.subject ?? item.title ?? item.reason ?? `${item.queueKind} ${item.id}`}</h3><p className="mt-2 text-sm text-muted">{item.summary ?? item.details ?? "No additional summary was supplied."}</p><p className="mt-2 text-xs text-muted">{item.createdAt ? formatDate(item.createdAt, { dateStyle: "medium", timeStyle: "short" }) : "Creation time not supplied"}</p><Button variant="outline" size="sm" className="mt-3" onClick={onReview}>Review case</Button></article>;
}

function normalizeFlags(flags: AdminOverview["featureFlags"]): AdminFeatureFlag[] {
  if (Array.isArray(flags)) return flags;
  return Object.entries(flags).map(([key, value]) => ({ key, value: { enabled: value } }));
}
function enabledValue(flag: AdminFeatureFlag): boolean | null {
  if (typeof flag.value === "boolean") return flag.value;
  if (flag.value && typeof flag.value === "object" && !Array.isArray(flag.value)) {
    const enabled = (flag.value as Record<string, unknown>).enabled;
    if (typeof enabled === "boolean") return enabled;
  }
  return null;
}
function formatDetails(details: unknown): string {
  if (typeof details === "string") return details;
  try { return JSON.stringify(details); } catch { return "Additional audit details were supplied."; }
}
