import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
} from "@/components/ui/card";
import { GitCommitHorizontal } from "lucide-react";
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from "recharts";

const colors = ["#3B82F6", "#8B5CF6", "#9CA3AF", "#10B981", "#F59E0B"];

export function SubscriptionTrendsCard({ data = [], plans = [] }) {
    const chartData = Array.isArray(data) ? data : [];
    const planKeys = plans.length
        ? plans
        : Array.from(new Set(chartData.flatMap((item) => Object.keys(item).filter((key) => key !== "month"))));

    return (
        <Card className="h-auto w-full p-0 rounded-2xl border bg-white shadow-[0_4px_6px_rgba(0,0,0,0.08),0_10px_18px_rgba(0,0,0,0.10)] overflow-hidden dark:bg-slate-900/95 dark:border-slate-700 dark:shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
            <CardHeader className="px-7 pt-7 pb-3">
                <CardTitle className="text-lg text-slate-900 dark:text-slate-50">Subscription Trends</CardTitle>
                <CardDescription className="text-base text-slate-500 dark:text-slate-400">Growth by plan type from API</CardDescription>
            </CardHeader>

            <CardContent className="px-7 pb-6">
                <div className="h-56 w-full">
                    {chartData.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                                <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" className="dark:stroke-slate-700" />
                                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: "#D1D5DB" }} tick={{ fill: "#9CA3AF", fontSize: 12 }} />
                                <YAxis tickLine={false} axisLine={{ stroke: "#D1D5DB" }} tick={{ fill: "#9CA3AF", fontSize: 12 }} allowDecimals={false} />
                                <Tooltip />
                                {planKeys.map((plan, index) => (
                                    <Area key={plan} type="monotone" dataKey={plan} stroke={colors[index % colors.length]} fill={colors[index % colors.length]} fillOpacity={0.15} strokeWidth={2} />
                                ))}
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex h-full items-center justify-center text-sm text-slate-500">No subscription trend data</div>
                    )}
                </div>

                <div className="mt-4 flex flex-wrap justify-center gap-4 text-sm">
                    {planKeys.map((plan, index) => (
                        <LegendItem key={plan} color={colors[index % colors.length]} label={plan} />
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}

function LegendItem({ color, label }) {
    return (
        <span className="flex items-center gap-1">
            <GitCommitHorizontal className="h-4 w-4" style={{ color }} />
            <span className="capitalize text-slate-600 dark:text-slate-200">{label}</span>
        </span>
    );
}
