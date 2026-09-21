import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function ProductCard({
    category = "Mobiles",
    name = "IPhone 14 64GB",
    quantityText = "30 Pcs",
    priceText = "$15800",
    imageSrc,
    className,
    ...props
}) {
    const [failed, setFailed] = React.useState(false);
    const initials = String(name || "PR").slice(0, 2).toUpperCase();

    return (
        <Card
            className={cn(
                "w-full min-h-[190px] p-0 bg-white dark:bg-slate-800 rounded-lg",
                "outline outline-1 outline-offset-[-1px] outline-slate-200 dark:outline-slate-700",
                "flex flex-col justify-between overflow-hidden",
                className
            )}
            {...props}
        >
            <CardContent className="flex h-full w-full flex-col justify-between gap-2 p-3">
                <div className="relative flex h-[112px] w-full items-center justify-center rounded-md bg-slate-100 p-2 dark:bg-slate-700">
                    {imageSrc && !failed ? (
                        <img
                            src={imageSrc}
                            alt={name}
                            className="max-h-full max-w-full object-contain"
                            onError={() => setFailed(true)}
                        />
                    ) : (
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-600">{initials}</span>
                    )}
                </div>

                <div className="flex w-full flex-1 flex-col justify-start gap-2">
                    <div className="flex flex-col justify-start">
                        <div className="truncate text-xs font-normal font-['Nunito_Sans'] leading-5 text-slate-600 dark:text-slate-300">
                            {category}
                        </div>

                        <div className="flex flex-1 flex-col justify-start gap-[5px]">
                            <div className="line-clamp-2 min-h-[34px] text-sm font-bold font-['Nunito_Sans'] leading-5 text-slate-900 dark:text-slate-100">
                                {name}
                            </div>
                        </div>
                    </div>

                    <div className="h-0 outline-dashed outline-1 outline-offset-[-0.5px] outline-slate-200 dark:outline-slate-700" />

                    <div className="flex items-center justify-between gap-2.5">
                        <div className="truncate text-xs font-normal font-['Nunito_Sans'] leading-5 text-pink-600">
                            {quantityText}
                        </div>
                        <div className="shrink-0 text-right text-xs font-bold font-['Nunito_Sans'] leading-5 text-teal-600">
                            {priceText}
                        </div>
                    </div>
                </div>

            </CardContent>
        </Card>
    );
}

export default ProductCard;
