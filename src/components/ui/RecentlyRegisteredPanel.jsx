import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Loader2 } from "lucide-react";

const DEFAULT_ITEMS = [
  { name: "Pitch", plan: "Basic (Monthly)", users: 150, img: "/images/r1.png" },
  { name: "Initech", plan: "Enterprise (Yearly)", users: 200, img: "/images/r2.png" },
  { name: "Umbrella Corp", plan: "Advanced (Monthly)", users: 108, img: "/images/r3.png" },
  { name: "Capital Partners", plan: "Enterprise (Monthly)", users: 110, img: "/images/r4.png" },
  { name: "Massive Dynamic", plan: "Premium (Yearly)", users: 120, img: "/images/r5.png" },
];

export default function RecentlyRegisteredPanel({ items = [], loading = false }) {
  const list = items.length ? items : DEFAULT_ITEMS;

  return (
    <Card className="w-full rounded-sm">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-[15px] font-semibold">Recently Registered</CardTitle>
        <a href="/super-admin/companies" className="text-xs text-slate-600 underline">View All</a>
      </CardHeader>
      <Separator />
      <CardContent className="p-4">
        {loading ? (
          <div className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading companies...
          </div>
        ) : list.length === 0 ? (
          <div className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">
            No registered companies found
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((it, i) => (
              <li key={it.id || i} className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={it.img} alt={it.name} />
                    <AvatarFallback>{it.initials || it.name?.slice(0, 2) || "CO"}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{it.name}</p>
                    <p className="text-xs text-muted-foreground">{it.plan}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right text-sm font-medium">
                  {Number(it.users || 0).toLocaleString()} <span className="text-muted-foreground">Users</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
