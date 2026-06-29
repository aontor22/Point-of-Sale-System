import React, { useMemo, useState } from "react";
import { resolveAssetUrl } from "@/lib/api";
import { Receipt, ChevronRight, Loader2 } from "lucide-react";

import rcs1 from "../../assets/products/rcs1.svg";
import rcs2 from "../../assets/products/rcs2.svg";
import rcs3 from "../../assets/products/rcs3.svg";
import rcs4 from "../../assets/products/rcs4.svg";

const tabs = ["Sale", "Purchase", "Quotation", "Expenses", "Invoices"];

const fallbackAvatars = [rcs1, rcs2, rcs3, rcs4];

const gridCols = "grid-cols-[110px_minmax(0,1fr)_140px_120px]";

const StatusBadge = ({ text }) => {
  const map = {
    Completed: "bg-emerald-50 text-emerald-700",
    Processing: "bg-sky-50 text-sky-700",
    Draft: "bg-rose-50 text-rose-700",
    Hold: "bg-amber-50 text-amber-700",
    Returned: "bg-purple-50 text-purple-700",
    Cancelled: "bg-rose-50 text-rose-700",
    Void: "bg-slate-100 text-slate-700",
    Paid: "bg-emerald-50 text-emerald-700",
    Pending: "bg-amber-50 text-amber-700",
    Failed: "bg-rose-50 text-rose-700",
    Refunded: "bg-purple-50 text-purple-700",
    Partial: "bg-sky-50 text-sky-700",
    Overdue: "bg-rose-50 text-rose-700",
  };

  return (
    <span
      className={`px-2 py-0.5 rounded-md text-xs font-medium ${
        map[text] || "bg-slate-100 text-slate-700"
      }`}
    >
      {text}
    </span>
  );
};

const Row = ({ date, name, orderNo, avatar, status, total, index }) => {
  const avatarUrl = resolveAssetUrl(avatar, fallbackAvatars[index % fallbackAvatars.length], "users");

  return (
  <div className={`grid ${gridCols} items-center px-4 py-3`}>
    <div className="text-xs text-slate-500">{date}</div>

    <div className="flex items-center gap-3 min-w-0">
      <img
        src={avatarUrl}
        alt={name}
        className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200"
        onError={(event) => {
          event.currentTarget.src = fallbackAvatars[index % fallbackAvatars.length];
        }}
      />

      <div className="min-w-0">
        <div className="text-sm text-slate-800 truncate">{name}</div>
        <div className="text-xs text-slate-500">#{orderNo}</div>
      </div>
    </div>

    <div className="flex items-center">
      <StatusBadge text={status} />
    </div>

    <div className="text-sm font-semibold text-slate-800 text-right">
      {Number(total || 0).toLocaleString()} BDT
    </div>
  </div>
  );
};

export default function RecentTransactions({
  transactionsByTab = {},
  loading = false,
  onViewAll,
}) {
  const [active, setActive] = useState("Sale");

  const rows = useMemo(() => {
    return transactionsByTab?.[active] || [];
  }, [transactionsByTab, active]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100">
            <Receipt className="h-4 w-4 text-slate-700" />
          </span>

          <h3 className="text-sm font-medium text-slate-800">
            Recent Transactions
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onViewAll?.(active)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
        >
          View All <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="px-4 pt-3">
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
          {tabs.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setActive(t)}
              className={[
                "px-3 py-1.5 text-xs font-medium rounded-md transition",
                active === t
                  ? "bg-white text-slate-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-700",
              ].join(" ")}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`mt-3 px-4 py-2 border-y border-slate-200 bg-slate-50/60 grid ${gridCols} text-xs font-medium text-slate-500`}
      >
        <div>Date</div>
        <div>Customer</div>
        <div>Status</div>
        <div className="text-right">Total</div>
      </div>

      <div className="divide-y min-h-[184px]">
        {loading ? (
          <div className="flex h-[184px] items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading transactions...
          </div>
        ) : rows.length === 0 ? (
          <div className="flex h-[184px] items-center justify-center text-sm text-muted-foreground">
            No transactions found
          </div>
        ) : (
          rows.map((it, i) => <Row key={it.id || i} {...it} index={i} />)
        )}
      </div>
    </div>
  );
}
