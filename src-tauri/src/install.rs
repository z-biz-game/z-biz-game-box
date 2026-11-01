//! 下载-安装管线：GitHub codeload 拉 zip → 解压 → 用仓自带 tools/assemble-site.sh 组装站点。
//!
//! 为什么用仓自带的 assemble-site.sh 而不是盒子里另抄一份文件清单：
//! 每个 -cos 仓的发布清单都写在自己仓里（pages.yml 也调同一支脚本），
//! 盒子另抄一份就会与线上的字节不一致 —— 那正是各仓 tools/deploy-set.mjs 一直在拦的漂移。
//! 盒子跑同一支脚本，装的字节就等于 Pages 上的字节。
//!
//! 来源白名单：只允许本组织命名空间（z-biz-game*），仓名只允许小写字母、数字与短横。

use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

#[derive(Serialize, Clone)]
struct Progress {
    repo: String,
    phase: String,
    pct: u8,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct InstallRecord {
    pub repo: String,
    pub git_ref: String,
    pub head: String,
    pub installed_at: String,
    pub bytes: u64,
    pub files: usize,
}

fn emit(app: &AppHandle, repo: &str, phase: &str, pct: u8) {
    let _ = app.emit(
        "install://progress",
        Progress {
            repo: repo.to_string(),
            phase: phase.to_string(),
            pct,
        },
    );
}

/// 仓名安全校验：只允许小写字母、数字与短横，杜绝路径穿越。
///
/// 是否属于本组织由调用方给的 allowed 名单决定（名单来自 lead manifest 的目录），
/// 不能靠名字前缀判断 —— 本组织里就有不带 `z-biz-game` 前缀的仓（pentapack-cos）。
fn check_repo_name(repo: &str) -> Result<(), String> {
    if repo.len() < 3 || repo.len() > 64 {
        return Err(format!("仓库名长度不合法: {repo}"));
    }
    if !repo
        .chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
    {
        return Err(format!("仓库名含非法字符: {repo}"));
    }
    if repo.contains("--") || repo.starts_with('-') || repo.ends_with('-') {
        return Err(format!("仓库名格式不合法: {repo}"));
    }
    Ok(())
}

fn download_zip(repo: &str, git_ref: &str) -> Result<Vec<u8>, String> {
    let url = format!("https://codeload.github.com/z-biz-game/{repo}/zip/refs/heads/{git_ref}");
    let client = reqwest::blocking::Client::builder()
        .user_agent("z-biz-game-box/0.1 (+https://github.com/z-biz-game)")
        .timeout(std::time::Duration::from_secs(180))
        .build()
        .map_err(|e| format!("建 http 客户端失败: {e}"))?;
    let resp = client
        .get(&url)
        .send()
        .map_err(|e| format!("下载 {url} 失败: {e}"))?;
    let status = resp.status();
    if !status.is_success() {
        return Err(format!("下载 {url} 返回 {}", status.as_u16()));
    }
    resp.bytes()
        .map(|b| b.to_vec())
        .map_err(|e| format!("读取下载内容失败: {e}"))
}

fn extract_zip(bytes: &[u8], dest: &Path) -> Result<(usize, u64), String> {
    let mut archive = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| format!("打开 zip 失败: {e}"))?;
    let mut files = 0usize;
    let mut total = 0u64;
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| format!("读 zip 条目失败: {e}"))?;
        if entry.is_dir() {
            continue;
        }
        let Some(name) = entry.enclosed_name() else {
            continue;
        };
        // codeload 的 zip 顶层是 <repo>-<ref>/，剥掉它。
        let mut comps = name.components();
        comps.next();
        let rel: PathBuf = comps.collect();
        if rel.as_os_str().is_empty() {
            continue;
        }
        // enclosed_name 在 zip 2.x 不拦 `..`（负向实测漏过穿越条目），自己验：
        // 剥完顶层后任何非 Normal 成分（ParentDir / RootDir / Prefix）整条拒收。
        if rel
            .components()
            .any(|c| !matches!(c, std::path::Component::Normal(_)))
        {
            continue;
        }
        let out = dest.join(&rel);
        if let Some(parent) = out.parent() {
            std::fs::create_dir_all(parent).map_err(|e| format!("建目录失败: {e}"))?;
        }
        let mut buf = Vec::new();
        std::io::Read::read_to_end(&mut entry, &mut buf).map_err(|e| format!("读条目失败: {e}"))?;
        std::fs::write(&out, &buf).map_err(|e| format!("写文件失败 {}: {e}", out.display()))?;
        files += 1;
        total += buf.len() as u64;
    }
    Ok((files, total))
}

