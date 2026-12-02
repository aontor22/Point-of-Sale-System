import React from "react";
import { useLanguage } from "@/context/LanguageContext";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

export default function DynamicFormModal({
    open,
    onOpenChange,
    title,
    description,
    initialData = {},
    fields = [],
    onSubmit,
    submitLabel = "Save",
}) {
    const { t } = useLanguage();
    const [formData, setFormData] = React.useState(initialData);
    const [submitting, setSubmitting] = React.useState(false);

    React.useEffect(() => {
        setFormData(initialData || {});
        if (!open) setSubmitting(false);
    }, [initialData, open]);

    const handleChange = (e) => {
        const { name, value, files, type } = e.target;
        const nextValue = type === "file" ? files?.[0] || null : value;
        const field = fields.find((item) => item.name === name);

        setFormData((prev) => {
            if (field?.onChangeValue) {
                return field.onChangeValue(nextValue, prev);
            }

            return {
                ...prev,
                [name]: nextValue,
            };
        });
    };

    const handleValueChange = (name, value) => {
        const field = fields.find((item) => item.name === name);

        setFormData((prev) => {
            if (field?.onChangeValue) {
                return field.onChangeValue(value, prev);
            }

            return {
                ...prev,
                [name]: value,
            };
        });
    };

    const handleSubmit = async () => {
        if (!onSubmit || submitting) return;
        try {
            setSubmitting(true);
            await onSubmit(formData);
        } finally {
            setSubmitting(false);
        }
    };

    const handleOpenChange = (nextOpen) => {
        if (submitting) return;
        onOpenChange(nextOpen);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] dark:bg-slate-900 no-scrollbar overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t(title)}</DialogTitle>
                    {description && (
                        <DialogDescription>{t(description)}</DialogDescription>
                    )}
                </DialogHeader>

                <div className="mt-2 space-y-4">
                    {fields.map((field) => {
                        if (field.showWhen && !field.showWhen(formData)) return null;

                        const value = formData[field.name] ?? "";

                        if (field.renderInput) {
                            return (
                                <div key={field.name} className="space-y-1">
                                    <label htmlFor={`dynamic-field-${field.name}`} className="text-sm font-medium">
                                        {t(field.label)}
                                        {field.required && (
                                            <span className="text-red-500"> *</span>
                                        )}
                                    </label>

                                    {field.renderInput(value, (newVal) =>
                                        handleValueChange(field.name, newVal)
                                    )}
                                </div>
                            );
                        }

                        return (
                            <div key={field.name} className="space-y-1">
                                <label htmlFor={`dynamic-field-${field.name}`} className="text-sm font-medium">
                                    {t(field.label)}
                                    {field.required && (
                                        <span className="text-red-500"> *</span>
                                    )}
                                </label>

                                {field.type === "select" ? (
                                    <Select
                                        value={value ? String(value) : ""}
                                        disabled={
                                            typeof field.disabled === "function"
                                                ? field.disabled(formData)
                                                : Boolean(field.disabled)
                                        }
                                        onValueChange={(selectedValue) =>
                                            handleValueChange(field.name, selectedValue)
                                        }
                                    >
                                        <SelectTrigger id={`dynamic-field-${field.name}`} aria-label={t(field.label)} className="w-full dark:bg-slate-950">
                                            <SelectValue
                                                placeholder={
                                                    field.placeholder ? t(field.placeholder) : `${t("Select")} ${t(field.label)}`
                                                }
                                            />
                                        </SelectTrigger>

                                        <SelectContent>
                                            {(
                                                typeof field.options === "function"
                                                    ? field.options(formData)
                                                    : field.options || []
                                            ).map((option) => (
                                                <SelectItem
                                                    key={String(option.value)}
                                                    value={String(option.value)}
                                                >
                                                    {t(option.label)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : field.type === "file" ? (
                                    <Input
                                        id={`dynamic-field-${field.name}`}
                                        aria-label={t(field.label)}
                                        name={field.name}
                                        type="file"
                                        accept={field.accept || "image/*"}
                                        onChange={handleChange}
                                    />
                                ) : (
                                    <Input
                                        id={`dynamic-field-${field.name}`}
                                        aria-label={t(field.label)}
                                        name={field.name}
                                        type={field.type || "text"}
                                        value={value}
                                        required={field.required}
                                        disabled={
                                            typeof field.disabled === "function"
                                                ? field.disabled(formData)
                                                : Boolean(field.disabled)
                                        }
                                        readOnly={Boolean(field.readOnly)}
                                        min={
                                            typeof field.min === "function"
                                                ? field.min(formData)
                                                : field.min
                                        }
                                        max={
                                            typeof field.max === "function"
                                                ? field.max(formData)
                                                : field.max
                                        }
                                        maxLength={field.maxLength}
                                        step={field.step}
                                        placeholder={field.placeholder ? t(field.placeholder) : ""}
                                        autoComplete={field.autoComplete}
                                        onChange={handleChange}
                                    />
                                )}

                                {field.helperText && (
                                    <p className="text-xs text-muted-foreground">
                                        {t(field.helperText)}
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="mt-4 flex justify-end gap-2">
                    <Button variant="outline" disabled={submitting} onClick={() => handleOpenChange(false)}>
                        {t("Cancel")}
                    </Button>

                    <Button disabled={submitting} onClick={handleSubmit}>
                        {submitting ? t("Saving...") : t(submitLabel)}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
