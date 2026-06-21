import React from "react";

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

const formatMoney = (value) => `$${Number(value || 0).toLocaleString()}`;

const getDiscountLabel = (item = {}) => {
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

function TicketEdge({ side = "left" }) {
  return (
    <div
      className={`absolute top-1/2 h-12 w-12 -translate-y-1/2 rounded-full bg-white dark:bg-slate-900 ${
        side === "left" ? "-left-6" : "-right-6"
      }`}
    />
  );
}

function CouponVisual({ item }) {
  const discount = getDiscountLabel(item);
  const code = item?.code || "COUPON";
  const title = item?.name || "Discount Coupon";

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-600 p-4 text-white shadow-sm">
      <TicketEdge side="left" />
      <TicketEdge side="right" />

      <div className="absolute inset-y-4 right-24 border-l border-dashed border-white/70" />
      <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/15" />
      <div className="absolute -bottom-10 left-10 h-32 w-32 rounded-full bg-white/10" />

      <div className="relative flex min-h-[138px] items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/80">
            Discount Coupon
          </p>
          <h3 className="mt-2 text-2xl font-black uppercase leading-tight">
            {title}
          </h3>
          <p className="mt-3 text-xs text-white/85">
            Valid until {formatDate(item?.expiryDate)}
          </p>
        </div>

        <div className="shrink-0 text-center">
          <div className="rounded-xl bg-white px-5 py-3 text-teal-700 shadow-sm">
            <p className="text-3xl font-black leading-none">{discount}</p>
            <p className="mt-1 text-xs font-bold uppercase">Off</p>
          </div>
          <div className="mt-3 rounded-md border border-white/60 px-3 py-1 text-xs font-bold">
            CODE: {code}
          </div>
        </div>
      </div>
    </div>
  );
}

function GiftCardVisual({ item }) {
  const cardNo = item?.cardNo || "GC-0000";
  const holderName = item?.holderName || "Gift Holder";
  const balance = formatMoney(item?.balance || item?.initialBalance || 0);

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-700 p-5 text-white shadow-sm">
      <div className="absolute right-5 top-5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase">
        Gift Card
      </div>
      <div className="absolute -left-10 -top-10 h-32 w-32 rounded-full bg-white/15" />
      <div className="absolute -bottom-12 right-10 h-40 w-40 rounded-full bg-yellow-300/20" />
      <div className="absolute bottom-5 right-5 text-5xl opacity-20">🎁</div>

      <div className="relative min-h-[148px]">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/80">
          Zensoft Lab
        </p>
        <h3 className="mt-4 text-3xl font-black uppercase leading-none">
          Gift Card
        </h3>

        <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-white/70">Holder</p>
            <p className="truncate font-bold">{holderName}</p>
          </div>
          <div className="text-right">
            <p className="text-white/70">Balance</p>
            <p className="font-black">{balance}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg bg-white/15 px-3 py-2 text-xs font-bold tracking-[0.18em]">
          <span>{cardNo}</span>
          <span>VALID {formatDate(item?.expiryDate)}</span>
        </div>
      </div>
    </div>
  );
}

function DiscountVisual({ item }) {
  const discount = getDiscountLabel(item);
  const code = item?.code || "DISCOUNT";
  const title = item?.name || "Special Discount";

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-slate-950 p-4 text-white shadow-sm">
      <TicketEdge side="left" />
      <TicketEdge side="right" />

      <div className="absolute inset-x-0 top-0 h-3 bg-red-500" />
      <div className="absolute inset-x-0 bottom-0 h-3 bg-amber-400" />
      <div className="absolute right-0 top-3 h-[calc(100%-1.5rem)] w-32 bg-red-600" />
      <div className="absolute right-28 top-3 h-[calc(100%-1.5rem)] border-l border-dashed border-white/60" />

      <div className="relative flex min-h-[138px] items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/60">
            Shopping Discount
          </p>
          <h3 className="mt-2 text-3xl font-black uppercase leading-tight">
            {title}
          </h3>
          <p className="mt-3 text-xs text-white/70">
            Valid until {formatDate(item?.expiryDate)}
          </p>
          <p className="mt-1 text-xs font-semibold text-amber-300">Code: {code}</p>
        </div>

        <div className="shrink-0 text-center">
          <p className="text-4xl font-black leading-none">{discount}</p>
          <p className="mt-1 text-xs font-bold uppercase">Discount</p>
        </div>
      </div>
    </div>
  );
}

export default function PromoVisualCard({ type, item }) {
  const promoType = getPromoType(type);

  if (promoType === "gift-card") {
    return <GiftCardVisual item={item} />;
  }

  if (promoType === "discount") {
    return <DiscountVisual item={item} />;
  }

  return <CouponVisual item={item} />;
}
