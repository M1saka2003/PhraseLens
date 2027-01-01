use reqwest::{Client, Url};
use serde::Deserialize;
use serde_json::{Value, json};
use std::time::Duration;
use tauri::{State, WebviewWindowBuilder};
use tokio::sync::watch;

#[derive(Deserialize)]
struct Settings {
    base: String,
    model: String,
    key: String,
    thinking: bool,
}
struct Requests(watch::Sender<u32>);

fn connect(s: &Settings, path: &str) -> Result<(Client, Url, bool), String> {
    let mut url = Url::parse(s.base.trim())
        .map_err(|_| "请输入完整的 API 地址，例如 http://127.0.0.1:8088/v1")?;
    let local = matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
    if !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
        || url.host().is_none()
    {
        return Err("地址中请不要填写密码、参数或密钥。".into());
    }
    if !(url.scheme() == "https" || (local && url.scheme() == "http")) {
        return Err("仅允许本机 HTTP 地址或 HTTPS 地址。".into());
    }
    let prefix = url
        .path()
        .trim_end_matches('/')
        .trim_end_matches("/chat/completions")
        .trim_end_matches('/');
    let route = if prefix.is_empty() { "/v1" } else { prefix };
    url.set_path(&format!("{route}/{path}"));
    let mut builder = Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(if path == "models" { 12 } else { 480 }));
    if local {
        builder = builder.no_proxy();
    }
    let client = builder.build().map_err(|_| "无法初始化网络连接。")?;
    Ok((client, url, local))
}
async fn request(s: &Settings, text: Option<String>) -> Result<String, String> {
    if s.model.trim().is_empty() {
        return Err("请填写模型名称。".into());
    }
    let check = text.is_none();
    let (client, url, local) = connect(s, if check { "models" } else { "chat/completions" })?;
    let mut req = if let Some(input) = text {
        if input.trim().is_empty() || input.chars().count() > 4000 {
            return Err("请输入有效的英文段落。".into());
        }
        let mut data = json!({"model":s.model.trim(),"messages":[
            {"role":"system","content":include_str!("../../src/prompt.txt").trim()},
            {"role":"user","content":input}],
            "stream":false,"temperature":0,"max_tokens":if s.thinking {5700} else {3600}
        });
        if local {
            data["chat_template_kwargs"] = json!({"enable_thinking":s.thinking});
        } else if url.host_str().is_some_and(|h| h.ends_with(".aliyuncs.com"))
            && s.model.to_lowercase().starts_with("qwen")
        {
            data["enable_thinking"] = json!(s.thinking);
        }
        client.post(url).json(&data)
    } else {
        client.get(url)
    };
    if !s.key.trim().is_empty() {
        req = req.bearer_auth(s.key.trim())
    }
    let res = req.send().await.map_err(|err| {
        if err.is_timeout() {
            "请求超时。请缩短原文或关闭深度思考后重试。"
        } else if local {
            "无法连接本地模型，请先启动 Strata，再检查端口和模型设置。"
        } else {
            "无法连接服务。请检查 HTTPS 地址和网络。"
        }
    })?;
    let status = res.status().as_u16();
    if !(200..300).contains(&status) {
        return Err(match status {
            401 | 403 => "访问被拒绝，请检查密钥和模型权限。",
            404 if check => "服务未提供模型列表，可直接用短句测试分析。",
            404 => "模型或接口不存在，请检查 API 地址及模型名称。",
            429 => "请求过于频繁或额度不足，稍后再试。",
            400 | 413 | 422 => "模型拒绝了请求。请检查模型设置，或分成更短的句子。",
            502..=504 => "模型服务暂不可用，请稍后重试。",
            _ => "请求失败，请确认模型服务正常运行。",
        }
        .to_string()
            + &format!("（HTTP {status}）"));
    }
    let value: Value = res
        .json()
        .await
        .map_err(|_| "接口没有返回可用的 JSON。请检查服务地址。")?;
    if check {
        let list = value["data"]
            .as_array()
            .ok_or("返回格式与 OpenAI 模型列表不兼容。")?;
        if list
            .iter()
            .any(|v| v["id"].as_str() == Some(s.model.trim()))
        {
            return Ok("已连接，模型可用".into());
        }
        return Err("服务已连接，但模型列表中没有该名称。请核对模型 ID。".into());
    }
    if value["choices"][0]["finish_reason"] == "length" {
        return Err("模型输出过长，试试缩短单句，或关闭深度思考。".into());
    }
    let answer = value["choices"][0]["message"]["content"]
        .as_str()
        .unwrap_or_default();
    let answer = answer.rsplit("</think>").next().unwrap_or("").trim();
    if answer.is_empty() || answer.contains("<think>") {
        return Err("模型未给出完整解析，请重试。".into());
    }
    Ok(answer.to_owned())
}

#[tauri::command]
async fn check(settings: Settings) -> Result<String, String> {
    request(&settings, None).await
}

#[tauri::command]
async fn analyze(
    settings: Settings,
    text: String,
    state: State<'_, Requests>,
) -> Result<String, String> {
    let mut cancel = state.0.subscribe();
    tokio::select! {
        result = request(&settings,Some(text)) => result,
        _ = cancel.changed()=>Err("已取消本次分析。".into())
    }
}

#[tauri::command]
fn cancel(state: State<'_, Requests>) {
    state.0.send_modify(|v| *v = v.wrapping_add(1));
}

pub fn run() {
    tauri::Builder::default()
        .manage(Requests(watch::channel(0).0))
        .invoke_handler(tauri::generate_handler![check, analyze, cancel])
        .setup(|app| {
            let settings = &app.config().app.windows[0];
            let mut win = WebviewWindowBuilder::from_config(app, settings)?;
            if let Some(monitor) = app.primary_monitor()? {
                let sz = monitor
                    .work_area()
                    .size
                    .to_logical::<f64>(monitor.scale_factor());
                win = win.inner_size(
                    (sz.width - 38.).clamp(545., 812.),
                    (sz.height - 46.).clamp(580., 866.),
                );
            }
            // Use the existing data volume on this workstation, or the standard WebView directory elsewhere.
            let root = std::path::Path::new(r"E:\AppData");
            let profile = root.join("PhraseLens").join("WebView2");
            if root.join("Strata").is_dir() && std::fs::create_dir_all(&profile).is_ok() {
                win = win.data_directory(profile);
            }
            win.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Could not start PhraseLens");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn api_routes() {
        for (base, valid) in [
            ("http://127.0.0.1:8088/v1", true),
            ("https://example.org/v1/chat/completions", true),
            ("http://example.org", false),
            ("https://x:y@example.org", false),
        ] {
            let s = Settings {
                base: base.into(),
                key: String::new(),
                model: "test".into(),
                thinking: false,
            };
            let route = connect(&s, "chat/completions");
            assert_eq!(route.is_ok(), valid);
            if let Ok((_, url, _)) = route {
                assert_eq!(url.path(), "/v1/chat/completions")
            }
        }
    }
}
