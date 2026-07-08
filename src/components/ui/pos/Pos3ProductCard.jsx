import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/context/CurrencyContext";

const makeFallbackImage = (name = "Product") => {
  const label = encodeURIComponent(String(name || "PR").slice(0, 2).toUpperCase());

  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='180'%3E%3Crect width='240' height='180' rx='16' fill='%23eef2ff'/%3E%3Ccircle cx='120' cy='80' r='44' fill='%23dbeafe'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-size='38' font-family='Arial' font-weight='700' fill='%232563eb'%3E${label}%3C/text%3E%3C/svg%3E`;
};

const ProductCard = ({
  name,
  price,
  quantity,
  imageSrc,
  className,
  onAdd,
  ...props
}) => {
  const { formatMoney } = useCurrency();
  const fallbackImage = useMemo(() => makeFallbackImage(name), [name]);
  const [displayImage, setDisplayImage] = useState(imageSrc || fallbackImage);

  useEffect(() => {
    setDisplayImage(imageSrc || fallbackImage);
  }, [imageSrc, fallbackImage]);

  const handleAdd = (e) => {
    e.stopPropagation();
    onAdd?.();
  };

  return (
    <Card
      className={cn(
        "relative w-full min-h-[210px] gap-0 rounded-xl p-0 cursor-pointer",
        "bg-white dark:bg-slate-800 shadow-[0_12px_40px_rgba(0,0,0,0.10)] dark:shadow-none overflow-hidden",
        "border border-transparent hover:border-[#F5A623]",
        className
      )}
      {...props}
    >
      <div className="relative flex h-[132px] w-full items-center justify-center bg-slate-50 p-3 dark:bg-slate-700">
        <img
          src={displayImage}
          alt={name}
          className="max-h-full max-w-full object-contain"
          onError={() => setDisplayImage(fallbackImage)}
        />

        <button
          type="button"
          onClick={handleAdd}
          className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white text-[11px] shadow-md transition-all duration-200 hover:bg-orange-500"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <CardContent className="flex flex-1 flex-col justify-between gap-2 px-3 py-3">
        <p className="line-clamp-2 min-h-[34px] text-sm font-semibold text-slate-800 dark:text-slate-300 leading-snug">
          {name}
        </p>

        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
          <span className="truncate text-emerald-500">
            {formatMoney(price)}
          </span>
          <span className="shrink-0 text-pink-500">{quantity} Pcs</span>
        </div>
      </CardContent>
    </Card>
  );
};

export default ProductCard;
