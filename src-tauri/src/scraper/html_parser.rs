use scraper::{ElementRef, Html, Selector};
use serde_json::Value;

const MAX_EXTRACTED_CHARS: usize = 18_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedHtmlJob {
    pub page_title: String,
    pub extracted_text: String,
}

/// Extracts clean, readable job posting text from raw HTML, prioritizing schema.org JobPosting
/// JSON-LD metadata when available and stripping navigation/script boilerplate.
pub fn extract_job_text_from_html(html: &str) -> ParsedHtmlJob {
    let document = Html::parse_document(html);

    let page_title = extract_title(&document);
    let mut sections: Vec<String> = Vec::new();

    if let Some(json_ld_summary) = extract_job_posting_json_ld(&document) {
        sections.push(json_ld_summary);
    }

    let body_text = extract_visible_body_text(&document);
    if !body_text.is_empty() {
        sections.push(body_text);
    }

    let combined = sections.join("\n\n");
    let trimmed = truncate_chars(&combined, MAX_EXTRACTED_CHARS);

    ParsedHtmlJob {
        page_title,
        extracted_text: trimmed,
    }
}

fn extract_title(document: &Html) -> String {
    if let Ok(sel) = Selector::parse("meta[property='og:title']") {
        if let Some(meta) = document.select(&sel).next() {
            if let Some(content) = meta.value().attr("content") {
                let cleaned = normalize_inline_whitespace(content);
                if !cleaned.is_empty() {
                    return cleaned;
                }
            }
        }
    }

    if let Ok(sel) = Selector::parse("title") {
        if let Some(el) = document.select(&sel).next() {
            let cleaned = normalize_inline_whitespace(&el.text().collect::<Vec<_>>().join(" "));
            if !cleaned.is_empty() {
                return cleaned;
            }
        }
    }

    if let Ok(sel) = Selector::parse("h1") {
        if let Some(el) = document.select(&sel).next() {
            let cleaned = normalize_inline_whitespace(&el.text().collect::<Vec<_>>().join(" "));
            if !cleaned.is_empty() {
                return cleaned;
            }
        }
    }

    String::new()
}

fn extract_job_posting_json_ld(document: &Html) -> Option<String> {
    let selector = Selector::parse("script[type='application/ld+json']").ok()?;
    for script in document.select(&selector) {
        let raw = script.text().collect::<Vec<_>>().join("");
        let Ok(value) = serde_json::from_str::<Value>(raw.trim()) else {
            continue;
        };
        if let Some(job_obj) = find_job_posting_object(&value) {
            let mut lines = Vec::new();
            if let Some(title) = job_obj.get("title").and_then(Value::as_str) {
                lines.push(format!("Job Title: {}", normalize_inline_whitespace(title)));
            }
            if let Some(org) = job_obj
                .get("hiringOrganization")
                .and_then(|o| o.get("name"))
                .and_then(Value::as_str)
            {
                lines.push(format!("Company: {}", normalize_inline_whitespace(org)));
            }
            if let Some(emp_type) = job_obj.get("employmentType") {
                let text = match emp_type {
                    Value::String(s) => s.clone(),
                    Value::Array(arr) => arr
                        .iter()
                        .filter_map(Value::as_str)
                        .collect::<Vec<_>>()
                        .join(", "),
                    _ => String::new(),
                };
                if !text.is_empty() {
                    lines.push(format!(
                        "Employment Type: {}",
                        normalize_inline_whitespace(&text)
                    ));
                }
            }
            if let Some(loc) = extract_location_from_json_ld(job_obj) {
                lines.push(format!("Location: {loc}"));
            }
            if let Some(desc_html) = job_obj.get("description").and_then(Value::as_str) {
                let desc_doc = Html::parse_fragment(desc_html);
                let desc_text = collect_clean_text(desc_doc.root_element());
                if !desc_text.is_empty() {
                    lines.push(format!("Description:\n{desc_text}"));
                }
            }
            if !lines.is_empty() {
                return Some(lines.join("\n"));
            }
        }
    }
    None
}

fn find_job_posting_object(value: &Value) -> Option<&Value> {
    match value {
        Value::Object(map) => {
            if let Some(ty) = map.get("@type") {
                let is_job = match ty {
                    Value::String(s) => s.eq_ignore_ascii_case("JobPosting"),
                    Value::Array(arr) => arr
                        .iter()
                        .any(|v| v.as_str().is_some_and(|s| s.eq_ignore_ascii_case("JobPosting"))),
                    _ => false,
                };
                if is_job {
                    return Some(value);
                }
            }
            if let Some(graph) = map.get("@graph") {
                if let Some(found) = find_job_posting_object(graph) {
                    return Some(found);
                }
            }
            None
        }
        Value::Array(items) => items.iter().find_map(find_job_posting_object),
        _ => None,
    }
}

