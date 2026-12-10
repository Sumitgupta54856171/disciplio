"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { VerifyEmailForm } from "@/components/auth-forms";
import { LoadingState } from "@/components/ui";

function VerificationScreen() {
  const token = useSearchParams().get("token") ?? "";
  return <VerifyEmailForm key={token} initialToken={token} />;
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<main id="main-content" className="mx-auto max-w-md"><LoadingState label="Loading email verification" /></main>}><VerificationScreen /></Suspense>;
}
