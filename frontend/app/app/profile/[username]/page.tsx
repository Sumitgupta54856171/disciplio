"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CalendarDays, Edit3, Eye, Flame, LockKeyhole, Medal, Trophy } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BadgeMedal } from "@/components/badge-medal";
import { useLiveData, useToast } from "@/components/providers";
import { Avatar, Badge, Button, Card, EmptyState, LoadingState, MetricCard, Modal, PageHeader } from "@/components/ui";
import { api, errorMessage, isApiError } from "@/lib/api";
import type { Mission, Post, PublicProfileResponse } from "@/lib/types";
import { formatDate, formatMinutes } from "@/lib/utils";

interface ProfileBadgeView { id: string; name: string; rank?: number; earnedAt?: string }
interface ProfileView {
  name: string;
  username: string;
  bio: string;
  country: string | null;
  level: number | null;
  xp: number | null;
  weeklyRank: number | null;
  streak: number | null;
  longestStreak: number | null;
  focusMinutesWeek: number | null;
  showStats: boolean;
  badges: ProfileBadgeView[] | null;
  posts: Post[] | undefined;
}

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  const router = useRouter();
  const { data, mutate } = useLiveData();
  const { toast } = useToast();
  const own = params.username === data.profile.username;
  const query = useQuery({
    queryKey: ["profile", params.username],
    queryFn: () => api<PublicProfileResponse>(`/profiles/${encodeURIComponent(params.username)}`),
    enabled: !own,
    retry: false,
  });
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(data.profile.name);
  const [bio, setBio] = useState(data.profile.bio ?? "");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!own) return;
    setName(data.profile.name);
    setBio(data.profile.bio ?? "");
  }, [own, data.profile.name, data.profile.bio]);
  useEffect(() => { if (isApiError(query.error, 401)) router.replace("/login"); }, [query.error, router]);

  const save = async () => {
    if (name.trim().length < 2 || bio.trim().length < 10) { setEditError("Use at least 2 characters for your name and 10 for your bio."); return; }
    setSaving(true); setEditError("");
    try {
      await mutate("/me/profile", "PATCH", { name: name.trim(), bio: bio.trim() });
      setEditOpen(false);
      toast("Profile changes saved and confirmed by the API.");
    } catch (error) {
      setEditError(errorMessage(error, "Profile changes were not confirmed. Your edits are preserved."));
    } finally { setSaving(false); }
  };

  if (!own && query.isPending) return <LoadingState label="Loading public profile" />;
  if (!own && (query.isError || !query.data)) {
    const privateProfile = isApiError(query.error, 403) || isApiError(query.error, 404);
    return <EmptyState icon={privateProfile ? <LockKeyhole /> : <AlertCircle />} title={privateProfile ? "Profile unavailable" : "Profile could not be loaded"} description={privateProfile ? "This profile does not exist, is private, or is not available to your account. No private records are exposed." : errorMessage(query.error, "The profile response was empty.")} action={privateProfile ? <Link href={`/app/profile/${data.profile.username}`}><Button variant="outline">Open your profile</Button></Link> : <Button loading={query.isFetching} onClick={() => void query.refetch()}>Retry</Button>} />;
  }

  const response = own ? null : query.data!;
  const otherStats = response?.stats;
  const view: ProfileView = own ? {
    name: data.profile.name,
    username: data.profile.username,
    bio: data.profile.bio ?? "",
    country: data.profile.country,
    level: data.profile.level,
    xp: data.profile.xp,
    weeklyRank: data.profile.weeklyRank,
    streak: data.profile.streak,
    longestStreak: data.profile.longestStreak,
    focusMinutesWeek: data.stats.focusMinutesWeek,
    showStats: data.settings.showStats,
    badges: data.badges.placement.filter((badge) => badge.unlocked).map((badge) => ({ id: badge.id, name: badge.name, rank: badge.rank, earnedAt: badge.earnedAt })),
    posts: data.posts.filter((post) => post.author.username === data.profile.username && post.visibility.toUpperCase() === "PUBLIC"),
  } : {
    name: response!.profile.name,
    username: response!.profile.username,
    bio: response!.profile.bio ?? "",
    country: response!.profile.country,
    level: otherStats?.level ?? null,
    xp: otherStats?.xp ?? null,
    weeklyRank: otherStats?.weeklyRank ?? null,
    streak: otherStats?.streak ?? null,
    longestStreak: otherStats?.longestStreak ?? null,
    focusMinutesWeek: null,
    showStats: otherStats !== null && otherStats !== undefined,
    badges: otherStats ? response!.badges.map((badge) => ({ id: badge.code, name: badge.name, rank: badge.rank, earnedAt: badge.earnedAt })) : null,
    posts: response!.posts,
  };
  const recentDays = own ? buildRecentDays(data.missions) : [];
  const hasRecentCompletions = recentDays.some((day) => day.active);

  return <>
    <PageHeader eyebrow={own ? `Own profile · ${data.settings.publicProfile ? "public" : "currently private"}` : "Public profile"} title={own ? "Public reputation, on your terms" : `@${view.username}`} description="Only permitted stats and public content appear here. Billing, private reflections, evidence, and review details never belong on a public profile." actions={own ? <><Button variant="outline" onClick={() => { setEditOpen(true); setEditError(""); }}><Edit3 size={16} /> Edit profile</Button><Link href="/app/settings"><Button variant="secondary"><LockKeyhole size={16} /> Privacy settings</Button></Link></> : undefined} />
    <Card className="hero-grid text-white"><div className="flex flex-col gap-5 sm:flex-row sm:items-center"><span className="hero-glass grid h-24 w-24 place-items-center rounded-full text-3xl font-black">{view.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span><div className="flex-1"><div className="flex flex-wrap items-center gap-2"><h1 className="text-3xl font-black tracking-tight">{view.name}</h1>{view.level !== null && <Badge tone="gold" className="border-white/20 bg-white/10 text-white">Level {view.level}</Badge>}</div><p className="mt-1 text-sm text-[#F1F2F8]/75">@{view.username}{view.country ? ` · ${view.country}` : ""}</p><p className="mt-3 max-w-xl text-sm leading-relaxed text-[#F1F2F8]/85">{view.bio || "No public bio has been added."}</p></div><div className="hero-glass rounded-2xl p-4 text-center">{view.xp !== null ? <><div className="text-2xl font-black tabular">{view.xp.toLocaleString()} XP</div><div className="text-xs text-[#F1F2F8]/75">Lifetime · not weekly rank</div></> : <div className="text-sm font-bold text-[#F1F2F8]/75">Statistics private</div>}</div></div></Card>
    {view.showStats ? <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label="Public weekly rank" value={view.weeklyRank ? `#${view.weeklyRank}` : "Unranked"} detail="Current provisional week" icon={<Trophy size={18} />} /><MetricCard label="Current streak" value={view.streak === null ? "Not shared" : `${view.streak} days`} detail={view.longestStreak === null ? "Longest streak not shared" : `Longest ${view.longestStreak} days`} icon={<Flame size={18} />} /><MetricCard label="Placement badges" value={view.badges ? view.badges.length : "Not shared"} detail="Permanent weekly awards" icon={<Medal size={18} />} /><MetricCard label="Focus this week" value={view.focusMinutesWeek === null ? "Not shared" : formatMinutes(view.focusMinutesWeek)} detail="Recorded, not verified work" icon={<Eye size={18} />} /></div> : <Card className="mt-5"><LockKeyhole className="text-primary" /><h2 className="mt-2 font-bold">Activity stats are private</h2><p className="text-sm text-muted">This profile does not share rank, streak, focus, and badge-count statistics.</p></Card>}
    <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1.2fr]">{own ? <Card><div className="flex items-center gap-2"><CalendarDays className="text-primary" /><h2 className="font-bold">Recent completion calendar</h2></div><p className="mt-2 text-xs text-muted">Last five weeks from current mission history · completed missions grouped by local mission date or due date.</p>{hasRecentCompletions ? <><div className="mt-4 grid grid-cols-7 gap-2" role="img" aria-label={`Completion calendar, ${recentDays.filter((day) => day.active).length} of the last 35 days contain a completion`}>{recentDays.map((day) => <span key={day.key} title={`${day.label}: ${day.active ? "completion recorded" : "no completion recorded"}`} className={`aspect-square rounded-md border shadow-[var(--depth-control)] ${day.active ? "border-primary bg-primary" : "border-line bg-canvas"}`} />)}</div><div className="mt-3 flex items-center gap-4 text-xs text-muted"><span className="flex items-center gap-1"><i className="h-3 w-3 rounded bg-primary" /> Completion</span><span className="flex items-center gap-1"><i className="h-3 w-3 rounded border border-line bg-canvas" /> No completion</span></div></> : <div className="mt-4"><EmptyState title="No recent completions" description="No completed mission falls within the last five weeks of current account history." /></div>}<p className="mt-3 text-xs text-muted">A blank day is not a moral judgment. Dates follow the available mission data.</p></Card> : <Card><LockKeyhole className="text-primary" /><h2 className="mt-3 font-bold">Private activity stays private</h2><p className="mt-2 text-sm text-muted">Daily mission history is available only on your own profile. This public view includes only records explicitly returned by the profiles endpoint.</p></Card>}
      <Card><div className="flex items-center justify-between"><h2 className="font-bold">Public badge shelf</h2>{own && <Link href="/app/badges" className="inline-flex min-h-11 items-center text-sm font-bold text-primary">View all</Link>}</div>{view.badges ? view.badges.length ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{view.badges.map((badge) => <div key={badge.id} className="rounded-xl border border-line p-3 text-center"><div className="w-fit mx-auto"><BadgeMedal name={badge.name} rank={badge.rank} size="sm" /></div><div className="mt-2 break-words text-xs font-bold">{badge.name}</div>{badge.earnedAt && <div className="mt-1 text-[10px] text-muted">{formatDate(badge.earnedAt)}</div>}</div>)}</div> : <div className="mt-4"><EmptyState title="No earned placement badges" description="No finalized weekly placement awards are available for this profile." /></div> : <div className="mt-4"><EmptyState title="Badge shelf not shared" description="This profile response does not include public badge details." /></div>}<p className="mt-4 text-xs text-muted">General achievements are separate and do not affect annual placement.</p></Card></div>
    <section className="mt-6"><h2 className="mb-4 text-xl font-black">Public posts</h2>{view.posts === undefined ? <EmptyState title="Public posts not included" description="This profile response does not include a public post collection." /> : view.posts.length ? <div className="space-y-4">{view.posts.map((post) => <Card key={post.id}><div className="flex items-center gap-3"><Avatar name={post.author.name} size="sm" /><div className="min-w-0"><div className="break-words text-sm font-bold">{post.author.name}</div><div className="text-xs text-muted">{formatDate(post.createdAt)} · {post.visibility}</div></div></div><p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{post.body}</p></Card>)}</div> : <EmptyState title="No public posts" description="No public posts are available for this profile." action={own ? <Link href="/app/feed"><Button>Open social feed</Button></Link> : undefined} />}</section>
    <Modal open={editOpen} onClose={() => { if (!saving) setEditOpen(false); }} title="Edit public profile" description="Changes are submitted through PATCH /me/profile and confirmed by the API."><label className="text-sm font-bold">Display name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} className="mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-3" /></label><label className="mt-4 block text-sm font-bold">Public bio<textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={2000} rows={4} className="mt-2 w-full rounded-xl border border-line bg-surface p-3" /></label><p className="mt-2 text-xs text-muted">Never add private reflections, evidence, email, payment details, or review status. {bio.length}/2000</p>{editError && <p role="alert" className="mt-2 text-sm text-danger">{editError}</p>}<div className="modal-actions mt-5 flex justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={() => setEditOpen(false)}>Cancel</Button><Button loading={saving} onClick={() => void save()}>Save profile</Button></div></Modal>
  </>;
}

function buildRecentDays(missions: Mission[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 35 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (34 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const active = missions.some((mission) => {
      if (mission.status !== "COMPLETED") return false;
      if (mission.localDate) return mission.localDate === key;
      const due = new Date(mission.dueAt);
      return due.getFullYear() === date.getFullYear() && due.getMonth() === date.getMonth() && due.getDate() === date.getDate();
    });
    return { key, active, label: formatDate(date) };
  });
}
