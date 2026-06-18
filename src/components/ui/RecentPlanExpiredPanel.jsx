import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Loader2 } from "lucide-react";

const DEFAULT_ITEMS = [
  { name: "Silicon Corp", expired: "10 Apr 2025", img: "/images/e1.png" },
  { name: "Hubspot", expired: "12 Jun 2025", img: "/images/e2.png" },
  { name: "Licon Industries", expired: "16 Jun 2025", img: "/images/e3.png" },
  { name: "TerraFusion Energy", expired: "12 May 2025", img: "/images/e4.png" },
  { name: "Epicurean Delights", expired: "15 May 2025", img: "/images/e5.png" },
];

export default function RecentPlanExpiredPanel({ items = [], loading = false }) {
  const list = items.length ? items : DEFAULT_ITEMS;

  return (
    <Card className="w-full rounded-sm">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-md font-semibold">Recent Plan Expired</CardTitle>
        <a href="/super-admin/subscriptions" className="text-xs text-slate-600 underline">View All</a>
      </CardHeader>
      <Separator />
      <CardContent className="p-4">
        {loading ? (
          <div className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading plans...
          </div>
        ) : list.length === 0 ? (
          <div className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">
            No expired plan found
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((it, i) => (
              <li key={it.id || i} className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={it.img} alt={it.name} />
                    <AvatarFallback>{it.initials || it.name?.slice(0, 2) || "EX"}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{it.name}</p>
                    <p className="text-xs text-muted-foreground">Expired : {it.expired}</p>
                  </div>
                </div>
                <a href="/super-admin/subscriptions" className="shrink-0 text-xs font-medium text-blue-600 underline">
                  Send Reminder
                </a>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
