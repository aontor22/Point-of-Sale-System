import React, { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { validateSession } from "@/services/authService";
import { getSettingsPage } from "@/services/settingsService";
import { getDefaultLandingPath } from "@/utils/runtimeSettings";
import AuthLoader from "@/components/ui/AuthLoader";

export default function PublicOnlyRoute() {
  const location = useLocation();

  const [checking, setChecking] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [redirectTo, setRedirectTo] = useState(
    location.state?.from?.pathname || "/dashboard/admin"
  );

  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        const valid = await validateSession();

        if (!mounted) return;

        setLoggedIn(Boolean(valid));
        if (valid && !location.state?.from?.pathname) {
          try {
            const [basic, pos] = await Promise.all([
              getSettingsPage("app", "basic"),
              getSettingsPage("app", "pos-settings"),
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
        if (mounted) setLoggedIn(false);
      } finally {
        if (mounted) setChecking(false);
      }
    };

    checkAuth();

    return () => {
      mounted = false;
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
