#!/usr/bin/env node
// 生成 public/catalog.json —— 盒子头版的数据源。
//
// 事实源是 lead 仓的 manifest.json（组织唯一真源），目录里的仓就是本机的游戏本体：
//   - 平台：按**仓库结构**判（网页形态 = 仓里有 index.html；手机形态 = 仓里有
//     project.yml / src/*.swift），不按仓名后缀 —— `-cos` 现在表达「跨端项目」
//     这一族，手机端的仓也带 -cos，后缀不再代表形态。
//   - 简介：取仓内 README 的第一段正文（跳过标题 / 徽章 / 表格 / 代码块 / 注释）。
//   - 图标：仓内 icons/ 下的位图，URL 指向该仓的 Pages（线上就是那份字节）。
//   - 体积：本地目录实测（去掉 node_modules / .git / _scratch 这些非出货内容）。
//   - head：本地 git rev-parse HEAD —— manifest 里的 head 会过期。
//
// 用法：node tools/build-catalog.mjs [--verify-icons]
//   --verify-icons 会逐个 HEAD 一次图标 URL，404 的图标从目录里去掉
//   （默认不做网络请求，保证本地生成是离线可复现的）。

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const WORKSPACE = join(ROOT, "..");
const LEAD_MANIFEST = join(WORKSPACE, "z-biz-game-lead", "001_项目认知", "manifest.json");
const OUT = join(ROOT, "public", "catalog.json");

const verifyIcons = process.argv.includes("--verify-icons");

/** manifest 的仓名 → 本地目录；本地没有这个仓（没 clone / 已退役）就返回原样路径。 */
function resolveRepoDir(id) {
  const direct = join(WORKSPACE, id);
  if (existsSync(direct)) return direct;
  const prefixed = join(WORKSPACE, `z-biz-game-${id}`);
  return existsSync(prefixed) ? prefixed : direct;
}

const FEATURED = [
  "z-biz-game-deduction-room-cos",
  "z-biz-game-slither-cos",
  "z-biz-game-kuromasu-cos",
];

const ICON_CANDIDATES = [
  "icons/apple-touch-icon.png",
  "icons/icon-512.png",
  "icons/512.png",
  "icons/icon.png",
  "icons/128x128@2x.png",
  "icons/128x128.png",
  "app-icon.png",
];

function dirSizeKb(dir) {
  let bytes = 0;
  const walk = (d, depth) => {
    if (depth > 4) return;
    let entries = [];
    try {
      entries = readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name === "node_modules" || e.name === ".git" || e.name === "_scratch") continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else {
        try {
          bytes += statSync(p).size;
        } catch {
          /* 文件刚被清掉：跳过，不让一次竞态毁掉整份目录 */
        }
      }
    }
  };
  walk(dir, 0);
  return Math.round(bytes / 1024);
}
/** README 的第一段正文：跳过标题、徽章、表格、代码块、HTML 注释、引用块。 */
function readSummary(repoDir) {
  const readme = ["README.md", "readme.md", "README.MD"]
    .map((f) => join(repoDir, f))
    .find((p) => existsSync(p));
  if (!readme) return "";
  const text = readFileSync(readme, "utf8");
  const lines = text.split(/\r?\n/);
  let inFence = false;
  const out = [];
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const t = line.trim();
    if (!t) {
      if (out.length) break;
      continue;
    }
    if (t.startsWith("#")) continue;
    if (t.startsWith("<!--")) continue;
    if (t.startsWith("|") || t.startsWith(">")) continue;
    if (/^!\[/.test(t)) continue;
    if (/\[.*\]\(.*\)/.test(t) && t.length < 200 && /badge|shields\.io|img\.shields/i.test(t)) continue;
    if (/^\[!\[/.test(t)) continue;
    out.push(t);
  }
  let summary = out.join(" ").replace(/\s+/g, " ").trim();
  // 头版是给人读的报纸，不是 README 的 markdown 渲染器：剥掉强调/代码/链接的记号。
  summary = summary
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  return summary.length > 220 ? `${summary.slice(0, 218)}…` : summary;
}

function localHead(repoDir) {
  try {
    return execFileSync("git", ["-C", repoDir, "rev-parse", "--short=12", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function pickIcon(repoDir) {
  for (const rel of ICON_CANDIDATES) {
    if (existsSync(join(repoDir, rel))) return rel;
  }
  return "";
}

async function iconLive(url) {
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    return res.ok;
  } catch {
    return false;
  }
}

async function main() {
  if (!existsSync(LEAD_MANIFEST)) {
    console.error(`找不到 lead manifest: ${LEAD_MANIFEST}`);
    process.exit(2);
  }
  const manifest = JSON.parse(readFileSync(LEAD_MANIFEST, "utf8"));
  const games = [];

  for (const repo of manifest.repositories) {
    // 组织自己的工具仓（lead 是治理台账、box 是这个盒子本身）不是游戏产品，
    // 列进目录会让人去"下载"它们。
    if (repo.is_game === false) continue;
    const id = repo.name;
    // manifest 的 name 是远端 slug，本地目录可能带 `z-biz-game-` 前缀
    // （pentapack-cos 的目录叫 z-biz-game-pentapack-cos）——找不到就当没 clone。
    const repoDir = resolveRepoDir(id);
    // 平台按 manifest 的语言字段判（那是扫描器按**内容**算出来的，不是名字猜的）：
    // Swift = 手机端形态，其余是网页形态。
    const isSwift = (repo.language || "") === "Swift";
    const platform = isSwift ? "mobile" : "desktop";
    const pagesUrl =
      platform === "desktop" ? `https://z-biz-game.github.io/${id}/` : repo.remote ?? "";
    const iconRel = platform === "desktop" ? pickIcon(repoDir) : "";
    const summary =
      readSummary(repoDir) ||
      (platform === "desktop" ? "本组织出品的网页游戏" : "本组织出品的手机端游戏");

    games.push({
      id,
      display_name: repo.display_name || id,
      group: repo.group ?? "",
      group_label: repo.group_label ?? "",
      platform,
      summary,
      pages_url: pagesUrl,
      icon_url: iconRel ? `${pagesUrl}${iconRel}` : "",
      size_kb: dirSizeKb(repoDir),
      head: localHead(repoDir) || repo.head || "",
      git_ref: repo.default_branch || "main",
      bundle_id: repo.bundle_id ?? "",
      featured: FEATURED.includes(id),
    });
  }

  if (verifyIcons) {
    let dropped = 0;
    for (const g of games) {
      if (!g.icon_url) continue;
      if (!(await iconLive(g.icon_url))) {
        g.icon_url = "";
        dropped += 1;
      }
    }
    console.log(`图标校验：去掉 ${dropped} 个不可达 URL`);
  }

  const counts = {
    total: games.length,
    desktop: games.filter((g) => g.platform === "desktop").length,
    mobile: games.filter((g) => g.platform === "mobile").length,
  };
  const groups = [...new Map(games.map((g) => [g.group, { code: g.group, label: g.group_label }])).values()]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((g) => ({ ...g, count: games.filter((x) => x.group === g.code).length }));

  const catalog = {
    generated_at: new Date().toISOString(),
    source: "z-biz-game-lead/001_项目认知/manifest.json",
    org: manifest.organization ?? "z-biz-game",
    counts,
    groups,
    games,
  };

  writeFileSync(OUT, `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(
    `写出 ${OUT}\n  总计 ${counts.total} · 桌面可玩 ${counts.desktop} · 手机端 ${counts.mobile} · 组 ${groups.length}`,
  );
}

await main();
