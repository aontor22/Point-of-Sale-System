import React, { Suspense, lazy } from "react";

const AuthAnimation = lazy(async () => {
  const [{ default: Lottie }, { default: authAnimation }] = await Promise.all([
    import("lottie-react"),
    import("@/assets/lottie/auth-loader.json"),
  ]);

  return {
    default: function AuthAnimationPlayer() {
      return (
        <Lottie
          animationData={authAnimation}
          loop
          autoplay
          className="auth-lottie-animation"
        />
      );
    },
  };
});

function AnimationFallback() {
  return (
    <div
      className="auth-lottie-animation flex items-center justify-center"
      aria-hidden="true"
    >
      <span className="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
    </div>
  );
}

export default function AuthLoader() {
  return (
    <div className="auth-loader-screen">
      <div className="auth-lottie-card">
        <Suspense fallback={<AnimationFallback />}>
          <AuthAnimation />
        </Suspense>

        <h3>Verifying Session</h3>
        <p>Please wait while we secure your workspace</p>

        <div className="auth-loader-bar">
          <span></span>
        </div>
      </div>
    </div>
  );
}
