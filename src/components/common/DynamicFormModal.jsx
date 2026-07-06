import React from "react";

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
}) {
    const [formData, setFormData] = React.useState(initialData);

    React.useEffect(() => {
        setFormData(initialData || {});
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
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = async () => {
        if (onSubmit) {
            await onSubmit(formData);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] dark:bg-slate-900 no-scrollbar overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    {description && (
                        <DialogDescription>{description}</DialogDescription>
                    )}
                </DialogHeader>

                <div className="mt-2 space-y-4">
                    {fields.map((field) => {
                        const value = formData[field.name] ?? "";

                        if (field.renderInput) {
                            return (
                                <div key={field.name} className="space-y-1">
                                    <label className="text-sm font-medium">
                                        {field.label}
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
                                <label className="text-sm font-medium">
                                    {field.label}
                                    {field.required && (
                                        <span className="text-red-500"> *</span>
                                    )}
                                </label>

                                {field.type === "select" ? (
                                    <Select
                                        value={value ? String(value) : ""}
                                        onValueChange={(selectedValue) =>
                                            handleValueChange(field.name, selectedValue)
                                        }
                                    >
                                        <SelectTrigger className="w-full dark:bg-slate-950">
                                            <SelectValue
                                                placeholder={
                                                    field.placeholder ||
                                                    `Select ${field.label}`
                                                }
                                            />
                                        </SelectTrigger>

                                        <SelectContent>
                                            {(field.options || []).map((option) => (
                                                <SelectItem
                                                    key={String(option.value)}
                                                    value={String(option.value)}
                                                >
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : field.type === "file" ? (
                                    <Input
                                        name={field.name}
                                        type="file"
                                        accept={field.accept || "image/*"}
                                        onChange={handleChange}
                                    />
                                ) : (
                                    <Input
                                        name={field.name}
                                        type={field.type || "text"}
                                        value={value}
                                        required={field.required}
                                        placeholder={field.placeholder || ""}
                                        onChange={handleChange}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="mt-4 flex justify-end gap-2">
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>

                    <Button onClick={handleSubmit}>Save</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}