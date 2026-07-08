import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/context/CurrencyContext";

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
  const [failed, setFailed] = React.useState(false);
  const initials = String(name || "PR").slice(0, 2).toUpperCase();

  const handleAdd = (e) => {
    e.stopPropagation();
    onAdd?.();
  };

  return (
    <Card
      className={cn(
        "relative w-42.5 h-47.5 rounded-xl p-0 cursor-pointer",
        "bg-white dark:bg-slate-800 shadow-[0_12px_40px_rgba(0,0,0,0.10)] dark:shadow-none overflow-hidden",
        "border border-transparent hover:border-[#F5A623]",
        className
      )}
      {...props}
    >
      <div className="relative h-40 w-full bg-slate-200">
        {imageSrc && !failed ? (
          <img
            src={imageSrc}
            alt={name}
            className="h-full w-full object-cover"
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm font-semibold text-slate-500">
            {initials}
          </div>
        )}

        <button
          type="button"
          onClick={handleAdd}
          className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white text-[11px] shadow-md transition-all duration-200 hover:bg-orange-500"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <CardContent className="px-4 pb-4 -mt-2.5">
        <p className="text-sm font-semibold pb-1 text-slate-800 dark:text-slate-300 leading-snug">
          {name}
        </p>

        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-emerald-500">
            {formatMoney(price)}
          </span>
          <span className="text-pink-500">{quantity} Pcs</span>
        </div>
      </CardContent>
    </Card>
  );
};

export default ProductCard;
