import React from "react";
import { toast } from "sonner";
import {
    Check,
    AlertCircle,
    AlertTriangle,
    Info,
    X,
} from "lucide-react";

const toastConfig = {
    success: {
        icon: Check,
        color: "#16a34a",
    },
    error: {
        icon: AlertCircle,
        color: "#ef4444",
    },
    warning: {
        icon: AlertTriangle,
        color: "#eab308",
    },
    info: {
        icon: Info,
        color: "#0ea5e9",
    },
};

function CustomToast({ id, type = "success", message }) {
    const config = toastConfig[type] || toastConfig.success;
    const Icon = config.icon;

    return (
        <div className="relative z-[999999] flex w-[360px] items-center gap-4 overflow-hidden rounded-md border border-slate-200 bg-white px-5 py-4 shadow-[0_8px_25px_rgba(15,23,42,0.18)] animate-toast-slide">
            <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: config.color }}
            >
                <Icon size={18} color="#ffffff" strokeWidth={3} />
            </div>

            <p className="flex-1 text-[15px] font-medium text-slate-600">
                {message}
            </p>

            <button
                type="button"
                onClick={() => toast.dismiss(id)}
                className="text-slate-400 transition hover:text-slate-700"
            >
                <X size={20} />
            </button>

            <div
                className="absolute bottom-0 left-0 h-[5px] animate-toast-progress"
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
    error: (message) => showToast("error", message),
    warning: (message) => showToast("warning", message),
    info: (message) => showToast("info", message),
};