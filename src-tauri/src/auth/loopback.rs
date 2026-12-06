use std::collections::HashMap;
use std::net::SocketAddr;
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;
use tokio::sync::watch;
use url::Url;

use crate::error::{AppError, AppResult};

const MAX_REQUEST_BYTES: usize = 16 * 1024;
const CALLBACK_TIMEOUT_SECS: u64 = 300;

/// Parsed query parameters received on the local loopback OAuth callback.
#[derive(Debug, Clone)]
pub struct LoopbackCallbackResult {
    pub code: Option<String>,
    pub state: Option<String>,
    pub client_id: Option<String>,
    pub scope: Option<String>,
    pub error: Option<String>,
    pub error_description: Option<String>,
    pub raw_params: HashMap<String, String>,
}

/// Ephemeral HTTP loopback server bound strictly to `127.0.0.1:<port>` for OAuth PKCE redirects.
pub struct LoopbackCallbackServer {
    listener: TcpListener,
    addr: SocketAddr,
    callback_path: String,
}

impl LoopbackCallbackServer {
    /// Binds to an ephemeral port on `127.0.0.1` (never `0.0.0.0`).
    pub async fn bind(callback_path: &str) -> AppResult<Self> {
        let normalized_path = if callback_path.starts_with('/') {
            callback_path.to_string()
        } else {
            format!("/{callback_path}")
        };

        let listener = TcpListener::bind("127.0.0.1:0").await.map_err(|e| {
            AppError::Security(format!(
                "Could not open local loopback callback listener on 127.0.0.1: {e}"
            ))
        })?;

        let addr = listener.local_addr().map_err(|e| {
            AppError::Security(format!("Could not read local callback port: {e}"))
        })?;

        Ok(Self {
            listener,
            addr,
            callback_path: normalized_path,
        })
    }

    /// Returns the exact loopback redirect URI (using `127.0.0.1`, never `localhost`).
    pub fn redirect_uri(&self) -> String {
        format!("http://127.0.0.1:{}{}", self.addr.port(), self.callback_path)
    }

    /// Waits for the browser redirect on `callback_path`, ignoring unrelated browser probes
    /// (such as `/favicon.ico`), until a callback arrives, timeout elapses, or cancellation fires.
    pub async fn wait_for_callback(
        self,
        mut cancel_rx: watch::Receiver<bool>,
    ) -> AppResult<LoopbackCallbackResult> {
        let deadline = tokio::time::sleep(Duration::from_secs(CALLBACK_TIMEOUT_SECS));
        tokio::pin!(deadline);

        loop {
            tokio::select! {
                _ = &mut deadline => {
                    return Err(AppError::AiProvider(
                        "Sign-in timed out before the browser returned to Paperpuff. Please try again.".into()
                    ));
                }
                changed = cancel_rx.changed() => {
                    if changed.is_ok() && *cancel_rx.borrow() {
                        return Err(AppError::Validation("Sign-in was canceled.".into()));
                    }
                }
                accepted = self.listener.accept() => {
                    let (mut stream, _) = accepted.map_err(|e| {
                        AppError::Security(format!("Failed accepting loopback OAuth callback: {e}"))
                    })?;

                    let mut buf = vec![0u8; MAX_REQUEST_BYTES];
                    let bytes_read = match stream.read(&mut buf).await {
                        Ok(0) => continue,
                        Ok(n) => n,
                        Err(_) => continue,
                    };

                    let request = String::from_utf8_lossy(&buf[..bytes_read]);
                    let first_line = request.lines().next().unwrap_or("");
                    let mut parts = first_line.split_whitespace();
                    let method = parts.next().unwrap_or("");
                    let target = parts.next().unwrap_or("");

                    if method != "GET" {
                        let _ = write_http_response(
                            &mut stream,
                            "405 Method Not Allowed",
                            "text/plain; charset=utf-8",
                            "Method not allowed",
                        )
                        .await;
                        continue;
                    }

                    let parsed_url = match Url::parse(&format!("http://127.0.0.1{target}")) {
                        Ok(u) => u,
                        Err(_) => {
                            let _ = write_http_response(
                                &mut stream,
                                "400 Bad Request",
                                "text/plain; charset=utf-8",
                                "Invalid callback URL",
                            )
                            .await;
                            continue;
                        }
                    };

                    if parsed_url.path() != self.callback_path {
                        let _ = write_http_response(
                            &mut stream,
                            "404 Not Found",
                            "text/plain; charset=utf-8",
                            "Not found",
                        )
                        .await;
                        continue;
                    }

                    let params: HashMap<String, String> = parsed_url
                        .query_pairs()
                        .map(|(k, v)| (k.into_owned(), v.into_owned()))
                        .collect();

                    let result = LoopbackCallbackResult {
                        code: params.get("code").cloned(),
                        state: params.get("state").cloned(),
                        client_id: params.get("client_id").cloned(),
                        scope: params.get("scope").cloned(),
                        error: params.get("error").cloned(),
                        error_description: params.get("error_description").cloned(),
                        raw_params: params,
                    };

                    let is_error = result.error.is_some() || result.code.is_none();
                    let html = render_callback_html(!is_error, result.error.as_deref());
                    let _ = write_http_response(
                        &mut stream,
                        "200 OK",
                        "text/html; charset=utf-8",
                        &html,
                    )
                    .await;

                    return Ok(result);
                }
            }
        }
    }
}

