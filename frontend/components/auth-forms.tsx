"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Brand } from "@/components/brand";
import { ModernSelect } from "@/components/select";
import { Badge, Button, Card } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import type { RegistrationResult } from "@/lib/types";

const inputClass = "mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-primary";
const emailValid = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [show, setShow] = useState(false);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [requestError, setRequestError] = useState("");
  const [pending, setPending] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);

  useEffect(() => {
    if (mode === "register") setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, [mode]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (mode === "register" && name.trim().length < 2) next.name = "Enter a display name with at least 2 characters.";
    if (mode === "register" && !/^[a-zA-Z0-9_]{3,30}$/.test(username)) next.username = "Use 3–30 letters, numbers, or underscores.";
    if (mode === "register" && !timezone) next.timezone = "Choose your timezone.";
    if (!emailValid(email)) next.email = "Enter a valid email address.";
    if (password.length < (mode === "register" ? 12 : 1)) next.password = mode === "register" ? "Use at least 12 characters." : "Enter your password.";
    if (mode === "register" && !terms) next.terms = "Accept the accountability terms and privacy controls to continue.";
    setErrors(next);
    setRequestError("");
    if (Object.keys(next).length) return;
    setPending(true);
    try {
      if (mode === "login") {
        await api("/auth/login", { method: "POST", body: JSON.stringify({ email: email.trim(), password }) });
        queryClient.removeQueries({ queryKey: ["bootstrap"] });
        router.replace("/app");
      } else {
        const result = await api<RegistrationResult>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), password, name: name.trim(), username: username.trim(), timezone }),
        });
        queryClient.removeQueries({ queryKey: ["bootstrap"] });
        if (result.verificationRequired) setVerificationRequired(true);
        else router.replace("/onboarding");
      }
    } catch (error) {
      setRequestError(errorMessage(error, "The request could not be completed. Your entries are preserved."));
    } finally {
      setPending(false);
    }
  };

  if (verificationRequired) {
    return <AuthLayout><div role="status" className="rounded-2xl border border-success/30 bg-success/8 p-5"><CheckCircle2 className="text-success" /><h2 className="mt-3 text-2xl font-black">Check your email</h2><p className="mt-2 text-sm leading-relaxed text-muted">Your account was created and email verification is required. Open the verification link sent to <strong className="text-ink">{email}</strong>, then sign in.</p><div className="mt-5 flex flex-wrap gap-2"><Link href="/verify-email"><Button variant="outline">Enter a verification token</Button></Link><Link href="/login"><Button>Go to login</Button></Link></div></div></AuthLayout>;
  }

  return <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]"><div className="hero-grid hidden p-10 text-white lg:flex lg:flex-col"><Brand inverse /><div className="my-auto max-w-lg"><div className="eyebrow !text-[#A69AFF]">Secure account access</div><h1 className="mt-4 text-5xl font-black leading-tight tracking-tight">A quieter place to do what you said mattered.</h1><p className="mt-5 text-[#F1F2F8]/80">Sign in to your persistent commitments, focus records, privacy preferences, and self-reported outcomes. Authentication cookies are issued by the Honora API.</p><div className="mt-8 space-y-3 text-sm text-[#F1F2F8]">{["Your password is sent only to the authentication endpoint", "No payment or public profile is required", "Your workspace loads only after session confirmation"].map((item) => <div key={item} className="flex gap-3"><CheckCircle2 className="text-[#A69AFF]" size={18} />{item}</div>)}</div></div><Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold"><ArrowLeft size={16} /> Back to Honora</Link></div>
    <main id="main-content" className="grid place-items-center px-5 py-8 sm:px-10"><div className="auth-panel w-full max-w-md p-5 sm:p-8"><div className="mb-8 lg:hidden"><Brand /></div><Badge tone="blue">Honora account</Badge><h2 className="mt-4 text-3xl font-black tracking-tight">{mode === "login" ? "Welcome back" : "Start with one honest commitment"}</h2><p className="mt-2 text-sm text-muted">{mode === "login" ? "Enter your account credentials to open your workspace." : "Create your account with a unique username and your local timezone."}</p><form onSubmit={(event) => void submit(event)} noValidate className="mt-7">
      {mode === "register" && <>
        <Field id="name" label="Display name" error={errors.name}><input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className={inputClass} aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} placeholder="Your name" /></Field>
        <Field id="username" label="Username" error={errors.username}><input id="username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" className={inputClass} aria-invalid={!!errors.username} aria-describedby={errors.username ? "username-error" : undefined} placeholder="your-username" /></Field>
      </>}
      <Field id="email" label="Email" error={errors.email}><div className="relative"><Mail className="absolute left-3 top-5 text-muted" size={17} /><input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className={`${inputClass} pl-10`} aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} placeholder="you@example.com" /></div></Field>
      <Field id="password" label="Password" error={errors.password}><div className="relative"><LockKeyhole className="absolute left-3 top-5 text-muted" size={17} /><input id="password" type={show ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} className={`${inputClass} pl-10 pr-12`} aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} placeholder={mode === "register" ? "At least 12 characters" : "Your password"} /><button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1 top-2 grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-canvas">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></Field>
      {mode === "register" && <Field id="timezone" label="Timezone" error={errors.timezone}><ModernSelect id="timezone" value={timezone} onValueChange={setTimezone} options={[...["UTC", "America/Toronto", "America/New_York", "Europe/London", "Asia/Kolkata"].map((item) => ({ value: item, label: item })), ...(!["UTC", "America/Toronto", "America/New_York", "Europe/London", "Asia/Kolkata"].includes(timezone) ? [{ value: timezone, label: timezone }] : [])]} className={inputClass} aria-invalid={!!errors.timezone} aria-describedby={errors.timezone ? "timezone-error" : undefined} /></Field>}
      {mode === "login" ? <div className="mt-3 flex justify-end"><Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">Forgot password?</Link></div> : <label className="mt-5 flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} className="mt-1 h-5 w-5 accent-primary" aria-describedby={errors.terms ? "terms-error" : undefined} /><span>I agree to the accountability terms and understand that public activity, AI processing, and financial consent are separate choices.</span></label>}
      {errors.terms && <p id="terms-error" role="alert" className="mt-1 text-xs text-danger">{errors.terms}</p>}
      {requestError && <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{requestError}</p>}
      <Button type="submit" loading={pending} className="mt-5 w-full">{mode === "login" ? "Sign in" : "Create account"}<ArrowRight size={17} /></Button>
    </form><p className="mt-6 text-center text-sm text-muted">{mode === "login" ? "New to Honora?" : "Already have an account?"} <Link href={mode === "login" ? "/register" : "/login"} className="inline-flex min-h-11 items-center font-bold text-primary hover:underline">{mode === "login" ? "Create an account" : "Log in"}</Link></p>{mode === "login" && <Link href="/verify-email" className="mx-auto flex min-h-11 items-center justify-center text-sm font-semibold text-muted hover:text-primary">Verify your email</Link>}</div></main></div>;
}

