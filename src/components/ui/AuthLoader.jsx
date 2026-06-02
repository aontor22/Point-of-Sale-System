import React from "react";

export default function AuthLoader() {
    return (
        <div className="auth-loader-screen">
            <div className="auth-loader-card">
                <div className="auth-loader-logo">
                    <span>Z</span>
                </div>

                <div className="auth-loader-spinner">
                    <div></div>
                    <div></div>
                    <div></div>
                </div>

                <p>Checking authentication</p>
            </div>
        </div>
    );
}