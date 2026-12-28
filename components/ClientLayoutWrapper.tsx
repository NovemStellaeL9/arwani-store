"use client";

import React, { useEffect } from "react";
import PWAInstallBanner from "@/components/PWAInstallBanner";
import Footer from "@/components/Footer";

export default function ClientLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((reg) => console.log("SW registered:", reg.scope))
          .catch((err) => console.warn("SW registration failed:", err));
      });
    }
  }, []);

  return (
    <div className="bg-[#FAF7F0] min-h-screen text-[#17352B] font-sans">
      <main className="w-full pb-24">{children}</main>

      <Footer />

      {/* PWA Install Banner */}
      <PWAInstallBanner />
    </div>
  );
}
