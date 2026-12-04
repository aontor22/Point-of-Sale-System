import { can } from "@/utils/permissions";
import React from "react";
import { resolveAssetUrl } from "@/lib/api";
import { AlertTriangle, ChevronRight } from "lucide-react";

const FallbackThumb = ({ name }) => (
  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
    {String(name || "PR").slice(0, 2).toUpperCase()}
  </div>
);

export default function LowStockProducts({ items = [], onViewAll }) {
  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-[54px] items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800">
            <AlertTriangle className="h-4 w-4 text-slate-700 dark:text-slate-200" />
          </span>
          <h3 className="text-sm font-medium text-slate-800 dark:text-slate-100">Low Stock Products</h3>
        </div>
        {can("products.low-stock.view") && <button
          type="button"
          onClick={() => { if (can("products.low-stock.view")) onViewAll?.(); }}
          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-300"
        >
          View All <ChevronRight className="h-3.5 w-3.5" />
        </button>}
      </div>

      <div className="min-h-[258px] divide-y divide-slate-200 dark:divide-slate-800">
        {items.length === 0 ? (
          <div className="flex h-[258px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No low stock products
          </div>
        ) : (
          items.slice(0, 5).map((p) => (
            <div key={p.id} className="flex min-h-[51px] items-center justify-between gap-3 px-4 py-2.5 dark:hover:bg-slate-800/45">
              <div className="flex min-w-0 items-center gap-3">
                {resolveAssetUrl(p.thumb, "", "products") ? (
                  <img src={resolveAssetUrl(p.thumb, "", "products")} alt={p.name} className="h-9 w-9 rounded-md object-cover ring-1 ring-slate-200 dark:ring-slate-700" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                ) : (
                  <FallbackThumb name={p.name} />
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm text-slate-800 dark:text-slate-100">{p.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">ID: {p.id}</div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-xs text-slate-500 dark:text-slate-400">Instock</div>
                <div className="text-sm font-medium text-rose-600">{p.qty}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
