export const registerPwa = () => {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch((error) => {
        if (import.meta.env.DEV) {
          console.warn("PWA service worker registration failed", error);
        }
      });
  });
};