fn extract_location_from_json_ld(job_obj: &Value) -> Option<String> {
    let loc = job_obj.get("jobLocation")?;
    let first = match loc {
        Value::Array(arr) => arr.first()?,
        other => other,
    };
    let addr = first.get("address").unwrap_or(first);
    let parts: Vec<&str> = [
        addr.get("addressLocality").and_then(Value::as_str),
        addr.get("addressRegion").and_then(Value::as_str),
        addr.get("addressCountry").and_then(|c| {
            c.as_str()
                .or_else(|| c.get("name").and_then(Value::as_str))
        }),
    ]
    .into_iter()
    .flatten()
    .map(str::trim)
    .filter(|s| !s.is_empty())
    .collect();

    if parts.is_empty() {
        None
    } else {
        Some(parts.join(", "))
    }
}

fn extract_visible_body_text(document: &Html) -> String {
    for selector_str in ["main", "article", "[role='main']", "body"] {
        if let Ok(sel) = Selector::parse(selector_str) {
            if let Some(root) = document.select(&sel).next() {
                let text = collect_clean_text(root);
                if text.len() >= 120 || selector_str == "body" {
                    return text;
                }
            }
        }
    }
    String::new()
}

fn collect_clean_text(root: ElementRef<'_>) -> String {
    let mut lines: Vec<String> = Vec::new();
    let mut current_line = String::new();
    walk_element(root, &mut lines, &mut current_line);
    flush_line(&mut lines, &mut current_line);
    lines.join("\n")
}

fn walk_element(el: ElementRef<'_>, lines: &mut Vec<String>, current_line: &mut String) {
    let tag = el.value().name().to_ascii_lowercase();
    if matches!(
        tag.as_str(),
        "script" | "style" | "noscript" | "svg" | "template" | "iframe" | "nav" | "footer"
    ) {
        return;
    }

    let is_block = matches!(
        tag.as_str(),
        "p" | "div"
            | "section"
            | "article"
            | "li"
            | "h1"
            | "h2"
            | "h3"
            | "h4"
            | "h5"
            | "h6"
            | "tr"
            | "br"
    );

    if is_block {
        flush_line(lines, current_line);
    }

    if tag == "li" {
        current_line.push_str("- ");
    }

    for child in el.children() {
        match child.value() {
            scraper::Node::Text(text) => {
                let piece = normalize_inline_whitespace(text);
                if !piece.is_empty() {
                    if !current_line.is_empty() && !current_line.ends_with("- ") {
                        current_line.push(' ');
                    }
                    current_line.push_str(&piece);
                }
            }
            scraper::Node::Element(_) => {
                if let Some(child_el) = ElementRef::wrap(child) {
                    walk_element(child_el, lines, current_line);
                }
            }
            _ => {}
        }
    }

    if is_block {
        flush_line(lines, current_line);
    }
}

fn flush_line(lines: &mut Vec<String>, current_line: &mut String) {
    let trimmed = current_line.trim();
    if !trimmed.is_empty()
        && trimmed != "-"
        && lines.last().map(String::as_str) != Some(trimmed)
    {
        lines.push(trimmed.to_string());
    }
    current_line.clear();
}

fn normalize_inline_whitespace(input: &str) -> String {
    input.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn truncate_chars(input: &str, max_chars: usize) -> String {
    if input.chars().count() <= max_chars {
        return input.to_string();
    }
    input.chars().take(max_chars).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_json_ld_and_strips_scripts() {
        let html = r#"
        <html>
          <head>
            <title>Senior Rust Engineer - Acme Corp</title>
            <script type="application/ld+json">
            {
              "@context": "https://schema.org/",
              "@type": "JobPosting",
              "title": "Senior Rust Engineer",
              "hiringOrganization": { "name": "Acme Corp" },
              "employmentType": "FULL_TIME",
              "jobLocation": { "address": { "addressLocality": "Berlin", "addressCountry": "DE" } },
              "description": "<p>Build fast systems in Rust.</p><ul><li>3+ years Rust</li><li>SQLite</li></ul>"
            }
            </script>
          </head>
          <body>
            <nav>Home | Careers | Login</nav>
            <main>
              <h1>Senior Rust Engineer</h1>
              <p>Join our platform team.</p>
              <script>window.tracking = true;</script>
            </main>
          </body>
        </html>
        "#;

        let parsed = extract_job_text_from_html(html);
        assert_eq!(parsed.page_title, "Senior Rust Engineer - Acme Corp");
        assert!(parsed.extracted_text.contains("Job Title: Senior Rust Engineer"));
        assert!(parsed.extracted_text.contains("Company: Acme Corp"));
        assert!(parsed.extracted_text.contains("Berlin, DE"));
        assert!(!parsed.extracted_text.contains("window.tracking"));
        assert!(!parsed.extracted_text.contains("Home | Careers"));
    }
}
