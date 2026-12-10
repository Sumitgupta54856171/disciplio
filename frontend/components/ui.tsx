"use client";

import { CheckCircle2, CloudOff, X } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "gold";
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: ButtonVariant; size?: "sm" | "default" | "icon"; loading?: boolean }
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = "primary", size = "default", loading = false, className, children, disabled, type = "button", ...props }, ref) {
  const variants: Record<ButtonVariant, string> = {
    primary: "button-primary bg-primary text-on-primary border-primary",
    secondary: "button-secondary bg-surface text-ink border-line hover:border-primary/40",
    outline: "button-outline bg-surface text-primary border-primary/35 hover:bg-primary/8",
    ghost: "button-ghost bg-surface/70 text-muted border-line/70 hover:text-ink",
    danger: "button-danger bg-danger border-danger",
    gold: "button-gold bg-gold border-gold",
  };
  return <button ref={ref} type={type} {...props} disabled={disabled || loading} aria-busy={loading || undefined} className={cn("button-3d inline-flex min-h-11 max-w-full shrink-0 items-center justify-center gap-2 rounded-xl border px-4 text-center text-sm font-semibold disabled:opacity-50", `button-${variant}`, variants[variant], size === "sm" && "min-h-11 px-3 text-xs", size === "icon" && "h-11 w-11 px-0", className)}>{loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />}{children}</button>;
});

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn("surface p-5 sm:p-6", className)}>{children}</div>;
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "green" | "gold" | "red" | "blue"; className?: string }) {
  const tones = { neutral: "border-line bg-canvas text-muted", green: "badge-success border-success/35 bg-success/10", gold: "badge-gold border-gold/45 bg-gold/20", red: "badge-danger border-danger/35 bg-danger/10", blue: "border-primary/30 bg-primary/10 text-primary" };
  return <span className={cn("badge-3d inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.7rem] font-bold leading-none", tones[tone], className)}>{children}</span>;
}

export function Modal({ open, onClose, title, description, children, wide = false }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  const titleId = useId();
  const descriptionId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => closeRef.current?.focus(), 0);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="modal-backdrop fixed inset-0 z-80 grid place-items-end overflow-y-auto p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:place-items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} className={cn("modal-panel max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border bg-surface p-5 text-ink sm:rounded-3xl sm:p-6", wide ? "max-w-3xl" : "max-w-lg")}>
        <div className="mb-5 flex items-start gap-4">
          <div className="min-w-0 flex-1"><h2 id={titleId} className="text-xl font-bold tracking-tight">{title}</h2>{description && <p id={descriptionId} className="mt-1 text-sm text-muted">{description}</p>}</div>
          <Button ref={closeRef} variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose}><X size={20} /></Button>
        </div>
        {children}
      </section>
    </div>, document.body,
  );
}

export function Toast({ message, tone = "success", onDismiss }: { message: string; tone?: "success" | "error" | "info"; onDismiss: () => void }) {
  return <div role={tone === "error" ? "alert" : "status"} className={`toast-3d toast-${tone} pointer-events-auto flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-sm text-ink`}>
    {tone === "success" ? <CheckCircle2 className="mt-0.5 shrink-0 text-success" size={18} /> : <CloudOff className={`mt-0.5 shrink-0 ${tone === "error" ? "text-danger" : "text-primary"}`} size={18} />}
    <span className="min-w-0 flex-1 break-words">{message}</span>
    <button className="icon-button-3d -m-2 ml-0 grid min-h-11 min-w-11 place-items-center rounded-xl border border-line/60 bg-surface text-muted hover:text-ink" aria-label="Dismiss notification" onClick={onDismiss}><X size={17} /></button>
  </div>;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="surface-flat empty-state flex min-h-48 flex-col items-center justify-center px-5 py-8 text-center"><div className="icon-tile mb-3 grid h-12 w-12 place-items-center rounded-2xl text-primary">{icon}</div><h3 className="font-bold">{title}</h3><p className="mt-1 max-w-md text-sm text-muted">{description}</p>{action && <div className="mt-4">{action}</div>}</div>;
}

export function OfflineState({ onRetry }: { onRetry: () => void }) {
  return <EmptyState title="The API could not be reached" description="No current account data is available and no server change was confirmed. Check your connection and retry." action={<Button variant="outline" onClick={onRetry}>Retry connection</Button>} />;
}

export function Skeleton({ className }: { className?: string }) { return <div aria-hidden="true" className={cn("skeleton-3d animate-pulse rounded-xl", className)} /> }
export function LoadingState({ label = "Loading your workspace" }: { label?: string }) { return <div role="status" className="p-6"><span className="sr-only">{label}</span><Skeleton className="mb-4 h-8 w-2/5" /><div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div><Skeleton className="mt-4 h-72" /></div> }

export function MetricCard({ label, value, detail, icon }: { label: string; value: ReactNode; detail?: ReactNode; icon?: ReactNode }) {
  return <Card className="metric-card p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><span className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>{icon && <span className="icon-tile grid h-9 w-9 shrink-0 place-items-center rounded-xl text-primary">{icon}</span>}</div><div className="mt-3 text-2xl font-extrabold tabular tracking-tight sm:text-3xl">{value}</div>{detail && <div className="mt-1 text-xs text-muted">{detail}</div>}</Card>;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description: string; actions?: ReactNode }) {
  return <header className="mb-6 flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="eyebrow mb-2">{eyebrow || "Honora workspace"}</div><h1 className="text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm text-muted">{description}</p></div>{actions && <div className="flex max-w-full min-w-0 flex-wrap gap-2">{actions}</div>}</header>;
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const text = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return <span role="img" aria-label={`${name} avatar`} className={cn("avatar-3d inline-grid shrink-0 place-items-center rounded-full text-primary", size === "sm" ? "h-9 w-9 text-xs" : size === "lg" ? "h-20 w-20 text-2xl" : "h-11 w-11 text-sm")}>{text}</span>;
}
