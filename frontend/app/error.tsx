"use client";
import { AlertCircle } from "lucide-react";
import { Button, EmptyState } from "@/components/ui";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main id="main-content" className="mx-auto grid min-h-dvh max-w-3xl place-items-center p-6"><EmptyState icon={<AlertCircle />} title="This screen could not be rendered" description="Try rendering the screen again or return to the dashboard. If you just submitted a change, refresh before retrying so it is not duplicated." action={<div className="flex gap-2"><Button onClick={reset}>Try again</Button><a className="link-control inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold" href="/app">Dashboard</a></div>} /></main>;
}
