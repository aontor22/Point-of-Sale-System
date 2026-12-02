import React from "react";
import { useCurrency } from "@/context/CurrencyContext";

const formatDate = (value) => {
  if (!value) return "No expiry";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getDiscountLabel = (item = {}, formatMoney) => {
  if (item.discountType === "FIXED") {
    return formatMoney(item.discountValue);
  }

  return `${Number(item.discountValue || 0)}%`;
};

const getPromoType = (type = "") => {
  const normalized = String(type).toLowerCase();

  if (normalized.includes("gift")) return "gift-card";
  if (normalized.includes("discount")) return "discount";
  return "coupon";
};

const getValueSizeClass = (value = "") => {
  const text = String(value || "");

  if (text.length > 6) return "text-xl";
  if (text.length > 4) return "text-2xl";
  return "text-3xl";
};

function TicketEdge({ side = "left" }) {
  return (
    <div
      className={`pointer-events-none absolute top-1/2 z-10 h-10 w-10 -translate-y-1/2 rounded-full bg-white dark:bg-slate-900 ${
        side === "left" ? "-left-5" : "-right-5"
      }`}
    />
  );
}

function SafeTitle({ children, className = "" }) {
  return (
    <h3
      className={`break-words font-black uppercase leading-[1.08] ${className}`}
      style={{
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
      }}
      title={String(children || "")}
    >
      {children}
    </h3>
  );
}

function CouponVisual({ item, formatMoney }) {
  const discount = getDiscountLabel(item, formatMoney);
  const code = item?.code || "COUPON";
  const title = item?.name || "Discount Coupon";
  const valueSize = getValueSizeClass(discount);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-600 text-white shadow-sm">
      <TicketEdge side="left" />
      <TicketEdge side="right" />

      <div className="pointer-events-none absolute inset-y-4 right-[118px] border-l border-dashed border-white/70" />
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/15" />
      <div className="pointer-events-none absolute -bottom-10 left-10 h-32 w-32 rounded-full bg-white/10" />

      <div className="relative grid min-h-[150px] grid-cols-[minmax(0,1fr)_112px] items-center gap-4 py-4 pl-12 pr-4 sm:grid-cols-[minmax(0,1fr)_132px]">
        <div className="min-w-0 pr-2">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.32em] text-white/85">
            Discount Coupon
          </p>

          <SafeTitle className="mt-3 text-xl sm:text-2xl">{title}</SafeTitle>

          <p className="mt-3 truncate text-xs text-white/90">
            Valid until {formatDate(item?.expiryDate)}
          </p>
        </div>

        <div className="relative z-20 min-w-0 shrink-0 text-center">
          <div className="rounded-xl bg-white px-3 py-3 text-teal-700 shadow-sm sm:px-4">
            <p className={`${valueSize} truncate font-black leading-none`}>{discount}</p>
            <p className="mt-1 text-[10px] font-bold uppercase">Off</p>
          </div>

          <div
            className="mt-3 truncate rounded-md border border-white/60 px-2 py-1 text-[11px] font-bold"
            title={`CODE: ${code}`}
          >
            CODE: {code}
          </div>
        </div>
      </div>
    </div>
  );
}

function GiftCardVisual({ item, formatMoney }) {
  const cardNo = item?.cardNo || "GC-0000";
  const holderName = item?.holderName || "Gift Holder";
  const balance = formatMoney(item?.balance || item?.currentBalance || item?.initialBalance || 0);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-700 p-5 text-white shadow-sm">
      <div className="absolute right-5 top-5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase">
        Gift Card
      </div>
      <div className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-white/15" />
      <div className="pointer-events-none absolute -bottom-12 right-10 h-40 w-40 rounded-full bg-yellow-300/20" />
      <div className="pointer-events-none absolute bottom-5 right-5 text-5xl opacity-20">🎁</div>

      <div className="relative min-h-[150px]">
        <p className="truncate pr-28 text-xs font-semibold uppercase tracking-[0.3em] text-white/80">
          Zensoft Lab
        </p>
        <h3 className="mt-4 text-3xl font-black uppercase leading-none">
          Gift Card
        </h3>

        <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
          <div className="min-w-0">
            <p className="text-white/70">Holder</p>
            <p className="truncate font-bold" title={holderName}>
              {holderName}
            </p>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-white/70">Balance</p>
            <p className="truncate font-black" title={balance}>
              {balance}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-white/15 px-3 py-2 text-[11px] font-bold tracking-[0.14em]">
          <span className="min-w-0 truncate" title={cardNo}>
            {cardNo}
          </span>
          <span className="shrink-0 truncate">VALID {formatDate(item?.expiryDate)}</span>
        </div>
      </div>
    </div>
  );
}

function DiscountVisual({ item, formatMoney }) {
  const discount = getDiscountLabel(item, formatMoney);
  const code = item?.code || "DISCOUNT";
  const title = item?.name || "Special Discount";
  const valueSize = getValueSizeClass(discount);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border bg-slate-950 text-white shadow-sm">
      <TicketEdge side="left" />
      <TicketEdge side="right" />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-red-500" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-amber-400" />
      <div className="pointer-events-none absolute right-0 top-3 h-[calc(100%-1.5rem)] w-[112px] bg-red-600 sm:w-[126px]" />
      <div className="pointer-events-none absolute right-[112px] top-3 h-[calc(100%-1.5rem)] border-l border-dashed border-white/60 sm:right-[126px]" />

      <div className="relative grid min-h-[150px] grid-cols-[minmax(0,1fr)_96px] items-center gap-4 py-4 pl-12 pr-4 sm:grid-cols-[minmax(0,1fr)_112px]">
        <div className="min-w-0 pr-2">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.34em] text-white/60">
            Shopping Discount
          </p>

          <SafeTitle className="mt-3 text-xl sm:text-2xl">{title}</SafeTitle>

          <p className="mt-3 truncate text-xs text-white/70">
            Valid until {formatDate(item?.expiryDate)}
          </p>
          <p className="mt-1 truncate text-xs font-semibold text-amber-300" title={`Code: ${code}`}>
            Code: {code}
          </p>
        </div>

        <div className="relative z-20 min-w-0 shrink-0 text-center">
          <p className={`${valueSize} truncate font-black leading-none`}>{discount}</p>
          <p className="mt-1 text-[10px] font-bold uppercase">Discount</p>
        </div>
      </div>
    </div>
  );
}

export default function PromoVisualCard({ type, item }) {
  const { formatMoney } = useCurrency();
  const promoType = getPromoType(type);

  if (promoType === "gift-card") {
    return <GiftCardVisual item={item} formatMoney={formatMoney} />;
  }

  if (promoType === "discount") {
    return <DiscountVisual item={item} formatMoney={formatMoney} />;
  }

  return <CouponVisual item={item} formatMoney={formatMoney} />;
}
