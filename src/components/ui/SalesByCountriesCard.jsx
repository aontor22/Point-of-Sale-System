import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ChevronDown, Loader2 } from "lucide-react";

const rangeLabels = {
  this_week: "This Week",
  last_week: "Last Week",
  this_month: "This Month",
  last_3_months: "Last 3 Months",
};

export default function SalesByCountriesCard({
  label = "No Country",
  sales = 0,
  changePercent = 0,
  loading = false,
  selectedRange = "this_week",
  onRangeChange,
}) {
  const blue = "rgb(30 64 175)";
  const primary = "rgb(37 99 235)";
  const base = "rgb(226 232 240)";
  const baseDim = "rgb(241 245 249)";
  const stroke = "rgba(15, 23, 42, 0.06)";

  return (
    <Card className="w-full border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-none">
      <CardHeader className="flex flex-row items-center justify-between pb-4">
        <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
          Sales by Countries
        </CardTitle>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" className="h-8 gap-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">
              {rangeLabels[selectedRange] || "This Week"}
              <ChevronDown className="h-4 w-4 opacity-70" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            {Object.entries(rangeLabels).map(([value, text]) => (
              <DropdownMenuItem
                key={value}
                onClick={() => onRangeChange?.(value)}
              >
                {text}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="rounded-xl border border-slate-200 bg-background p-4 dark:border-slate-700 dark:bg-slate-950/40">
          {loading ? (
            <div className="flex h-[318px] items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading countries...
            </div>
          ) : (
            <>
              <div className="relative mx-auto w-full">
                <svg
                  viewBox="0 0 860 430"
                  className="mx-auto block h-[260px] w-full"
                  role="img"
                  aria-label="World map with highlighted sales country"
                >
                  <path
                    d="M80 250c-28-76 24-150 110-190 92-45 196-22 266 3 78 28 148 32 212 6 77-31 141 7 171 87 33 86-15 163-108 193-68 22-135 10-207 22-126 20-209 63-311 24-67-26-103-70-123-145z"
                    fill={baseDim}
                    opacity="0.9"
                  />

                  <path
                    d="M120 210c30-44 92-76 150-84 45-6 80 12 116 26 33 13 71 15 105 7 44-10 79-33 116-18 49 21 81 76 56 121-20 34-60 49-121 53-43 3-86-4-136 6-58 11-108 33-166 36-43 2-77-11-102-33-41-35-54-92-32-151z"
                    fill={base}
                    opacity="0.95"
                    stroke={stroke}
                    strokeWidth="1"
                  />

                  <g opacity="0.95">
                    <path
                      d="M150 155c22-18 55-27 86-22 8 1 15 5 20 10 8 7 9 15 2 22-18 18-60 27-98 21-10-2-14-12-10-20z"
                      fill={blue}
                    />
                    <path
                      d="M410 150c18-10 36-10 52-2 9 4 13 10 11 18-3 11-18 20-35 24-20 5-40 2-46-9-5-9 7-22 18-31z"
                      fill={blue}
                    />
                    <path
                      d="M650 170c20-12 47-11 63 3 8 6 10 14 7 23-5 13-22 22-44 26-18 3-34 0-40-9-7-11 2-29 14-43z"
                      fill={blue}
                    />
                    <path
                      d="M760 250c10-7 25-6 34 2 5 4 6 9 3 15-4 8-15 13-28 15-10 1-19-1-22-5-4-6 2-16 13-27z"
                      fill={blue}
                    />
                    <path
                      d="M250 265c10-15 28-24 45-24 10 0 18 4 21 10 4 9-3 20-16 28-16 10-36 13-49 8-9-3-9-13-1-22z"
                      fill={blue}
                    />
                    <path
                      d="M520 210c20-12 48-11 65 2 13 10 22 28 19 44-3 16-14 26-24 38-6 7-8 17-14 24-13 14-38 19-58 11-17-7-26-23-30-39-5-19-12-38-7-56 4-13 20-21 49-24z"
                      fill={primary}
                    />
                  </g>

                  <circle
                    cx="560"
                    cy="248"
                    r="3.8"
                    fill="#fff"
                    stroke={primary}
                    strokeWidth="2"
                  />
                </svg>

                <div className="pointer-events-none absolute left-1/2 top-[46%] -translate-x-1/2">
                  <div className="mx-auto w-max rounded-md bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm">
                    {label || "No Country"}
                  </div>

                  <div className="mt-2 mx-auto w-max rounded-lg bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-black/5 dark:bg-slate-800 dark:text-slate-100 dark:ring-white/10">
                    {Number(sales || 0).toLocaleString()} Sales
                  </div>
                </div>
              </div>

              <div className="mt-3 border-t border-slate-200 pt-3 text-center text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
                <span
                  className={
                    Number(changePercent || 0) >= 0
                      ? "font-semibold text-emerald-600"
                      : "font-semibold text-rose-600"
                  }
                >
                  {Number(changePercent || 0) >= 0 ? "▲" : "▼"}{" "}
                  {Math.abs(Number(changePercent || 0))}%
                </span>{" "}
                compare to previous period
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}