function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main id="main-content" className="grid min-h-dvh place-items-center px-5 py-8"><Card className="w-full max-w-md"><Brand /><div className="mt-8">{children}</div></Card></main>;
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return <div className="mb-4"><label htmlFor={id} className="text-sm font-bold">{label}</label>{children}{error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger">{error}</p>}</div>;
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!emailValid(email)) { setError("Enter a valid email address."); return; }
    setError(""); setPending(true);
    try {
      await api("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email: email.trim() }) });
      setDone(true);
    } catch (caught) {
      setError(errorMessage(caught, "The recovery request failed. Your email is preserved."));
    } finally { setPending(false); }
  };
  return <AuthLayout><Badge tone="blue">Account recovery</Badge><h1 className="mt-4 text-3xl font-black">Reset your password</h1><p className="mt-2 text-sm text-muted">Request a password reset link for your account email.</p>{done ? <div role="status" className="mt-6 rounded-2xl border border-success/30 bg-success/8 p-5"><CheckCircle2 className="text-success" /><h2 className="mt-3 font-bold">Recovery request accepted</h2><p className="mt-2 text-sm text-muted">If the account is eligible for recovery, reset instructions will be sent to <strong>{email}</strong>. Use the link or enter its token on the reset screen.</p><div className="mt-5 flex flex-wrap gap-2"><Link href="/reset-password"><Button variant="outline">Enter reset token</Button></Link><Link href="/login"><Button>Return to login</Button></Link></div></div> : <form onSubmit={(event) => void submit(event)} noValidate className="mt-6"><Field id="recovery-email" label="Account email" error={error}><input id="recovery-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} aria-invalid={!!error} aria-describedby={error ? "recovery-email-error" : undefined} placeholder="you@example.com" /></Field><Button type="submit" loading={pending} className="w-full">Send recovery instructions</Button></form>}<Link href="/login" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={16} /> Back to login</Link></AuthLayout>;
}

