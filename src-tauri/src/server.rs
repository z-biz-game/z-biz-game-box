//! 内置静态服务器：把已安装的游戏站点用 http://127.0.0.1:<port> 喂给游戏窗口。
//!
//! 为什么必须走 http 而不是 file://：游戏是 ES module + service worker 的站点，
//! file:// 下 module 会被 CORS 拦掉、service worker 也注册不上。用本地 http 源，
//! 游戏跑在与线上一致的语义下（相对路径、baseURI、SW 全对）。
//!
//! 只用标准库实现：没有新依赖，也就没有 crates.io 拉不动导致构建失败的风险。

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

struct Running {
    port: u16,
    stop: Arc<AtomicBool>,
}

static SERVERS: Mutex<Option<HashMap<String, Running>>> = Mutex::new(None);

fn mime_for(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "html" | "htm" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "webmanifest" => "application/manifest+json; charset=utf-8",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "svg" => "image/svg+xml",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "wasm" => "application/wasm",
        "mp3" => "audio/mpeg",
        "ogg" => "audio/ogg",
        "wav" => "audio/wav",
        "txt" => "text/plain; charset=utf-8",
        "map" => "application/json; charset=utf-8",
        _ => "application/octet-stream",
    }
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).ok();
            if let Some(v) = hex.and_then(|h| u8::from_str_radix(h, 16).ok()) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// 把 URL 路径安全地拼到 root 下。任何越界成分（.. / 绝对路径）直接拒绝。
fn safe_join(root: &Path, url_path: &str) -> Option<PathBuf> {
    let decoded = percent_decode(url_path);
    let rel = decoded.split(['?', '#']).next().unwrap_or("");
    let rel = rel.trim_start_matches('/');
    let mut out = root.to_path_buf();
    for comp in Path::new(rel).components() {
        match comp {
            Component::Normal(c) => out.push(c),
            Component::CurDir => {}
            _ => return None,
        }
    }
    if out.is_dir() {
        out.push("index.html");
    }
    Some(out)
}

fn respond(stream: &mut TcpStream, status: &str, content_type: &str, body: &[u8], head_only: bool) {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    if !head_only {
        let _ = stream.write_all(body);
    }
    let _ = stream.flush();
}

fn handle(mut stream: TcpStream, root: PathBuf) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
    let peer = match stream.try_clone() {
        Ok(s) => s,
        Err(_) => return,
    };
    let mut reader = BufReader::new(peer);
    let mut request_line = String::new();
    if reader.read_line(&mut request_line).is_err() {
        return;
    }
    loop {
        let mut header = String::new();
        match reader.read_line(&mut header) {
            Ok(0) => break,
            Ok(_) => {
                if header.trim().is_empty() {
                    break;
                }
            }
            Err(_) => break,
        }
    }

    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("").to_uppercase();
    let target = parts.next().unwrap_or("/").to_string();
    if method != "GET" && method != "HEAD" {
        respond(&mut stream, "405 Method Not Allowed", "text/plain; charset=utf-8", b"method not allowed", false);
        return;
    }
    let head_only = method == "HEAD";

    let Some(file) = safe_join(&root, &target) else {
        respond(&mut stream, "400 Bad Request", "text/plain; charset=utf-8", b"bad path", false);
        return;
    };
    match std::fs::read(&file) {
        Ok(body) => {
            let ct = mime_for(&file);
            respond(&mut stream, "200 OK", ct, &body, head_only);
        }
        Err(_) => {
            respond(&mut stream, "404 Not Found", "text/plain; charset=utf-8", b"not found", false);
        }
    }
}

/// 起一个静态服务器，返回端口。同一个 key 重复调用返回同一个端口。
#[tauri::command]
pub fn serve_dir(key: String, dir: String) -> Result<u16, String> {
    let root = PathBuf::from(&dir);
    let root = root
        .canonicalize()
        .map_err(|e| format!("游戏目录不存在 {dir}: {e}"))?;
    if !root.is_dir() {
        return Err(format!("游戏目录不是目录: {dir}"));
    }

    let mut guard = SERVERS.lock().map_err(|e| e.to_string())?;
    let map = guard.get_or_insert_with(HashMap::new);
    if let Some(running) = map.get(&key) {
        return Ok(running.port);
    }

    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("绑定端口失败: {e}"))?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("设置非阻塞失败: {e}"))?;

    let stop = Arc::new(AtomicBool::new(false));
    let stop_thread = Arc::clone(&stop);
    let thread_root = root.clone();
    thread::spawn(move || {
        while !stop_thread.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((stream, _)) => {
                    let _ = stream.set_nonblocking(false);
                    handle(stream, thread_root.clone());
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    thread::sleep(Duration::from_millis(25));
                }
                Err(_) => {
                    thread::sleep(Duration::from_millis(120));
                }
            }
        }
    });

    map.insert(key, Running { port, stop });
    Ok(port)
}

#[tauri::command]
pub fn stop_server(key: String) -> Result<(), String> {
    let mut guard = SERVERS.lock().map_err(|e| e.to_string())?;
    if let Some(map) = guard.as_mut() {
        if let Some(running) = map.remove(&key) {
            running.stop.store(true, Ordering::Relaxed);
        }
    }
    Ok(())
}
