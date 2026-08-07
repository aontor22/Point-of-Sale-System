const ignoredConsolePatterns = [
  /Download the React DevTools/i,
  /favicon/i,
];

export const attachPageDiagnostics = (page) => {
  const errors = [];
  const clientErrors = [];
  const serverErrors = [];

  const onConsole = (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (ignoredConsolePatterns.some((pattern) => pattern.test(text))) return;

    // Chromium emits a generic console line for HTTP failures without the URL.
    // The response listener below records the actionable status/method/URL.
    if (/Failed to load resource: the server responded with a status of \d{3}/i.test(text)) {
      return;
    }

    const location = message.location?.() || {};
    const suffix = location.url ? ` (${location.url}${location.lineNumber ? `:${location.lineNumber}` : ""})` : "";
    errors.push(`console: ${text}${suffix}`);
  };

  const onPageError = (error) => {
    errors.push(`pageerror: ${error?.message || String(error)}`);
  };

  const onResponse = (response) => {
    const status = response.status();
    if (status < 400) return;
    const url = response.url();
    if (/\.(png|jpe?g|gif|svg|ico|webp|woff2?)(\?|$)/i.test(url)) return;

    const entry = `${status} ${response.request().method()} ${url}`;
    if (status >= 500) serverErrors.push(entry);
    else clientErrors.push(entry);
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);

  return {
    errors,
    clientErrors,
    serverErrors,
    detach() {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      page.off("response", onResponse);
    },
  };
};

export const waitForAppToSettle = async (page, { timeout = 15000 } = {}) => {
  await page.waitForLoadState("domcontentloaded", { timeout });
  await page.locator("body").waitFor({ state: "visible", timeout });

  await page
    .getByText("Verifying Session", { exact: false })
    .waitFor({ state: "hidden", timeout: Math.min(timeout, 8000) })
    .catch(() => {});

  await page.waitForTimeout(450);
};
