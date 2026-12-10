"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ResetPasswordForm } from "@/components/auth-forms";
import { LoadingState } from "@/components/ui";

function ResetScreen() {
  const token = useSearchParams().get("token") ?? "";
  return <ResetPasswordForm key={token} initialToken={token} />;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main id="main-content" className="mx-auto max-w-md"><LoadingState label="Loading password reset" /></main>}><ResetScreen /></Suspense>;
}
