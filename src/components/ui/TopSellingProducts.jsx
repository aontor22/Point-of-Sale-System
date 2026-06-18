import React from "react";
import { Trophy, ChevronDown, ArrowUpLeft, ArrowDownRight } from "lucide-react";

const Pill = ({ children, up = true }) => (
  <span
    className={` flex px-2 py-0.5 rounded-sm border text-xs font-medium ${
      up ? " text-emerald-700 border-green-400" : "border-red-400 text-red-700"
    }`}
  >
    {up ? <ArrowUpLeft size={16}/> : <ArrowDownRight size={16}/>}
    {children}
  </span>
);

const FallbackThumb = ({ name }) => (
  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
    {String(name || "PR").slice(0, 2).toUpperCase()}
  </div>
);

export default function TopSellingProducts({ items = [], period = "Today", onChangePeriod }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-100">
            <Trophy className="h-4 w-4 text-slate-700" />
          </span>
          <h3 className="text-sm font-medium text-slate-800">Top Selling Products</h3>
        </div>
        <button
          type="button"
          onClick={onChangePeriod}
          className="text-xs inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 hover:bg-slate-50"
        >
          {period} <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="divide-y min-h-[258px]">
        {items.length === 0 ? (
          <div className="flex h-[258px] items-center justify-center text-sm text-slate-500">
            No top selling products found
          </div>
        ) : (
          items.slice(0, 5).map((p, i) => {
            const up = !String(p.change).trim().startsWith("-");
            return (
              <div key={p.id || i} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {p.thumb ? (
                    <img src={p.thumb} alt={p.name} className="h-9 w-9 rounded-md object-cover ring-1 ring-slate-200" />
                  ) : (
                    <FallbackThumb name={p.name} />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm text-slate-800 truncate">{p.name}</div>
                    <div className="text-xs text-slate-500">{Number(p.price || 0).toLocaleString()} BDT</div>
                  </div>
                </div>
                <Pill up={up}>{p.change || "25%"}</Pill>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
