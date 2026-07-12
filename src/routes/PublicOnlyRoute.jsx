import React, { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getAuthToken, validateSession } from "@/services/authService";
import AuthLoader from "@/components/ui/AuthLoader";

export default function PublicOnlyRoute() {
  const location = useLocation();

  const [checking, setChecking] = useState(() => Boolean(getAuthToken()));
  const [loggedIn, setLoggedIn] = useState(false);

  const redirectTo = location.state?.from?.pathname || "/dashboard/admin";

  useEffect(() => {
    const token = getAuthToken();

    if (!token) {
      setLoggedIn(false);
      setChecking(false);
      return undefined;
    }

    let mounted = true;

    const checkAuth = async () => {
      try {
        const valid = await validateSession();

        if (!mounted) return;

        setLoggedIn(Boolean(valid));
      } catch (error) {
        if (!mounted) return;

        setLoggedIn(false);
      } finally {
        if (!mounted) return;

        setChecking(false);
      }
    };

    checkAuth();

    return () => {
      mounted = false;
    };
  }, []);

  if (checking) {
    return (
      <div data-no-translate className="flex min-h-[100dvh] items-center justify-center bg-[#FBFBFB] dark:bg-slate-900">
        <AuthLoader />
      </div>
    );
  }

  if (loggedIn) {
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}
