import React, { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { clearAuth, getCurrentUser, validateSession } from "@/services/authService";
import { getRuntimeSettingsPage } from "@/services/settingsService";
import { getDefaultLandingPath } from "@/utils/runtimeSettings";
import AuthLoader from "@/components/ui/AuthLoader";

export default function PublicOnlyRoute() {
  const location = useLocation();

  const [checking, setChecking] = useState(() => Boolean(getCurrentUser()));
  const [loggedIn, setLoggedIn] = useState(false);
  const [redirectTo, setRedirectTo] = useState(
    location.state?.from?.pathname || "/dashboard/admin"
  );

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const requestedPath = location.state?.from?.pathname || "";

    if (!getCurrentUser()) {
      setLoggedIn(false);
      setChecking(false);
      return () => controller.abort();
    }

    setChecking(true);

    const checkAuth = async () => {
      try {
        const valid = await validateSession({
          allowCachedOnNetworkError: false,
          timeoutMs: 7000,
          signal: controller.signal,
        });

        if (!mounted) return;

        setLoggedIn(Boolean(valid));
        if (!valid) {
          clearAuth();
          return;
        }

        if (!requestedPath) {
          try {
            const requestConfig = {
              timeout: 5000,
              signal: controller.signal,
            };
            const [basic, pos] = await Promise.all([
              getRuntimeSettingsPage("app", "basic", requestConfig),
              getRuntimeSettingsPage("app", "pos-settings", requestConfig),
            ]);

            if (mounted) {
              setRedirectTo(
                getDefaultLandingPath(
                  basic?.settings || {},
                  pos?.settings || {}
                )
              );
            }
          } catch {
            // Keep the dashboard fallback if settings are temporarily unavailable.
          }
        }
      } catch {
        if (mounted) {
          clearAuth();
          setLoggedIn(false);
        }
      } finally {
        if (mounted) setChecking(false);
      }
    };

    checkAuth();

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [location.state]);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBFBFB] dark:bg-slate-900">
        <AuthLoader />
      </div>
    );
  }

  if (loggedIn) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}
