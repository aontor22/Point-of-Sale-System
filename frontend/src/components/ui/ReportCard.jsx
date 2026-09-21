import { Card, CardContent } from "@/components/ui/card";

export default function StatCard({
    icon,
    iconBg = "bg-indigo-500 text-white",
    border,
    title = "Total Orders",
    value = "8690",
}) {
    return (
        <Card className={`h-full rounded-lg dark:bg-slate-800 shadow-md p-0 ${border}`}>
            <CardContent className="">
                <div className="flex items-center gap-3 py-5">
                    <div className={`h-12 w-12 flex items-center justify-center rounded-md ${iconBg}`}>
                        {icon}
                    </div>

                    <div className="flex flex-col">
                        <span className="text-sm text-gray-500 dark:text-slate-300">{title}</span>
                        <span className="text-xl font-bold">{value}</span>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
