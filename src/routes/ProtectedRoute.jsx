import React, { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { validateSession } from "@/services/authService";
import AuthLoader from "@/components/ui/AuthLoader";

export default function ProtectedRoute() {
  const location = useLocation();

  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        const valid = await validateSession();

        if (!mounted) return;

        setAllowed(Boolean(valid));
      } catch (error) {
        if (!mounted) return;

        setAllowed(false);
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
      <div className="flex min-h-screen items-center justify-center bg-[#FBFBFB] dark:bg-slate-900">
        <AuthLoader />
      </div>
    );
  }

  if (!allowed) {
    const subscriptionBlocked = typeof window !== "undefined"
      && Boolean(window.sessionStorage.getItem("zensoft:subscription-block"));
    return subscriptionBlocked
      ? <Navigate to="/subscription-required" replace />
      : <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
