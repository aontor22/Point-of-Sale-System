import React from "react";
import { resolveAssetUrl } from "@/lib/api";
import { Loader2 } from "lucide-react";

const fallbackColors = [
  "bg-slate-100 text-slate-700",
  "bg-blue-100 text-blue-700",
  "bg-purple-100 text-purple-700",
  "bg-orange-100 text-orange-700",
  "bg-emerald-100 text-emerald-700",
];

const getInitials = (name = "") => {
  const words = String(name || "NA").trim().split(" ");
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
};

export default function RecentlyRegisteredPanel({
  items = [],
  companies = [],
  data = [],
  loading = false,
  onViewAll,
}) {
  const list = items.length ? items : companies.length ? companies : data;

  return (
    <div className="h-full rounded-md border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:shadow-none">
      <div className="flex h-[58px] items-center justify-between border-b border-slate-200 px-6 dark:border-slate-700">
        <h3 className="text-[15px] font-semibold text-slate-800 dark:text-slate-100">
          Recently Registered
        </h3>

        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-medium text-slate-600 underline hover:text-blue-600 dark:text-slate-300"
        >
          View All
        </button>
      </div>

      <div className="min-h-[230px] px-6 py-4">
        {loading ? (
          <div className="flex h-[210px] items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading companies...
          </div>
        ) : list.length === 0 ? (
          <div className="flex h-[210px] items-center justify-center text-sm text-muted-foreground">
            No registered companies found
          </div>
        ) : (
          <div className="space-y-4">
            {list.slice(0, 5).map((item, index) => {
              const name = item.name || item.companyName || item.title || "Unknown Company";
              const imageUrl = resolveAssetUrl(item.logo || item.image || item.img || "", "", "companies");
              const plan = item.plan || item.packageName || item.statusText || "Active Company";
              const users = Number(item.users || item.userCount || item.totalUsers || 0);

              return (
                <div
                  key={item.id || index}
                  className="flex min-h-[42px] items-center justify-between gap-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={name}
                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                        onError={(event) => { event.currentTarget.style.display = "none"; }}
                      />
                    ) : (
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          fallbackColors[index % fallbackColors.length]
                        }`}
                      >
                        {item.initials || getInitials(name)}
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {name}
                      </p>

                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {plan}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {users} Users
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
