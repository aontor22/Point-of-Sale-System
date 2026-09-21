import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
} from "@/components/ui/card";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from "recharts";
import { formatSuperAdminCurrency } from "@/utils/superAdminFormat";

export function RevenueGrowthCard({ data = [], currencyCode = "USD" }) {
    const chartData = Array.isArray(data) ? data : [];

    return (
        <Card className="h-auto w-full rounded-2xl border bg-white p-0 shadow-[0_4px_6px_rgba(0,0,0,0.08),0_10px_18px_rgba(0,0,0,0.10)] dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
            <CardHeader className="px-7 pb-3 pt-7">
                <CardTitle className="text-lg text-slate-900 dark:text-slate-50">Revenue Growth</CardTitle>
                <CardDescription className="text-base text-slate-500 dark:text-slate-400">
                    Monthly revenue in {currencyCode || "USD"}
                </CardDescription>
            </CardHeader>

            <CardContent className="px-5 pb-6">
                <div className="h-64 w-full">
                    {chartData.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <CartesianGrid stroke="#E5E7EB" vertical={false} strokeDasharray="3 3" className="dark:stroke-slate-700" />
                                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#D1D5DB" }} tick={{ fill: "#9CA3AF", fontSize: 12 }} />
                                <YAxis tickLine={false} axisLine={{ stroke: "#D1D5DB" }} tick={{ fill: "#9CA3AF", fontSize: 12 }} tickFormatter={(value) => Number(value || 0).toLocaleString()} />
                                <Tooltip formatter={(value, name, item) => [formatSuperAdminCurrency(value, item?.payload?.currency || currencyCode), "Revenue"]} />
                                <Bar dataKey="value" radius={[8, 8, 0, 0]} fill="#10B981" barSize={46} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex h-full items-center justify-center text-sm text-slate-500">No revenue growth data</div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
