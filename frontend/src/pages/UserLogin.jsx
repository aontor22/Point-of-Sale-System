import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@/components/ui/avatar";
import { Eye, EyeOff, Mail } from "lucide-react";
import logo from "@/assets/image1.png";
import user from "@/assets/user.webp";
import { useNavigate, useLocation } from "react-router-dom";
import { getLoginUserPreview, loginUser } from "../services/authService";
import { getRuntimeSettingsPage } from "@/services/settingsService";
import { getDefaultLandingPath } from "@/utils/runtimeSettings";

const LOGIN_PREVIEW_ENABLED = ["1", "true", "yes", "on"].includes(
  String(import.meta.env.VITE_ENABLE_LOGIN_PREVIEW || "").trim().toLowerCase()
);

export default function UserLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const emailInputRef = useRef(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(location.state?.message || "");
  const [showPassword, setShowPassword] = useState(false);
  const [loginPreviewUser, setLoginPreviewUser] = useState(null);

  const requestedRedirect = location.state?.from?.pathname || "";

  const previewAvatar = useMemo(
    () => loginPreviewUser?.avatar || user,
    [loginPreviewUser?.avatar]
  );

  const previewName = loginPreviewUser?.fullName || "User";

  const previewFallback = useMemo(() => {
    const source = loginPreviewUser?.fullName || email || "AC";

    return String(source)
      .trim()
      .split(/\s+|@/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "AC";
  }, [email, loginPreviewUser?.fullName]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const autofillEmail = emailInputRef.current?.value || "";

      if (autofillEmail && !email) {
        setEmail(autofillEmail);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [email]);

  useEffect(() => {
    const trimmedEmail = email.trim().toLowerCase();

    if (!LOGIN_PREVIEW_ENABLED || !trimmedEmail || !trimmedEmail.includes("@")) {
      setLoginPreviewUser(null);
      return undefined;
    }

    let isActive = true;
    const timer = window.setTimeout(async () => {
      try {
        const previewUser = await getLoginUserPreview(trimmedEmail);

        if (isActive) {
          setLoginPreviewUser(previewUser);
        }
      } catch {
        if (isActive) {
          setLoginPreviewUser(null);
        }
      }
    }, 350);

    return () => {
      isActive = false;
      window.clearTimeout(timer);
    };
  }, [email]);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      setError("Email is required");
      return;
    }

    if (!password.trim()) {
      setError("Password is required");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await loginUser(email.trim(), password);

      let redirectTo = requestedRedirect;
      if (!redirectTo) {
        try {
          const [basic, pos] = await Promise.all([
            getRuntimeSettingsPage("app", "basic"),
            getRuntimeSettingsPage("app", "pos-settings"),
          ]);
          redirectTo = getDefaultLandingPath(
            basic?.settings || {},
            pos?.settings || {}
          );
        } catch {
          redirectTo = "/dashboard/admin";
        }
      }

      navigate(redirectTo || "/dashboard/admin", { replace: true });
    } catch (err) {
      const requestTimedOut = ["ECONNABORTED", "ETIMEDOUT"].includes(err.code);
      setError(
        requestTimedOut
          ? "The server is taking too long to respond. Please try again shortly."
          : err.response?.data?.message ||
              err.message ||
              "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#f5f6f8]">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-[#e9f9ee]" />
      <div className="pointer-events-none absolute -left-20 bottom-40 h-24 w-72 -skew-x-12 bg-[#2f8dfc]" />
      <div className="pointer-events-none absolute -right-20 bottom-64 h-24 w-72 -skew-x-12 bg-[#2f8dfc]" />

      <header className="relative z-10 flex items-center justify-center pt-16">
        <img
          src={logo}
          alt="Zensoft Lab"
          className="h-16 w-auto"
        />
      </header>

      <main className="relative z-10 flex items-center justify-center py-10">
        <Card className="w-full p-0 max-w-md rounded-md shadow-[0_4px_60px_rgba(0,0,0,0.04)]">
          <CardContent className="flex flex-col items-center gap-6 p-6">
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs font-semibold text-muted-foreground">
                Welcome back!
              </p>
            </div>

            <div className="flex flex-col items-center gap-3">
              <Avatar className="h-24 w-24 ring-2 ring-sky-100">
                <AvatarImage
                  src={previewAvatar}
                  alt={previewName}
                />
                <AvatarFallback>{previewFallback}</AvatarFallback>
              </Avatar>

              <p className="text-lg font-bold text-slate-900 dark:text-slate-300">
                Sign in to your account
              </p>
            </div>

            <form
              className="flex w-full flex-col gap-4"
              onSubmit={handleLogin}
            >
              <div>
                <div className="relative">
                  <Input
                    ref={emailInputRef}
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    className="h-10 rounded-md border border-neutral-300 pl-10 text-sm"
                  />
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              <div>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className="h-10 rounded-md border border-neutral-300 pr-10 text-sm"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {error && (
                  <p className="mt-2 text-sm text-red-500">
                    {error}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="mt-2 h-9 w-full rounded-md bg-[#2f8dfc] text-xs font-medium text-white hover:bg-[#2376d3] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? "Logging in..." : "Log In"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>

      <footer className="relative z-10 flex flex-col items-center gap-1 pb-6 text-[11px] text-slate-500">
        <div className="flex items-center gap-5">
          <button type="button" className="hover:underline">
            Terms &amp; Condition
          </button>
          <button type="button" className="hover:underline">
            Privacy
          </button>
          <button type="button" className="hover:underline">
            Help
          </button>
          <div className="flex items-center gap-1">
            <span>English</span>
            <span className="h-[3px] w-3 border-t border-slate-500" />
          </div>
        </div>
        <p>Copyrights © 2025 - Zensoftlab</p>
      </footer>
    </div>
  );
}
