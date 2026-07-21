export const formatMoney = (value) => globalThis.__zensoftFormatMoney
  ? globalThis.__zensoftFormatMoney(value)
  : `$${Number(value || 0).toLocaleString()}`;

export const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};
