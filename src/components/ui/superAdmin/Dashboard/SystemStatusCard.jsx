import React from "react";
import {
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

function statusClasses(tone) {
    if (tone === "warn") {
        return { pill: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" };
    }
    if (tone === "danger") {
        return { pill: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300" };
    }
    return { pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" };
}

export function SystemStatusCard({ services = [], onViewReport }) {
    const navigate = useNavigate();
    const rows = Array.isArray(services) ? services : [];

    const handleViewReport = () => {
        if (typeof onViewReport === "function") onViewReport();
        else navigate("/super-admin/system-overview");
    };

    return (
        <Card className="h-full rounded-2xl border p-0 shadow-md border-slate-100 bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
            <CardHeader className="px-7 pt-7 pb-4">
                <CardTitle className="text-lg font-normal text-slate-900 dark:text-slate-50">System Status</CardTitle>
                <CardDescription className="text-base text-slate-500 dark:text-slate-400">Service health monitoring from API</CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5 px-7 pb-7">
                <div className="flex flex-col gap-4">
                    {rows.length === 0 ? (
                        <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/30">
                            No status data found
                        </div>
                    ) : rows.map((svc) => {
                        const { pill } = statusClasses(svc.tone);
                        return (
                            <div key={svc.name} className="flex flex-col gap-2 rounded-2xl border p-3 border-slate-100 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/30">
                                <div className="flex items-center justify-between">
                                    <span className="text-base text-slate-900 dark:text-slate-50">{svc.name}</span>
                                    <span className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-sm font-medium ${pill}`}>{svc.status}</span>
                                </div>
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-slate-500 dark:text-slate-400">Status</span>
                                    <span className="text-slate-900 dark:text-slate-50">{svc.uptime}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <Button className="mt-2 h-10 w-full rounded-lg text-base font-medium bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-500 dark:hover:bg-blue-600" type="button" onClick={handleViewReport}>
                    View Full Report
                </Button>
            </CardContent>
        </Card>
    );
}
