"use client";

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { AlertCircle, RefreshCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Toast } from "@/components/ui";
import { api, isApiError } from "@/lib/api";
import type { Bootstrap } from "@/lib/types";

export type ApiState = "idle" | "connecting" | "online" | "error" | "unauthenticated";
type ToastTone = "success" | "error" | "info";
interface ToastItem { id: number; message: string; tone: ToastTone }

interface LiveDataState {
  data: Bootstrap | null;
  apiState: ApiState;
  isLoading: boolean;
  isRefreshing: boolean;
  isMutating: boolean;
  isUnauthenticated: boolean;
  lastSyncedAt: number;
  error: string | null;
  refresh: () => Promise<void>;
  mutate: <T>(path: string, method?: string, body?: unknown) => Promise<T>;
}
export type LiveData = Omit<LiveDataState, "data"> & { data: Bootstrap };
interface ToastContextValue { toast: (message: string, tone?: ToastTone) => void }
interface ThemeContextValue { theme: "light" | "dark"; setTheme: (theme: "light" | "dark") => void }

const LiveDataContext = createContext<LiveDataState | null>(null);
const ToastContext = createContext<ToastContextValue | null>(null);
const ThemeContext = createContext<ThemeContextValue | null>(null);

function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const saved = window.localStorage.getItem("honora-theme");
    if (saved === "dark" || saved === "light") setTheme(saved);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem("honora-theme", theme);
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 5500);
  }, []);
  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast-region pointer-events-none fixed z-[100] flex flex-col gap-3" aria-live="polite" aria-atomic="false">
        {items.map((item) => (
          <Toast key={item.id} message={item.message} tone={item.tone} onDismiss={() => setItems((current) => current.filter((other) => other.id !== item.id))} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function requiresSession(pathname: string): boolean {
  return pathname === "/app" || pathname.startsWith("/app/") || pathname === "/admin" || pathname === "/onboarding";
}

function LiveDataProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const enabled = requiresSession(pathname);
  const [mutations, setMutations] = useState(0);
  const query = useQuery({
    queryKey: ["bootstrap"],
    queryFn: () => api<Bootstrap>("/bootstrap"),
    enabled,
    retry: false,
    staleTime: 0,
  });
  const refresh = useCallback(async () => { await query.refetch(); }, [query.refetch]);
  const mutate = useCallback(async <T,>(path: string, method = "POST", body?: unknown): Promise<T> => {
    setMutations((count) => count + 1);
    try {
      const result = await api<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
      await query.refetch();
      return result;
    } catch (error) {
      if (isApiError(error, 401)) router.replace("/login");
      throw error;
    } finally {
      setMutations((count) => Math.max(0, count - 1));
    }
  }, [query.refetch, router]);
  const isUnauthenticated = isApiError(query.error, 401);
  const apiState: ApiState = !enabled ? "idle" : isUnauthenticated ? "unauthenticated" : query.isError ? "error" : query.data ? "online" : "connecting";
  const value = useMemo<LiveDataState>(() => ({
    data: query.data ?? null,
    apiState,
    isLoading: enabled && query.isPending,
    isRefreshing: query.isFetching,
    isMutating: mutations > 0,
    isUnauthenticated,
    lastSyncedAt: query.dataUpdatedAt,
    error: query.error instanceof Error ? query.error.message : null,
    refresh,
    mutate,
  }), [enabled, query.data, query.dataUpdatedAt, query.error, query.isFetching, query.isPending, apiState, isUnauthenticated, mutations, refresh, mutate]);
  return <LiveDataContext.Provider value={value}>{children}</LiveDataContext.Provider>;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }));
  return <QueryClientProvider client={queryClient}><ThemeProvider><ToastProvider><LiveDataProvider>{children}</LiveDataProvider></ToastProvider></ThemeProvider></QueryClientProvider>;
}

export function useLiveDataState(): LiveDataState {
  const value = useContext(LiveDataContext);
  if (!value) throw new Error("useLiveDataState must be used within AppProviders");
  return value;
}

export function useLiveData(): LiveData {
  const value = useLiveDataState();
  if (!value.data) throw new Error("Live workspace data is not ready");
  return { ...value, data: value.data };
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used within AppProviders");
  return value;
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used within AppProviders");
  return value;
}

export function ConnectivityBanner() {
  const { data, apiState, error, refresh, isRefreshing } = useLiveDataState();
  if (!data || apiState === "online" || apiState === "idle" || apiState === "connecting") return null;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-warning/35 bg-warning/8 px-3 py-2 text-xs text-ink sm:flex-row sm:items-center" role="alert">
      <AlertCircle size={16} className="shrink-0 text-warning" />
      <span className="flex-1">{apiState === "unauthenticated" ? "Your session has expired. Sign in again before making changes." : error || "The latest refresh failed. Previously fetched data is still shown; retry before relying on it."}</span>
      {apiState === "error" && <button onClick={() => void refresh()} disabled={isRefreshing} className="control-3d inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 font-semibold text-primary disabled:opacity-50"><RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} /> Retry</button>}
    </div>
  );
}
