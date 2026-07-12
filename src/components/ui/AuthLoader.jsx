import React from "react";
import Lottie from "lottie-react";
import authAnimation from "@/assets/lottie/auth-loader.json";

export default function AuthLoader() {
    return (
        <div data-no-translate className="auth-loader-screen">
            <div className="auth-lottie-card">
                <Lottie
                    animationData={authAnimation}
                    loop
                    autoplay
                    className="auth-lottie-animation"
                />

                <h3>Verifying Session</h3>
                <p>Please wait while we secure your workspace</p>

                <div className="auth-loader-bar">
                    <span></span>
                </div>
            </div>
        </div>
    );
}