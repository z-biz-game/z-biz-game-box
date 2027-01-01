import React from "react";
import ReactDOM from "react-dom/client";

import { Box } from "./Box";
import { isTauri } from "./api";
import "./styles.css";

// 网页形态的壳缓存：只在浏览器线上形态注册（Tauri 离线壳不需要，dev 不注册免得缓存旧代码）。
if ("serviceWorker" in navigator && import.meta.env.PROD && !isTauri()) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Box />
  </React.StrictMode>,
);