export function VerifyEmailForm({ initialToken = "" }: { initialToken?: string }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(initialToken);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [verified, setVerified] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token.trim()) { setError("Enter the verification token from your email."); return; }
    setPending(true); setError("");
    try {
      await api("/auth/verify-email", { method: "POST", body: JSON.stringify({ token: token.trim() }) });
      queryClient.removeQueries({ queryKey: ["bootstrap"] });
      setVerified(true);
    } catch (caught) { setError(errorMessage(caught, "Email verification failed. The token is preserved.")); }
    finally { setPending(false); }
  };
  return <AuthLayout><Badge tone="blue">Email verification</Badge><h1 className="mt-4 text-3xl font-black">Verify your email</h1>{verified ? <div role="status" className="mt-6 rounded-2xl border border-success/30 bg-success/8 p-5"><CheckCircle2 className="text-success" /><h2 className="mt-3 font-bold">Email verified</h2><p className="mt-2 text-sm text-muted">The API confirmed your email verification and authenticated session. Continue with account setup or open your workspace.</p><div className="mt-5 flex flex-wrap gap-2"><Link href="/onboarding"><Button>Continue account setup</Button></Link><Link href="/app"><Button variant="outline">Open workspace</Button></Link></div></div> : <form onSubmit={(event) => void submit(event)} className="mt-6"><p className="text-sm text-muted">Paste the token from your verification link. The API will validate it before confirming this screen.</p><Field id="verification-token" label="Verification token" error={error}><input id="verification-token" value={token} onChange={(event) => setToken(event.target.value)} className={inputClass} autoComplete="off" /></Field><Button type="submit" loading={pending} className="w-full">Verify email</Button></form>}<Link href="/login" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={16} /> Back to login</Link></AuthLayout>;
}

export function ResetPasswordForm({ initialToken = "" }: { initialToken?: string }) {
  const router = useRouter();
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token.trim()) { setError("Enter the reset token from your recovery email."); return; }
    if (password.length < 12) { setError("Use at least 12 characters for the new password."); return; }
    if (password !== confirmation) { setError("The password confirmation does not match."); return; }
    setPending(true); setError("");
    try {
      await api("/auth/reset-password", { method: "POST", body: JSON.stringify({ token: token.trim(), password }) });
      router.replace("/login");
    } catch (caught) { setError(errorMessage(caught, "Password reset failed. Your entries are preserved.")); }
    finally { setPending(false); }
  };
  return <AuthLayout><Badge tone="blue">Choose a new password</Badge><h1 className="mt-4 text-3xl font-black">Reset your password</h1><p className="mt-2 text-sm text-muted">The API must accept your reset token before your password is changed.</p><form onSubmit={(event) => void submit(event)} className="mt-6"><Field id="reset-token" label="Reset token"><input id="reset-token" value={token} onChange={(event) => setToken(event.target.value)} className={inputClass} autoComplete="off" /></Field><Field id="new-password" label="New password"><input id="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} autoComplete="new-password" /></Field><Field id="confirm-password" label="Confirm new password"><input id="confirm-password" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClass} autoComplete="new-password" /></Field>{error && <p role="alert" className="mb-4 rounded-xl border border-danger/30 bg-danger/8 p-3 text-sm text-danger">{error}</p>}<Button type="submit" loading={pending} className="w-full">Reset password</Button></form><Link href="/login" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft size={16} /> Back to login</Link></AuthLayout>;
}