async fn write_http_response(
    stream: &mut tokio::net::TcpStream,
    status: &str,
    content_type: &str,
    body: &str,
) -> std::io::Result<()> {
    let response = format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: {content_type}\r\n\
         Content-Length: {}\r\n\
         Cache-Control: no-store\r\n\
         Pragma: no-cache\r\n\
         Connection: close\r\n\
         \r\n\
         {body}",
        body.len()
    );
    stream.write_all(response.as_bytes()).await?;
    stream.flush().await
}

fn render_callback_html(success: bool, error_code: Option<&str>) -> String {
    let (badge, title, subtitle) = if success {
        (
            "Connected",
            "You're signed in to Paperpuff",
            "You can close this browser tab and return to Paperpuff.",
        )
    } else if error_code == Some("access_denied") {
        (
            "Canceled",
            "Sign-in was not completed",
            "No permissions were granted. You can close this tab and return to Paperpuff.",
        )
    } else {
        (
            "Action needed",
            "Paperpuff couldn't finish sign-in",
            "Please return to Paperpuff to see details or try again.",
        )
    };

    let badge_bg = if success { "#ecfdf3" } else { "#fef2f2" };
    let badge_fg = if success { "#067647" } else { "#b42318" };

    format!(
        r#"<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Paperpuff Sign-In</title>
  <style>
    body {{
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f8f9fc;
      color: #001850;
      padding: 24px;
    }}
    .card {{
      max-width: 420px;
      width: 100%;
      background: #ffffff;
      border: 1px solid #e5e8f0;
      border-radius: 16px;
      padding: 32px;
      box-shadow: 0 12px 32px rgba(0, 24, 80, 0.08);
      text-align: center;
    }}
    .badge {{
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      background: {badge_bg};
      color: {badge_fg};
      margin-bottom: 14px;
    }}
    h1 {{
      margin: 0 0 10px;
      font-size: 20px;
      letter-spacing: -0.02em;
    }}
    p {{
      margin: 0;
      font-size: 14px;
      line-height: 1.55;
      color: #4b5563;
    }}
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">{badge}</div>
    <h1>{title}</h1>
    <p>{subtitle}</p>
  </main>
</body>
</html>"#
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn loopback_receives_callback_and_ignores_favicon() {
        let server = LoopbackCallbackServer::bind("/auth/callback").await.unwrap();
        let redirect_uri = server.redirect_uri();
        assert!(redirect_uri.starts_with("http://127.0.0.1:"));
        assert!(redirect_uri.ends_with("/auth/callback"));

        let (_tx, rx) = watch::channel(false);
        let server_task = tokio::spawn(async move { server.wait_for_callback(rx).await });

        let client = reqwest::Client::new();
        let base = redirect_uri.trim_end_matches("/auth/callback");
        let fav = client.get(format!("{base}/favicon.ico")).send().await.unwrap();
        assert_eq!(fav.status().as_u16(), 404);

        let cb = client
            .get(format!(
                "{redirect_uri}?code=abc123&state=xyz789&client_id=oaiapp_test"
            ))
            .send()
            .await
            .unwrap();
        assert_eq!(cb.status().as_u16(), 200);

        let parsed = server_task.await.unwrap().unwrap();
        assert_eq!(parsed.code.as_deref(), Some("abc123"));
        assert_eq!(parsed.state.as_deref(), Some("xyz789"));
        assert_eq!(parsed.client_id.as_deref(), Some("oaiapp_test"));
    }

    #[tokio::test]
    async fn loopback_cancels_cleanly() {
        let server = LoopbackCallbackServer::bind("/auth/callback").await.unwrap();
        let (tx, rx) = watch::channel(false);
        let task = tokio::spawn(async move { server.wait_for_callback(rx).await });
        tx.send(true).unwrap();
        let err = task.await.unwrap().unwrap_err();
        assert!(err.to_string().contains("canceled"));
    }
}
