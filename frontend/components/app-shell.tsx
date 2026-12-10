"use client";

import { AlertCircle, BarChart3, Bell, Bot, CalendarDays, ChevronRight, CircleDollarSign, Dumbbell, Home, LogIn, Menu, Medal, MessageCircle, Moon, Search, Settings, Shield, ShieldCheck, Sun, Target, Timer, Trophy, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Brand } from "@/components/brand";
import { ConnectivityBanner, useLiveDataState, useTheme } from "@/components/providers";
import { Avatar, Badge, Button, EmptyState, LoadingState, Modal } from "@/components/ui";
import type { Bootstrap } from "@/lib/types";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/missions", label: "Missions", icon: Target },
  { href: "/app/focus", label: "Focus studio", icon: Timer },
  { href: "/app/league", label: "Weekly league", icon: Trophy },
  { href: "/app/honor", label: "Honor score", icon: Shield },
  { href: "/app/badges", label: "Badge collection", icon: Medal },
  { href: "/app/hall-of-fame", label: "Hall of Fame", icon: Trophy },
  { href: "/app/feed", label: "Social feed", icon: MessageCircle },
  { href: "/app/challenges", label: "Challenges", icon: Dumbbell },
  { href: "/app/coach", label: "Coach", icon: Bot },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/notifications", label: "Notifications", icon: Bell },
  { href: "/app/billing", label: "Accountability & billing", icon: CircleDollarSign },
  { href: "/app/settings", label: "Settings", icon: Settings },
];
const mobileNav = [nav[0], nav[1], nav[2], nav[3]];

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const state = useLiveDataState();
  useEffect(() => {
    if (state.isUnauthenticated) router.replace("/login");
  }, [state.isUnauthenticated, router]);

  if (state.isUnauthenticated) {
    return <main id="main-content" className="grid min-h-dvh place-items-center bg-canvas px-5"><EmptyState icon={<LogIn />} title="Sign in to continue" description="Your session is not authenticated. Honora does not display account records until the server confirms your session." action={<Link href="/login"><Button>Go to login</Button></Link>} /></main>;
  }
  if (!state.data && state.error) {
    return <main id="main-content" className="grid min-h-dvh place-items-center bg-canvas px-5"><EmptyState icon={<AlertCircle />} title="Your workspace could not be loaded" description={state.error} action={<Button onClick={() => void state.refresh()} loading={state.isRefreshing}>Retry loading</Button>} /></main>;
  }
  if (!state.data) {
    return <main id="main-content" className="min-h-dvh bg-canvas"><div className="topbar-3d border-b border-line bg-surface px-5 py-4"><Brand /></div><LoadingState label="Loading your authenticated Honora workspace" /></main>;
  }
  return <AuthenticatedShell data={state.data}>{children}</AuthenticatedShell>;
}

