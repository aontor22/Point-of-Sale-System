import React, { useMemo, useState } from "react";
import { resolveAssetUrl } from "@/lib/api";
import { Receipt, ChevronRight, Loader2 } from "lucide-react";
import { useCurrency } from "@/context/CurrencyContext";

import rcs1 from "../../assets/products/rcs1.webp";
import rcs2 from "../../assets/products/rcs2.webp";
import rcs3 from "../../assets/products/rcs3.webp";
import rcs4 from "../../assets/products/rcs4.webp";

const tabs = ["Sale", "Purchase", "Quotation", "Expenses", "Invoices"];

const fallbackAvatars = [rcs1, rcs2, rcs3, rcs4];

const gridCols = "grid-cols-[110px_minmax(0,1fr)_140px_120px]";

const StatusBadge = ({ text }) => {
  const map = {
    Completed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    Processing: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    Draft: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    Hold: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    Returned: "bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300",
    Cancelled: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    Void: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
    Paid: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    Pending: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    Failed: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    Refunded: "bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300",
    Partial: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    Overdue: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  };

  return (
    <span
      className={`px-2 py-0.5 rounded-md text-xs font-medium ${
        map[text] || "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
      }`}
    >
      {text}
    </span>
  );
};

const Row = ({ date, name, orderNo, avatar, status, total, index, formatMoney }) => {
  const avatarUrl = resolveAssetUrl(avatar, fallbackAvatars[index % fallbackAvatars.length], "users");

  return (
  <div className={`grid ${gridCols} items-center px-4 py-3`}>
    <div className="text-xs text-slate-500 dark:text-slate-400">{date}</div>

    <div className="flex items-center gap-3 min-w-0">
      <img
        src={avatarUrl}
        alt={name}
        className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
        loading="lazy"
        decoding="async"
        onError={(event) => {
          event.currentTarget.src = fallbackAvatars[index % fallbackAvatars.length];
        }}
      />

      <div className="min-w-0">
        <div className="text-sm text-slate-800 truncate dark:text-slate-100">{name}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400">#{orderNo}</div>
      </div>
    </div>

    <div className="flex items-center">
      <StatusBadge text={status} />
    </div>

    <div className="text-sm font-semibold text-slate-800 text-right dark:text-slate-100">
      {formatMoney(total)}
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
  const { formatMoney } = useCurrency();

  const rows = useMemo(() => {
    return transactionsByTab?.[active] || [];
  }, [transactionsByTab, active]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-none">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800">
            <Receipt className="h-4 w-4 text-slate-700 dark:text-slate-300" />
          </span>

          <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">
            Recent Transactions
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onViewAll?.(active)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          View All <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="px-4 pt-3">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 p-0.5 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
          {tabs.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setActive(t)}
              className={[
                "px-3 py-1.5 text-xs font-medium rounded-md transition",
                active === t
                  ? "bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-slate-100"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-100",
              ].join(" ")}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0 overflow-x-auto" tabIndex={0} role="region" aria-label="Recent transactions table">
        <div className="min-w-[480px]">
          <div
            className={`mt-3 px-4 py-2 border-y border-slate-200 bg-slate-50/60 grid ${gridCols} text-xs font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300`}
          >
            <div>Date</div>
            <div>Customer</div>
            <div>Status</div>
            <div className="text-right">Total</div>
          </div>

          <div className="divide-y divide-slate-200 min-h-[184px] dark:divide-slate-700">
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
              rows.map((it, i) => <Row key={it.id || i} {...it} index={i} formatMoney={formatMoney} />)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
