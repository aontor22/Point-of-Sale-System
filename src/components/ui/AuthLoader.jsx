import React from "react";

export default function AuthLoader() {
    return (
        <div className="auth-loader-screen">
            <div className="auth-loader-panel">
                <div className="auth-loader-mark">
                    <div className="auth-loader-ring"></div>
                    <span>Z</span>
                </div>

                <div className="auth-loader-content">
                    <h3>Verifying Session</h3>
                    <p>Please wait while we secure your workspace</p>
                </div>

                <div className="auth-loader-bar">
                    <span></span>
                </div>
            </div>
        </div>
    );
}