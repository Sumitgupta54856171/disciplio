"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Check, CircleDollarSign, FileQuestion, HeartHandshake, LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLiveData, useToast } from "@/components/providers";
import { Badge, Button, Card, EmptyState, LoadingState, PageHeader } from "@/components/ui";
import { api, errorMessage, isApiError } from "@/lib/api";
import type { BillingOverview, BillingPayment } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function BillingPage() {
  const router = useRouter();
  const { data, mutate } = useLiveData();
  const { toast } = useToast();
  const query = useQuery({ queryKey: ["billing"], queryFn: () => api<BillingOverview>("/billing"), retry: false });
  const [acknowledged, setAcknowledged] = useState(false);
  const [consentPending, setConsentPending] = useState(false);
  const [consentError, setConsentError] = useState("");
  useEffect(() => { if (isApiError(query.error, 401)) router.replace("/login"); }, [query.error, router]);
  const billing = query.data;
  const payments = billing?.payments ?? billing?.charges ?? [];
  const subscriptions = billing?.subscriptions ?? [];
  const consent = billing?.financialConsent ?? data.settings.financialConsent;
  const chargingEnabled = billing?.chargingEnabled ?? billing?.financialModeEnabled ?? billing?.enabled;

  const changeConsent = async () => {
    if (!consent && !acknowledged) { setConsentError("Read and acknowledge the terms before granting financial consent."); return; }
    setConsentPending(true); setConsentError("");
    try {
      await mutate("/settings", "PATCH", { financialConsent: !consent });
      await query.refetch();
      setAcknowledged(false);
      toast(consent ? "Financial consent withdrawal confirmed by the API." : "Financial consent confirmed by the API. No charge was created by this action.");
    } catch (error) {
      setConsentError(errorMessage(error, "The consent change was not confirmed. Your acknowledgment is preserved."));
    } finally { setConsentPending(false); }
  };

  return <>
    <PageHeader eyebrow="Optional accountability · server-provided status" title="Plain terms before any consent" description="Core Honora planning, focus, and recovery features do not require financial enrollment. Billing status and payment records come from your account API." actions={<Badge tone={chargingEnabled ? "gold" : "neutral"}><LockKeyhole size={12} /> {query.isPending ? "Loading billing status" : chargingEnabled ? "Charging enabled" : "Charging unavailable"}</Badge>} />
    <Card className="border-gold/40"><div className="flex flex-col gap-5 sm:flex-row sm:items-start"><CircleDollarSign className="shrink-0 text-gold" size={34} /><div><h2 className="text-2xl font-black">The $3 threshold policy reference</h2><p className="mt-3 text-sm leading-relaxed text-muted">Under the stated policy, an eligible, explicitly consenting adult's permanent Honor moving from 700 or above to below 700 could create <strong className="text-ink">one pending USD 3 candidate for that downward crossing</strong>. It would require notice, review, an appeal window, and legal/payment-provider approval. It is not a per-failed-task fee.</p><ul className="mt-5 grid gap-3 text-sm sm:grid-cols-2">{["No charge when a mission is completed", "No recurring charge for remaining below 700", "No charge from AI suspicion or timer inactivity", "No essential free-feature lockout after payment failure", "Consent can be withdrawn for future charges", "Corrections and reversals cancel invalid candidates"].map((item) => <li key={item} className="flex gap-2"><Check className="shrink-0 text-success" size={17} />{item}</li>)}</ul></div></div></Card>
    {query.isPending ? <LoadingState label="Loading billing status" /> : query.isError ? <div className="mt-5"><EmptyState icon={<AlertCircle />} title={isApiError(query.error, 401) ? "Sign in to view billing" : "Billing data could not be loaded"} description={errorMessage(query.error, "The billing request failed.")} action={isApiError(query.error, 401) ? <Link href="/login"><Button>Go to login</Button></Link> : <Button loading={query.isFetching} onClick={() => void query.refetch()}>Retry billing request</Button>} /></div> : <>
      <div className="mt-5 grid gap-5 lg:grid-cols-2"><Card><ShieldCheck className="text-primary" /><h2 className="mt-3 text-xl font-black">Financial consent & availability</h2><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted">Account consent</dt><dd className="font-bold">{consent ? "Granted" : "Not granted"}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Penalty candidates</dt><dd className="font-bold">{billing?.penaltyCandidatesEnabled ? "Enabled" : "Disabled"}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Charging</dt><dd className="font-bold">{chargingEnabled ? "Enabled" : "Unavailable"}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Consent version</dt><dd className="text-right font-bold">{billing?.consentVersion ?? "Not supplied"}</dd></div></dl>{(billing?.featureDisabled?.reason || billing?.message) && <p className="mt-3 rounded-xl bg-canvas p-3 text-sm text-muted">{billing?.featureDisabled?.reason ?? billing?.message}</p>}{!consent && <label className="mt-5 flex min-h-14 items-start gap-3 rounded-xl border border-line p-4 text-sm"><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1 h-5 w-5 accent-primary" /><span>I have read the threshold, notice, review, appeal, and availability terms and choose to record financial consent.</span></label>}{consentError && <p role="alert" className="mt-3 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{consentError}</p>}<Button variant={consent ? "danger" : "primary"} className="mt-4 w-full" loading={consentPending} onClick={() => void changeConsent()}>{consent ? "Withdraw financial consent" : "Grant financial consent"}</Button><p className="mt-2 text-xs text-muted">This calls PATCH /settings and confirms only the consent preference. It does not create a checkout, payment method, or charge.</p></Card>
        <div className="space-y-5"><Card><HeartHandshake className="text-primary" /><h2 className="mt-3 font-bold">Free recovery remains available</h2><p className="mt-2 text-sm text-muted">Reflect on a score event, choose a more feasible commitment, report honestly, and request corrections without enrolling in payments.</p><Link href="/app/honor"><Button variant="outline" className="mt-4">Open free recovery</Button></Link></Card><Card><FileQuestion className="text-primary" /><h2 className="mt-3 font-bold">Notice, review & appeal</h2><p className="mt-2 text-sm text-muted">Any candidate under the reference policy would first be pending and private. You could dispute the underlying score event before an authorized payment attempt.</p><Link href="/app/honor"><Button variant="secondary" className="mt-4">Review Honor events</Button></Link></Card></div></div>
      <section className="mt-6"><h2 className="mb-3 text-xl font-black">Payment history</h2>{payments.length ? <Card className="p-0"><p className="scroll-hint">Scroll horizontally to review the complete payment record.</p><div className="table-scroll" role="region" aria-label="Payment history; scroll horizontally on small screens" tabIndex={0}><table className="w-full min-w-[560px] text-sm"><thead className="bg-canvas text-xs text-muted"><tr><th className="p-3 text-left">Record</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Date</th><th className="p-3 text-right">Amount</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id} className="border-t border-line"><th className="p-3 text-left">{payment.description ?? payment.type ?? payment.id}</th><td className="p-3">{payment.status}</td><td className="p-3 text-muted">{payment.createdAt ? formatDate(payment.createdAt) : "Not supplied"}</td><td className="p-3 text-right font-bold">{formatAmount(payment)}</td></tr>)}</tbody></table></div></Card> : <EmptyState icon={<CircleDollarSign size={24} />} title="No payment records returned" description="The billing API returned no payment records for this account. No receipt or zero-value charge is invented." />}</section>
      {subscriptions.length > 0 && <section className="mt-6"><h2 className="mb-3 text-xl font-black">Subscriptions</h2><Card className="p-0"><p className="scroll-hint">Scroll horizontally to review the complete subscription record.</p><div className="table-scroll" role="region" aria-label="Subscriptions; scroll horizontally on small screens" tabIndex={0}><table className="w-full min-w-[480px] text-sm"><tbody>{subscriptions.map((subscription) => <tr key={subscription.id} className="border-b border-line last:border-0"><th className="p-3 text-left">{subscription.planCode ?? subscription.id}</th><td className="p-3">{subscription.status}</td><td className="p-3 text-muted">{subscription.periodEnd ? `Period ends ${formatDate(subscription.periodEnd)}` : "No period end supplied"}</td></tr>)}</tbody></table></div></Card></section>}
    </>}
    <div className="mt-5 rounded-xl border border-line bg-surface p-4 text-xs leading-relaxed text-muted shadow-[var(--depth-flat)]"><AlertCircle className="mr-2 inline text-warning" size={16} /> Legal eligibility, consumer protections, adult eligibility, penalty frequency, and payment-provider approval remain prerequisites for any financial enforcement. Honora does not sell rank boosts or paid placement.</div>
  </>;
}

function formatAmount(payment: BillingPayment): string {
  const minor = payment.amountMinor ?? payment.amountCents;
  const value = minor !== undefined ? minor / 100 : payment.amount;
  if (value === undefined) return "Not supplied";
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value)}${payment.currency ? ` ${payment.currency}` : ""}`;
}
