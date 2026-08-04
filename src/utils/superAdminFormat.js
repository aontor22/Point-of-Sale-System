export const formatSuperAdminCurrency = (value, currencyCode = "USD") => {
  const code = String(currencyCode || "USD").trim().toUpperCase() || "USD";
  const amount = Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  if (code === "BDT") return `৳${amount}`;
  if (code === "USD") return `$${amount}`;
  return `${code} ${amount}`;
};

export const formatCurrencyBreakdown = (totals = [], fallbackCurrency = "USD") => {
  const normalized = Array.isArray(totals)
    ? totals.filter((item) => item && item.currency)
    : [];

  if (!normalized.length) return formatSuperAdminCurrency(0, fallbackCurrency);
  return normalized
    .map((item) => formatSuperAdminCurrency(item.amount, item.currency))
    .join(" · ");
};
