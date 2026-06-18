import { Users2, ChevronRight, MapPin } from "lucide-react";

const FallbackAvatar = ({ name }) => (
  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-slate-100 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
    {String(name || "CU").slice(0, 2).toUpperCase()}
  </div>
);

const CustomerRow = ({ avatar, name, city, orders, amount }) => (
  <div className="px-4 py-3 flex items-center justify-between gap-3">
    <div className="flex items-center gap-3 min-w-0">
      {avatar ? (
        <img src={avatar} alt={name} className="h-9 w-9 rounded object-cover ring-1 ring-slate-200" />
      ) : (
        <FallbackAvatar name={name} />
      )}
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-800 truncate">{name}</div>
        <div className="text-xs text-slate-500 flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" /> {city} • {orders} Orders
        </div>
      </div>
    </div>
    <div className="text-sm font-semibold text-slate-800">{Number(amount || 0).toLocaleString()} BDT</div>
  </div>
);

export default function TopCustomers({
  onViewAll,
  customers = [],
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100">
            <Users2 className="h-4 w-4 text-slate-700" />
          </span>
          <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">Top Customers</h3>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onViewAll} className="text-xs text-slate-600 inline-flex items-center gap-1 hover:text-slate-800">
            View All <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="divide-y min-h-[258px]">
        {customers.length === 0 ? (
          <div className="flex h-[258px] items-center justify-center text-sm text-slate-500">
            No top customers found
          </div>
        ) : (
          customers.slice(0, 5).map((c, i) => (
            <CustomerRow key={c.id || i} {...c} />
          ))
        )}
      </div>
    </div>
  );
}
