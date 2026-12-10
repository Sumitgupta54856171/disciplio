import type { Metadata } from "next";
import { AppProviders } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Honora — Build Discipline. Earn Honor.", template: "%s · Honora" },
  description: "A transparent accountability, focus, and reputation workspace for voluntary commitments and honest outcomes.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><a href="#main-content" className="fixed left-3 top-3 z-[110] -translate-y-24 rounded-lg bg-primary px-4 py-3 font-semibold text-on-primary focus:translate-y-0">Skip to content</a><AppProviders>{children}</AppProviders></body></html>;
}
