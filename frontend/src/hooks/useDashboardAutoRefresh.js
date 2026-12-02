import { useEffect, useRef, useState } from "react";

const DEFAULT_REFRESH_INTERVAL_MS = 60_000;

export const useDashboardAutoRefresh = (refresh) => {
  const refreshRef = useRef(refresh);
  const [enabled, setEnabled] = useState(
    () => window.__zensoftAppSettings?.basic?.autoRefreshDashboard !== false
  );

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const handleSettings = (event) => {
      setEnabled(event?.detail?.basic?.autoRefreshDashboard !== false);
    };

    window.addEventListener("zensoft:app-settings", handleSettings);
    return () => window.removeEventListener("zensoft:app-settings", handleSettings);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshRef.current?.();
      }
    }, DEFAULT_REFRESH_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [enabled]);
};
