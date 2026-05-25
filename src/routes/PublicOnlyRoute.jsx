import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { isAuthenticated } from "@/services/authService";

export default function PublicOnlyRoute() {
    if (isAuthenticated()) {
        return <Navigate to="/dashboard/admin" replace />;
    }

    return <Outlet />;
}