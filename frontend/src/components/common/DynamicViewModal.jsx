// src/components/common/DynamicViewModal.jsx
import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { resolveAssetUrl } from "@/lib/api";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";

export default function DynamicViewModal({
    open,
    onOpenChange,
    title,
    description,
    data,
    fields = [],
    imageSrc,
    imageAlt,
}) {
    const { t } = useLanguage();
    const [imageFailed, setImageFailed] = React.useState(false);
    const resolvedImageSrc = resolveAssetUrl(imageSrc);

    React.useEffect(() => {
        setImageFailed(false);
    }, [resolvedImageSrc]);

    if (!data) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] no-scrollbar dark:bg-slate-900 overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t(title)}</DialogTitle>
                    {description && (
                        <DialogDescription>{t(description)}</DialogDescription>
                    )}
                </DialogHeader>

                {resolvedImageSrc && !imageFailed && (
                    <div className="mb-4 flex justify-center">
                        <div className="group relative z-10 flex h-40 w-40 items-center justify-center overflow-visible rounded-md bg-slate-100 ring-1 ring-slate-200 transition-all duration-300 hover:z-50 hover:bg-white hover:shadow-xl dark:bg-slate-800 dark:ring-slate-700 dark:hover:bg-slate-900">
                            <img
                                src={resolvedImageSrc}
                                alt={imageAlt || t(title)}
                                className="h-[152px] w-[152px] cursor-zoom-in object-contain transition-transform duration-300 ease-out group-hover:scale-150 group-hover:drop-shadow-2xl"
                                loading="lazy"
                                onError={() => setImageFailed(true)}
                            />
                        </div>
                    </div>
                )}

                <div className="mt-2 space-y-3 text-sm">
                    {fields.map((field) => {
                        const value = data[field.key];
                        return (
                            <div
                                key={field.key}
                                className="flex items-center justify-between gap-4"
                            >
                                <span className="font-medium text-muted-foreground">
                                    {t(field.label)}
                                </span>
                                <span className="text-right wrap-break-words">
                                    {field.render
                                        ? field.render(value, data)
                                        : value ?? "-"}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </DialogContent>
        </Dialog>
    );
}
