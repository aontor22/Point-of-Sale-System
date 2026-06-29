import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

import tc1 from "../../assets/products/tc1.svg";
import tc2 from "../../assets/products/tc2.svg";
import tc3 from "../../assets/products/tc3.svg";
import tc4 from "../../assets/products/tc4.svg";
import tc5 from "../../assets/products/tc5.svg";

import { ChevronRight, Loader2 } from "lucide-react";
import { resolveAssetUrl } from "@/lib/api";

const FALLBACK_IMAGES = [tc1, tc2, tc3, tc4, tc5];

const formatPrice = (value) => {
  return `${Number(value || 0).toLocaleString()} BDT`;
};

export default function BestSellerCard({
  items = [],
  loading = false,
  onViewAll,
}) {
  const list = items.map((item, index) => ({
    name: item.name || "Unknown Product",
    price: formatPrice(item.price),
    sales: Number(item.sales || 0),
    img: resolveAssetUrl(item.image || item.imageUrl || "", FALLBACK_IMAGES[index % FALLBACK_IMAGES.length], "products"),
  }));

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center border-b -pb-0 justify-between space-y-0">
        <CardTitle className="text-sm font-semibold">Best Seller</CardTitle>

        <Button
          variant="ghost"
          size="sm"
          className="h-7 border px-2 text-xs"
          onClick={onViewAll}
        >
          View All <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>

      <CardContent className="pt-0">
        {loading ? (
          <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading best sellers...
          </div>
        ) : list.length === 0 ? (
          <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
            No best seller data found
          </div>
        ) : (
          <div className="divide-y">
            {list.map((it, idx) => (
              <div key={idx} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarImage src={it.img} alt={it.name} />
                    <AvatarFallback className="text-[10px]">
                      {it.name?.slice(0, 2)?.toUpperCase() || "PR"}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-tight truncate">
                      {it.name}
                    </p>
                    <p className="text-xs text-muted-foreground leading-tight">
                      {it.price}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Sales</p>
                  <p className="text-sm font-semibold">{it.sales}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
