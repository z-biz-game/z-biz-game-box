#!/usr/bin/env node
// 构建盒子的「网页 / 手机形态」到 build/web/：
//   build/web/            ← 盒子 UI（vite build，VITE_GAMES_BASE=/games）+ public（catalog/manifest/sw/图标）
//   build/web/games/<id>/ ← 全部网页游戏的静态站点（各仓自己的 assemble-site.sh 组装）
//
// 用法: node tools/build-web.mjs

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildSites } from "./build-sites.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const OUT = join(ROOT, "build", "web");
const DIST = join(ROOT, "dist");

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit", ...opts });
  if (r.status !== 0) {
    console.error(`${cmd} ${args.join(" ")} 失败（exit ${r.status}）`);
    process.exit(r.status ?? 1);
  }
}

rmSync(DIST, { recursive: true, force: true });
run(join(ROOT, "node_modules", ".bin", "vite"), ["build"], {
  env: { ...process.env, VITE_GAMES_BASE: "/games" },
});
if (!existsSync(join(DIST, "index.html"))) {
  console.error("dist 缺 index.html");
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const commit = spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" });
const buildInfo = {
  version: pkg.version,
  commit: (commit.stdout || "").trim() || "unknown",
  built_at: new Date().toISOString(),
};
writeFileSync(join(DIST, "build-info.json"), JSON.stringify(buildInfo, null, 2) + "\n");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(DIST, OUT, { recursive: true });

const { failed } = buildSites({ outDir: join(OUT, "games") });
if (failed.length) {
  console.error(`有 ${failed.length} 款游戏站点组装失败，build/web 不完整`);
  process.exit(1);
}
console.log(`网页形态产物就绪: ${OUT}`);
