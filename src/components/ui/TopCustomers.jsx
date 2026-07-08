import { Users2, ChevronRight, MapPin } from "lucide-react";
import { resolveAssetUrl } from "@/lib/api";
import { useCurrency } from "@/context/CurrencyContext";

const FallbackAvatar = ({ name }) => (
  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-slate-100 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
    {String(name || "CU").slice(0, 2).toUpperCase()}
  </div>
);

const CustomerRow = ({ avatar, name, city, orders, amount, formatMoney }) => {
  const avatarUrl = resolveAssetUrl(avatar, "", "customers");

  return (
  <div className="flex min-h-[51px] items-center justify-between gap-3 px-4 py-2.5 dark:hover:bg-slate-800/45">
    <div className="flex min-w-0 items-center gap-3">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className="h-9 w-9 rounded object-cover ring-1 ring-slate-200 dark:ring-slate-700"
          onError={(event) => { event.currentTarget.style.display = "none"; }}
        />
      ) : (
        <FallbackAvatar name={name} />
      )}
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{name}</div>
        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <MapPin className="h-3.5 w-3.5" /> {city} • {orders} Orders
        </div>
      </div>
    </div>
    <div className="shrink-0 text-sm font-semibold text-slate-800 dark:text-slate-100">
      {formatMoney(amount)}
    </div>
  </div>
  );
};

export default function TopCustomers({ onViewAll, customers = [] }) {
  const { formatMoney } = useCurrency();

  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-[54px] items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800">
            <Users2 className="h-4 w-4 text-slate-700 dark:text-slate-200" />
          </span>
          <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">Top Customers</h3>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-300"
        >
          View All <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="min-h-[258px] divide-y divide-slate-200 dark:divide-slate-800">
        {customers.length === 0 ? (
          <div className="flex h-[258px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No top customers found
          </div>
        ) : (
          customers.slice(0, 5).map((c, i) => <CustomerRow key={c.id || i} {...c} formatMoney={formatMoney} />)
        )}
      </div>
    </div>
  );
}
