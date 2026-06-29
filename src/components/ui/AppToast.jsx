import React from "react";
import { toast } from "sonner";
import {
    Check,
    AlertCircle,
    AlertTriangle,
    Info,
    X,
    Pencil,
    Trash2,
    Plus,
} from "lucide-react";

const toastConfig = {
    success: {
        icon: Check,
        color: "#16a34a",
        background: "#f0fdf4",
        border: "#bbf7d0",
        text: "#14532d",
        label: "Success",
    },
    create: {
        icon: Plus,
        color: "#16a34a",
        background: "#f0fdf4",
        border: "#bbf7d0",
        text: "#14532d",
        label: "Added",
    },
    update: {
        icon: Pencil,
        color: "#2563eb",
        background: "#eff6ff",
        border: "#bfdbfe",
        text: "#1e3a8a",
        label: "Updated",
    },
    delete: {
        icon: Trash2,
        color: "#dc2626",
        background: "#fef2f2",
        border: "#fecaca",
        text: "#7f1d1d",
        label: "Deleted",
    },
    error: {
        icon: AlertCircle,
        color: "#e11d48",
        background: "#fff1f2",
        border: "#fecdd3",
        text: "#881337",
        label: "Error",
    },
    warning: {
        icon: AlertTriangle,
        color: "#f59e0b",
        background: "#fffbeb",
        border: "#fde68a",
        text: "#78350f",
        label: "Warning",
    },
    info: {
        icon: Info,
        color: "#0891b2",
        background: "#ecfeff",
        border: "#a5f3fc",
        text: "#164e63",
        label: "Info",
    },
};

const normalizeMessage = (message) => String(message || "").toLowerCase();

const getSemanticToastType = (type = "success", message = "") => {
    const text = normalizeMessage(message);

    if (
        /\b(failed|failure|error|exception|forbidden|unauthorized|permission|denied|cannot|can't|unable)\b/.test(text) ||
        text.includes("do not have permission")
    ) {
        return "error";
    }

    if (
        /\b(required|missing|invalid|already exists|already used|duplicate|please|select|choose|not found|too large|only)\b/.test(text)
    ) {
        return "warning";
    }

    if (/\b(deleted|removed|trashed)\b/.test(text)) {
        return "delete";
    }

    if (/\b(updated|saved|reset|marked|approved|rejected|restored|changed|synced)\b/.test(text)) {
        return "update";
    }

    if (/\b(created|added|imported|uploaded|generated|sent|submitted|processed)\b/.test(text)) {
        return "create";
    }

    return toastConfig[type] ? type : "success";
};

function CustomToast({ id, type = "success", message }) {
    const semanticType = getSemanticToastType(type, message);
    const config = toastConfig[semanticType] || toastConfig.success;
    const Icon = config.icon;

    return (
        <div
            className="relative z-[999999] flex w-[380px] max-w-[calc(100vw-24px)] items-start gap-4 overflow-hidden rounded-xl border px-5 py-4 shadow-[0_14px_35px_rgba(15,23,42,0.16)] animate-toast-slide"
            style={{
                backgroundColor: config.background,
                borderColor: config.border,
            }}
        >
            <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-sm"
                style={{ backgroundColor: config.color }}
            >
                <Icon size={18} color="#ffffff" strokeWidth={3} />
            </div>

            <div className="min-w-0 flex-1">
                <p
                    className="text-[13px] font-semibold leading-4"
                    style={{ color: config.color }}
                >
                    {config.label}
                </p>
                <p
                    className="mt-1 text-[14px] font-medium leading-5"
                    style={{ color: config.text }}
                >
                    {message}
                </p>
            </div>

            <button
                type="button"
                onClick={() => toast.dismiss(id)}
                className="mt-0.5 shrink-0 rounded-full p-1 text-slate-400 transition hover:bg-white/70 hover:text-slate-700"
            >
                <X size={18} />
            </button>

            <div
                className="absolute bottom-0 left-0 h-[4px] animate-toast-progress"
                style={{ backgroundColor: config.color }}
            />
        </div>
    );
}

const showToast = (type, message) => {
    toast.custom((id) => (
        <CustomToast id={id} type={type} message={message} />
    ));
};

export const appToast = {
    success: (message) => showToast("success", message),
    create: (message) => showToast("create", message),
    update: (message) => showToast("update", message),
    delete: (message) => showToast("delete", message),
    error: (message) => showToast("error", message),
    warning: (message) => showToast("warning", message),
    info: (message) => showToast("info", message),
};