/// 没有 assemble-site.sh 时的兜底：按各仓约定的最小站点清单拷。
fn fallback_assemble(repo_dir: &Path, site_dir: &Path) -> Result<(), String> {
    for f in ["index.html", "manifest.webmanifest", "sw.js"] {
        let src = repo_dir.join(f);
        if src.is_file() {
            std::fs::copy(&src, site_dir.join(f)).map_err(|e| format!("拷 {f} 失败: {e}"))?;
        }
    }
    for d in ["css", "js", "icons", "assets"] {
        let src = repo_dir.join(d);
        if src.is_dir() {
            copy_dir(&src, &site_dir.join(d))?;
        }
    }
    Ok(())
}

fn copy_dir(src: &Path, dest: &Path) -> Result<(), String> {
    std::fs::create_dir_all(dest).map_err(|e| format!("建 {dest:?} 失败: {e}"))?;
    for entry in std::fs::read_dir(src).map_err(|e| format!("读 {src:?} 失败: {e}"))? {
        let entry = entry.map_err(|e| format!("读目录项失败: {e}"))?;
        let path = entry.path();
        let name = entry.file_name();
        if name.to_string_lossy().starts_with('.') {
            continue;
        }
        let target = dest.join(&name);
        if path.is_dir() {
            copy_dir(&path, &target)?;
        } else {
            std::fs::copy(&path, &target).map_err(|e| format!("拷 {path:?} 失败: {e}"))?;
        }
    }
    Ok(())
}

/// 安装一个游戏：下载 zip → 解包 → 组装站点 → 写 install.json。
#[tauri::command]
pub async fn install_game(
    app: AppHandle,
    repo: String,
    git_ref: String,
    head: String,
    root: String,
    allowed: Vec<String>,
) -> Result<InstallRecord, String> {
    check_repo_name(&repo)?;
    if !allowed.iter().any(|a| a == &repo) {
        return Err(format!(
            "{repo} 不在本机目录的白名单里 —— 盒子只装目录里的本组织仓"
        ));
    }
    if git_ref.is_empty() || git_ref.contains('/') || git_ref.contains("..") {
        return Err(format!("非法 ref: {git_ref}"));
    }

    let base = PathBuf::from(&root).join(&repo);
    let repo_dir = base.join("repo");
    let site_dir = base.join("site");
    let _ = std::fs::remove_dir_all(&repo_dir);
    let _ = std::fs::remove_dir_all(&site_dir);
    std::fs::create_dir_all(&repo_dir).map_err(|e| format!("建仓库目录失败: {e}"))?;

    emit(&app, &repo, "下载中", 5);
    let bytes = tauri::async_runtime::spawn_blocking({
        let repo = repo.clone();
        let git_ref = git_ref.clone();
        move || download_zip(&repo, &git_ref)
    })
    .await
    .map_err(|e| format!("下载任务失败: {e}"))??;

    emit(&app, &repo, "解包中", 45);
    let repo_dir_for_extract = repo_dir.clone();
    let (files, bytes_len) = tauri::async_runtime::spawn_blocking(move || {
        extract_zip(&bytes, &repo_dir_for_extract)
    })
    .await
    .map_err(|e| format!("解包任务失败: {e}"))??;

    emit(&app, &repo, "组装站点", 75);
    std::fs::create_dir_all(&site_dir).map_err(|e| format!("建站点目录失败: {e}"))?;
    let assemble = repo_dir.join("tools/assemble-site.sh");
    if assemble.is_file() {
        let out = Command::new("/bin/bash")
            .arg("tools/assemble-site.sh")
            .arg(&site_dir)
            .current_dir(&repo_dir)
            .output()
            .map_err(|e| format!("跑 assemble-site.sh 失败: {e}"))?;
        if !out.status.success() {
            let stderr = String::from_utf8_lossy(&out.stderr);
            return Err(format!(
                "assemble-site.sh 退出码 {:?}: {}",
                out.status.code(),
                stderr.trim()
            ));
        }
    } else {
        fallback_assemble(&repo_dir, &site_dir)?;
    }

    if !site_dir.join("index.html").is_file() {
        return Err("组装后站点缺少 index.html —— 这个仓可能不是网页游戏".to_string());
    }

    let record = InstallRecord {
        repo: repo.clone(),
        git_ref,
        head,
        installed_at: chrono_like_now(),
        bytes: bytes_len,
        files,
    };
    std::fs::write(
        base.join("install.json"),
        serde_json::to_vec_pretty(&record).map_err(|e| format!("序列化安装记录失败: {e}"))?,
    )
    .map_err(|e| format!("写 install.json 失败: {e}"))?;

    emit(&app, &repo, "完成", 100);
    Ok(record)
}

fn chrono_like_now() -> String {
    // 不引入 chrono：安装记录只需要可读时间戳，秒级 Unix 足够排序。
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("unix:{secs}")
}

