"use client";

import { ArrowRight, Bell, Check, CheckCheck, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLiveData, useToast } from "@/components/providers";
import { Badge, Button, EmptyState, PageHeader } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";

export default function NotificationsPage() {
  const { data, mutate } = useLiveData();
  const { toast } = useToast();
  const [tab, setTab] = useState<"Unread" | "All">("Unread");
  const [pending, setPending] = useState<string | null>(null);
  const notifications = data.notifications.filter((item) => tab === "All" || !item.read);
  const markRead = async (id: string) => {
    setPending(id);
    try { await mutate(`/notifications/${id}/read`, "PATCH"); toast("Notification marked read and confirmed by the API."); }
    catch (error) { toast(errorMessage(error, "Read state not confirmed."), "error"); }
    finally { setPending(null); }
  };

  return <>
    <PageHeader title="Notifications" description="Deadline, badge, weekly-reset, challenge, and review updates with direct destinations. Records are keyed by server ID to avoid duplicates after refresh." actions={<Link href="/app/settings"><Button variant="outline"><Settings2 size={16} /> Preferences</Button></Link>} />
    <div className="mb-5 flex items-center gap-2"><div role="tablist" aria-label="Notification views" className="flex rounded-xl border border-line bg-surface p-1 shadow-[var(--depth-inset)]">{(["Unread", "All"] as const).map((item) => <button key={item} role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={cn("min-h-11 rounded-lg px-4 text-sm font-bold", tab === item ? "bg-primary text-on-primary" : "text-muted")}>{item}</button>)}</div><Badge tone="gold">{data.notifications.filter((item) => !item.read).length} unread</Badge></div>
    {notifications.length ? <div className="surface overflow-hidden">{notifications.map((notification) => <article key={notification.id} className={cn("grid gap-3 border-b border-line p-4 last:border-0 sm:grid-cols-[2.5rem_1fr_auto] sm:items-start", !notification.read && "bg-primary/5")}><span className="icon-tile grid h-10 w-10 place-items-center rounded-xl text-primary"><Bell size={18} /></span><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-sm font-bold">{notification.title}</h2>{!notification.read && <Badge tone="blue">Unread</Badge>}</div><p className="mt-1 text-sm text-muted">{notification.body}</p><p className="mt-2 text-xs text-muted">{notification.type} · {formatDate(notification.createdAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p><div className="mt-2 flex flex-wrap gap-2">{notification.href && <Link href={notification.href} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold text-primary hover:underline">Open destination <ArrowRight size={14} /></Link>}{!notification.read && <Button variant="ghost" size="sm" loading={pending === notification.id} onClick={() => void markRead(notification.id)}><Check size={15} /> Mark read</Button>}</div></div><span className="hidden sm:block">{notification.read && <CheckCheck className="text-muted" size={18} aria-label="Read" />}</span></article>)}</div> : <EmptyState icon={<CheckCheck size={25} />} title={tab === "Unread" ? "You're all caught up" : "No notifications yet"} description={tab === "Unread" ? "No unread notifications remain in your current account data. Switch to All to review earlier updates." : "The API has returned no notifications for this account. New account updates will appear here."} action={tab === "Unread" && data.notifications.length ? <Button variant="outline" onClick={() => setTab("All")}>View all notifications</Button> : undefined} />}
  </>;
}
