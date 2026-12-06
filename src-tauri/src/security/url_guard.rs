use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

use url::Url;

use crate::error::{AppError, AppResult};

/// Validates a public job posting URL to prevent non-HTTP schemes and SSRF against
/// loopback, private networks, or cloud metadata endpoints.
pub fn validate_public_job_url(raw: &str) -> AppResult<Url> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Please enter a job vacancy URL.".into()));
    }

    let url = Url::parse(trimmed)
        .map_err(|_| AppError::Validation("Please enter a valid URL starting with https:// or http://.".into()))?;

    match url.scheme() {
        "http" | "https" => {}
        scheme => {
            return Err(AppError::Validation(format!(
                "Unsupported URL scheme '{scheme}'. Only http:// and https:// URLs are allowed."
            )));
        }
    }

    let host = url
        .host_str()
        .ok_or_else(|| AppError::Validation("Job URL must include a valid host name.".into()))?;

    let lower = host.to_ascii_lowercase();
    if lower == "localhost"
        || lower.ends_with(".localhost")
        || lower.ends_with(".local")
        || lower.ends_with(".internal")
    {
        return Err(AppError::Security(
            "Local or private network URLs cannot be fetched as job postings.".into(),
        ));
    }

    if let Ok(ip) = host.parse::<IpAddr>() {
        if is_non_public_ip(ip) {
            return Err(AppError::Security(
                "Private, loopback, or link-local IP addresses are not permitted for job URLs."
                    .into(),
            ));
        }
    }

    Ok(url)
}

/// Validates a configured AI provider base URL.
/// Allows localhost for local self-hosted models (e.g., Ollama, LM Studio) while enforcing HTTP(S).
pub fn validate_provider_base_url(raw: &str) -> AppResult<Url> {
    let trimmed = raw.trim();
    let url = Url::parse(trimmed).map_err(|_| {
        AppError::Validation("Provider base URL must be a valid http:// or https:// URL.".into())
    })?;

    match url.scheme() {
        "http" | "https" => {}
        scheme => {
            return Err(AppError::Validation(format!(
                "Unsupported provider base URL scheme '{scheme}'. Use http:// or https://."
            )));
        }
    }

    if url.host_str().is_none() {
        return Err(AppError::Validation(
            "Provider base URL must include a host name.".into(),
        ));
    }

    Ok(url)
}

pub fn is_non_public_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_non_public_ipv4(v4),
        IpAddr::V6(v6) => is_non_public_ipv6(v6),
    }
}

fn is_non_public_ipv4(ip: Ipv4Addr) -> bool {
    let octets = ip.octets();
    ip.is_private()
        || ip.is_loopback()
        || ip.is_link_local()
        || ip.is_broadcast()
        || ip.is_documentation()
        || ip.is_unspecified()
        || ip.is_multicast()
        // Carrier-grade NAT 100.64.0.0/10
        || (octets[0] == 100 && (octets[1] & 0b1100_0000) == 64)
}

fn is_non_public_ipv6(ip: Ipv6Addr) -> bool {
    if let Some(v4) = ip.to_ipv4_mapped() {
        return is_non_public_ipv4(v4);
    }
    let seg0 = ip.segments()[0];
    ip.is_loopback()
        || ip.is_unspecified()
        || ip.is_multicast()
        // Unique local addresses fc00::/7
        || (seg0 & 0xfe00) == 0xfc00
        // Link-local fe80::/10
        || (seg0 & 0xffc0) == 0xfe80
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_valid_https_job_url() {
        let parsed = validate_public_job_url("https://boards.greenhouse.io/acme/jobs/123").unwrap();
        assert_eq!(parsed.host_str(), Some("boards.greenhouse.io"));
    }

    #[test]
    fn blocks_file_and_ssrf_targets() {
        assert!(validate_public_job_url("file:///etc/passwd").is_err());
        assert!(validate_public_job_url("http://localhost:8080/job").is_err());
        assert!(validate_public_job_url("http://127.0.0.1/admin").is_err());
        assert!(validate_public_job_url("http://169.254.169.254/latest/meta-data").is_err());
        assert!(validate_public_job_url("http://192.168.1.5/internal").is_err());
    }

    #[test]
    fn allows_localhost_for_local_ai_provider() {
        assert!(validate_provider_base_url("http://localhost:11434/v1").is_ok());
        assert!(validate_provider_base_url("file:///tmp/model").is_err());
    }
}