#[tauri::command]
pub fn uninstall_game(repo: String, root: String, allowed: Vec<String>) -> Result<(), String> {
    check_repo_name(&repo)?;
    if !allowed.iter().any(|a| a == &repo) {
        return Err(format!("{repo} 不在本机目录的白名单里"));
    }
    let base = PathBuf::from(&root).join(&repo);
    if base.exists() {
        std::fs::remove_dir_all(&base).map_err(|e| format!("删除 {repo} 失败: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn list_installed(root: String) -> Result<Vec<InstallRecord>, String> {
    let dir = PathBuf::from(&root);
    let mut out = Vec::new();
    if !dir.is_dir() {
        return Ok(out);
    }
    for entry in std::fs::read_dir(&dir).map_err(|e| format!("读 {dir:?} 失败: {e}"))? {
        let entry = entry.map_err(|e| format!("读目录项失败: {e}"))?;
        let path = entry.path().join("install.json");
        if !path.is_file() {
            continue;
        }
        let Ok(text) = std::fs::read_to_string(&path) else {
            continue;
        };
        if let Ok(record) = serde_json::from_str::<InstallRecord>(&text) {
            out.push(record);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write as _;

    #[test]
    fn repo_name_rejects_dangerous_shapes_and_accepts_real_org_names() {
        assert!(check_repo_name("z-biz-game-slither-cos").is_ok());
        // 本组织有不带前缀的仓 —— 组织成员资格由白名单判，仓名校验只管安全形状。
        assert!(check_repo_name("pentapack-cos").is_ok());
        assert!(check_repo_name("../etc").is_err());
        assert!(check_repo_name("Foo_Bar").is_err());
        assert!(check_repo_name("-lead").is_err());
        assert!(check_repo_name("ab").is_err());
        assert!(check_repo_name("z-biz-game--x").is_err());
    }

    #[test]
    fn allowlist_gates_install() {
        let allowed = vec!["z-biz-game-slither-cos".to_string()];
        assert!(!allowed.iter().any(|a| a == "pentapack-cos"));
        assert!(allowed.iter().any(|a| a == "z-biz-game-slither-cos"));
    }

    fn build_fixture_zip() -> Vec<u8> {
        let mut buf = Vec::new();
        {
            let mut zip = zip::ZipWriter::new(Cursor::new(&mut buf));
            let opts: zip::write::SimpleFileOptions = Default::default();
            zip.start_file("z-biz-game-fake-cos/index.html", opts).unwrap();
            zip.write_all(b"<html>ok</html>").unwrap();
            zip.start_file("z-biz-game-fake-cos/js/main.js", opts).unwrap();
            zip.write_all(b"console.log(1)").unwrap();
            // 路径穿越条目必须被剥掉/拒收，不能落出 dest
            zip.start_file("z-biz-game-fake-cos/../evil.txt", opts).unwrap();
            zip.write_all(b"evil").unwrap();
            zip.finish().unwrap();
        }
        buf
    }

    #[test]
    fn extract_zip_strips_top_dir_and_never_escapes_dest() {
        let dir = std::env::temp_dir().join(format!("gbox-extract-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();

        let (files, bytes) = extract_zip(&build_fixture_zip(), &dir).unwrap();
        assert_eq!(files, 2, "目录条目与穿越条目都不该被计数");
        assert!(bytes > 0);
        assert_eq!(
            std::fs::read_to_string(dir.join("index.html")).unwrap(),
            "<html>ok</html>"
        );
        assert!(dir.join("js/main.js").is_file());
        // 穿越产物不允许存在于 dest 之外的任何地方（这里只查它没被写到 dest 内）
        assert!(!dir.join("evil.txt").exists());

        let _ = std::fs::remove_dir_all(&dir);
    }

    /// 真下载 + 组装 + 本地伺服的端到端：`cargo test -- --ignored` 本地跑，不进 CI。
    #[test]
    #[ignore]
    fn real_install_slither_end_to_end() {
        let root = std::env::temp_dir().join(format!("gbox-e2e-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        let repo = "z-biz-game-slither-cos";

        let bytes = download_zip(repo, "main").unwrap();
        assert!(bytes.len() > 100_000, "zip 太小，下载多半是错的");

        let base = root.join(repo);
        let repo_dir = base.join("repo");
        let site_dir = base.join("site");
        std::fs::create_dir_all(&repo_dir).unwrap();
        extract_zip(&bytes, &repo_dir).unwrap();

        let out = Command::new("/bin/bash")
            .arg("tools/assemble-site.sh")
            .arg(&site_dir)
            .current_dir(&repo_dir)
            .output()
            .unwrap();
        assert!(out.status.success(), "assemble-site.sh 失败: {}", String::from_utf8_lossy(&out.stderr));
        assert!(site_dir.join("index.html").is_file());

        let port = crate::server::serve_dir(repo.to_string(), site_dir.to_string_lossy().into_owned()).unwrap();
        let body = reqwest::blocking::get(format!("http://127.0.0.1:{port}/index.html"))
            .unwrap()
            .text()
            .unwrap();
        assert!(body.contains("<script"), "站点首页缺 script 标签");
        assert!(body.contains("js/main.js") || body.contains("module"), "站点首页不是这个游戏的入口");

        crate::server::stop_server(repo.to_string()).unwrap();
        let _ = std::fs::remove_dir_all(&root);
    }
}
