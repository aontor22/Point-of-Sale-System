import React from "react";
import { can, canUiAction } from "@/utils/permissions";

const ButtonComponent = ({ title, icon, isVisible = true, onClick, className = "", permission, ...props }) => {
    if (!isVisible) return null;

    const allowed = permission ? can(permission) : canUiAction(title);
    if (!allowed) return null;

    return (
        <button
            onClick={onClick}
            className={`
        inline-flex items-center justify-center
        h-10 px-4 rounded-sm
        text-sm font-medium
        whitespace-nowrap
        ${className}`}
            {...props}
        >
            {icon}
            {title}
        </button>
    );
};

export default ButtonComponent;