function AuthenticatedShell({ data, children }: { data: Bootstrap; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { apiState } = useLiveDataState();
  const { theme, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const unread = data.notifications.filter((item) => !item.read).length;
  const profileHref = `/app/profile/${data.profile.username}`;
  const isActive = (href: string) => href === "/app" ? pathname === href : pathname.startsWith(href);
  const results = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [];
    const screens = nav.filter((item) => item.label.toLowerCase().includes(query)).map((item) => ({ href: item.href, label: item.label, detail: "Screen" }));
    const missions = data.missions.filter((item) => `${item.title} ${item.category}`.toLowerCase().includes(query)).slice(0, 5).map((item) => ({ href: `/app/missions/${item.id}`, label: item.title, detail: `${item.category} mission` }));
    return [...screens, ...missions].slice(0, 8);
  }, [search, data.missions]);
  const go = (href: string) => { setSearchOpen(false); setMenuOpen(false); setSearch(""); router.push(href); };

  return <div className="min-h-dvh bg-canvas text-ink">
    <aside className="nav-panel no-print fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface px-3 py-4 lg:flex">
      <div className="px-2"><Brand href="/app" /><Badge tone="blue" className="ml-2 mt-2">Your workspace</Badge></div>
      <nav aria-label="Main navigation" className="scrollbar-none mt-5 flex-1 space-y-1 overflow-y-auto pb-4">
        {nav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={cn("nav-link-3d flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold", isActive(href) ? "bg-primary text-on-primary" : "text-muted hover:bg-canvas hover:text-ink")}><Icon size={18} /><span>{label}</span>{label === "Notifications" && unread > 0 && <span className="ml-auto rounded-full bg-gold px-2 py-0.5 text-[10px] text-[#20243B]">{unread}</span>}</Link>)}
      </nav>
      <div className="border-t border-line pt-3">
        <Link href={profileHref} className={cn("nav-link-3d flex min-h-14 items-center gap-3 rounded-xl px-3", isActive(profileHref) ? "bg-primary/10 text-primary" : "hover:bg-canvas")}><Avatar name={data.profile.name} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{data.profile.name}</span><span className="block truncate text-xs text-muted">@{data.profile.username}</span></span><ChevronRight size={16} /></Link>
        <Link href="/admin" className="nav-link-3d mt-1 flex min-h-11 items-center gap-3 rounded-xl px-3 text-xs font-semibold text-muted hover:bg-canvas"><ShieldCheck size={17} /> Administration</Link>
      </div>
    </aside>

    <div className="lg:pl-64">
      <header className="topbar-3d no-print sticky top-0 z-30 border-b border-line bg-surface/95 px-4 py-2 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex min-w-0 max-w-[1500px] items-center gap-2">
          <div className="lg:hidden"><Brand compact href="/app" /></div>
          <div className="hidden items-center gap-2 text-xs font-semibold text-muted md:flex"><CalendarDays size={17} /><time suppressHydrationWarning dateTime={new Date().toISOString()}>{new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</time></div>
          <Badge tone={apiState === "online" ? "green" : "gold"} className="ml-auto hidden sm:inline-flex"><span className={cn("h-1.5 w-1.5 rounded-full", apiState === "online" ? "bg-success" : "bg-warning")} />{apiState === "online" ? "API synced" : apiState === "unauthenticated" ? "Session expired" : "Refresh needed"}</Badge>
          <div className="ml-auto sm:ml-0" />
          <Button variant="ghost" size="icon" aria-label="Search screens and missions" onClick={() => setSearchOpen(true)}><Search size={19} /></Button>
          <Link href="/app/notifications" aria-label={`Notifications, ${unread} unread`} className="icon-button-3d relative grid h-11 w-11 place-items-center rounded-xl border border-line/70 bg-surface text-muted hover:text-ink"><Bell size={19} />{unread > 0 && <span className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[9px] font-bold text-[#20243B]">{unread}</span>}</Link>
          <Button variant="ghost" size="icon" aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`} onClick={() => setTheme(theme === "light" ? "dark" : "light")}>{theme === "light" ? <Moon size={19} /> : <Sun size={19} />}</Button>
          <Link href={profileHref} aria-label="Open your profile" className="hidden h-11 place-items-center rounded-xl px-1 sm:grid"><Avatar name={data.profile.name} size="sm" /></Link>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open all screens menu" onClick={() => setMenuOpen(true)}><Menu size={20} /></Button>
        </div>
      </header>
      <main id="main-content" className="workspace-main mx-auto min-w-0 max-w-[1500px] px-4 pt-5 sm:px-6 sm:pt-7">
        <div className="mb-5"><ConnectivityBanner /></div>
        {children}
      </main>
    </div>

    <nav aria-label="Mobile navigation" className="mobile-nav-3d no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/97 pb-[env(safe-area-inset-bottom)] lg:hidden">
      {mobileNav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={cn("mobile-nav-link flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-center text-[10px] font-bold leading-tight", isActive(href) ? "text-primary" : "text-muted")}><Icon size={20} />{label === "Weekly league" ? "League" : label === "Focus studio" ? "Focus" : label}</Link>)}
      <Link href={profileHref} aria-current={isActive(profileHref) ? "page" : undefined} className={cn("mobile-nav-link flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-center text-[10px] font-bold leading-tight", isActive(profileHref) ? "text-primary" : "text-muted")}><User size={20} />Profile</Link>
    </nav>

    <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="All Honora screens" description="Navigate your authenticated workspace.">
      <nav className="grid gap-1 sm:grid-cols-2" aria-label="All application screens">{[...nav, { href: profileHref, label: "Public profile", icon: User }, { href: "/admin", label: "Administration", icon: ShieldCheck }].map(({ href, label, icon: Icon }) => <button key={href} onClick={() => go(href)} className={cn("flex min-h-12 items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold hover:bg-canvas", isActive(href) && "bg-primary/10 text-primary")}><Icon size={18} />{label}<ChevronRight className="ml-auto" size={16} /></button>)}</nav>
    </Modal>
    <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Search your workspace" description="Find a mission by title or jump to a screen.">
      <label htmlFor="global-search" className="sr-only">Search screens and missions</label><div className="relative"><Search className="absolute left-3 top-3.5 text-muted" size={18} /><input id="global-search" autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search missions or screens" className="min-h-12 w-full rounded-xl border border-line bg-canvas pl-10 pr-3 text-ink outline-none focus:border-primary" /></div>
      <div className="mt-3 min-h-24">{search && results.length === 0 ? <p className="p-4 text-sm text-muted">No matching screens or missions in your current data.</p> : !search ? <p className="p-4 text-sm text-muted">Start typing to search your current workspace data.</p> : results.map((result) => <button key={result.href} onClick={() => go(result.href)} className="flex min-h-14 w-full items-center rounded-xl px-3 text-left hover:bg-canvas"><span className="min-w-0"><span className="block break-words text-sm font-bold">{result.label}</span><span className="block text-xs text-muted">{result.detail}</span></span><ChevronRight className="ml-auto shrink-0" size={17} /></button>)}</div>
    </Modal>
  </div>;
}
