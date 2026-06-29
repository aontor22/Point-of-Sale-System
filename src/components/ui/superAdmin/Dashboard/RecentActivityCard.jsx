import React from "react";
import { useNavigate } from "react-router-dom";
import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const timeAgo = (value) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    const diff = Date.now() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes} mins ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hours ago`;
    const days = Math.floor(hours / 24);
    return `${days} days ago`;
};

const badgeClass = (status) => {
    const normalized = String(status || "").toLowerCase();
    if (normalized === "failed") return "bg-red-100 text-red-600";
    if (normalized === "warning") return "bg-orange-100 text-orange-600";
    if (normalized === "success") return "bg-emerald-100 text-emerald-600";
    return "bg-blue-100 text-blue-600";
};

export function RecentActivityCard({ activities = [] }) {
    const navigate = useNavigate();
    const rows = Array.isArray(activities) ? activities : [];

    return (
        <Card className="h-full rounded-2xl border p-0 shadow-md border-slate-100 bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
            <CardHeader className="flex flex-row items-center justify-between px-7 pt-7 pb-4">
                <div>
                    <CardTitle className="text-lg font-normal text-slate-900 dark:text-slate-50">
                        Recent Activity
                    </CardTitle>
                    <CardDescription className="text-base text-slate-500 dark:text-slate-400">
                        Latest system activities from API
                    </CardDescription>
                </div>

                <Button variant="outline" className="h-9 rounded-lg px-3.5 text-sm font-medium border-black/10 text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800" onClick={() => navigate("/super-admin/activity-log")}>
                    View All
                </Button>
            </CardHeader>

            <CardContent className="space-y-4 px-7 pb-7">
                {rows.length === 0 ? (
                    <div className="rounded-2xl bg-slate-50 px-5 py-8 text-center text-sm text-slate-500 dark:bg-slate-800/30">
                        No activity found yet
                    </div>
                ) : rows.map((item) => {
                    const [bgClass, textClass] = badgeClass(item.status).split(" ");
                    const title = item.title || item.module || "Activity";
                    const action = item.description || item.action || "System activity";

                    return (
                        <div key={item.id} className="flex items-center justify-between rounded-2xl px-5 py-4 bg-slate-50 dark:bg-slate-800/30 dark:border dark:border-slate-800">
                            <div className="flex items-center gap-5">
                                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${bgClass} dark:bg-slate-700`}>
                                    <span className={`text-base font-semibold ${textClass}`}>{String(title).charAt(0).toUpperCase()}</span>
                                </div>

                                <div className="flex flex-col">
                                    <span className="text-base text-slate-900 dark:text-slate-50">{title}</span>
                                    <span className="text-sm text-slate-500 dark:text-slate-400">{action}</span>
                                </div>
                            </div>

                            <span className="whitespace-nowrap text-sm text-slate-500 dark:text-slate-400">{timeAgo(item.createdAt)}</span>
                        </div>
                    );
                })}
            </CardContent>
        </Card>
    );
}
