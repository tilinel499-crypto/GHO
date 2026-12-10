import { useEffect, useRef, useState } from "react";

interface ApiPollingOptions {
  enabled?: boolean;
  intervalMs?: number;
  canRefresh?: () => boolean;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "No se pudieron actualizar los datos del servidor.";
}

export function useApiPolling(refresh: () => Promise<void>, { enabled = true, intervalMs = 60_000, canRefresh }: ApiPollingOptions = {}) {
  const refreshRef = useRef(refresh);
  const canRefreshRef = useRef(canRefresh);
  const inFlightRef = useRef(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    refreshRef.current = refresh;
    canRefreshRef.current = canRefresh;
  }, [canRefresh, refresh]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    async function runRefresh() {
      if (!active || document.visibilityState === "hidden" || inFlightRef.current || canRefreshRef.current?.() === false) return;
      inFlightRef.current = true;
      setIsRefreshing(true);
      try {
        await refreshRef.current();
        if (active) {
          setLastUpdatedAt(new Date());
          setError("");
        }
      } catch (reason) {
        if (active) setError(getErrorMessage(reason));
      } finally {
        inFlightRef.current = false;
        if (active) setIsRefreshing(false);
      }
    }

    const timer = window.setInterval(() => { void runRefresh(); }, intervalMs);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void runRefresh();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    void runRefresh();

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, intervalMs, retryCount]);

  return {
    lastUpdatedAt,
    error,
    isRefreshing,
    retry: () => setRetryCount((count) => count + 1),
  };
}
