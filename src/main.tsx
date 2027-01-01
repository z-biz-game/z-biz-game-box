import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";

import { Box } from "./Box";
import { isTauri } from "./api";
import "./styles.css";

// 管理端拆成独立 chunk：用户端（尤其手机流量）不为管理界面多下几百 KB。
const AdminApp = lazy(() => import("./admin/AdminApp").then((m) => ({ default: m.AdminApp })));

const isAdminRoute =
  typeof window !== "undefined" && /^\/admin(\/|$)/.test(window.location.pathname);

// 网页形态的壳缓存：只在用户端浏览器线上形态注册（管理端与 Tauri 离线壳不需要，dev 不注册）。
if ("serviceWorker" in navigator && import.meta.env.PROD && !isTauri() && !isAdminRoute) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {isAdminRoute ? (
      <Suspense fallback={<div className="loading">正在打开管理端…</div>}>
        <AdminApp />
      </Suspense>
    ) : (
      <Box />
    )}
  </React.StrictMode>,
);
