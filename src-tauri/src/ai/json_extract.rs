use serde::de::DeserializeOwned;

use crate::error::{AppError, AppResult};

/// Extracts and deserializes a JSON object from an LLM response, gracefully handling
/// optional markdown code fences or leading/trailing prose.
pub fn parse_json_response<T: DeserializeOwned>(raw: &str) -> AppResult<T> {
    let trimmed = raw.trim();

    if let Ok(parsed) = serde_json::from_str::<T>(trimmed) {
        return Ok(parsed);
    }

    // Strip fenced markdown blocks such as ```json ... ```
    if let Some(fenced) = strip_code_fence(trimmed) {
        if let Ok(parsed) = serde_json::from_str::<T>(fenced) {
            return Ok(parsed);
        }
    }

    // Locate outermost balanced JSON object { ... }
    if let (Some(start), Some(end)) = (trimmed.find('{'), trimmed.rfind('}')) {
        if end > start {
            let candidate = &trimmed[start..=end];
            if let Ok(parsed) = serde_json::from_str::<T>(candidate) {
                return Ok(parsed);
            }
        }
    }

    Err(AppError::AiProvider(
        "The AI provider returned a response that was not valid structured JSON. Try again or switch models."
            .into(),
    ))
}

fn strip_code_fence(input: &str) -> Option<&str> {
    let start_fence = input.find("```")?;
    let after_start = &input[start_fence + 3..];
    let first_newline = after_start.find('\n')?;
    let body = &after_start[first_newline + 1..];
    let end_fence = body.rfind("```")?;
    Some(body[..end_fence].trim())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    #[derive(Debug, Deserialize, PartialEq, Eq)]
    struct Sample {
        title: String,
    }

    #[test]
    fn parses_fenced_and_wrapped_json() {
        let fenced = "Here is the JSON:\n```json\n{\"title\": \"Engineer\"}\n```";
        let res: Sample = parse_json_response(fenced).unwrap();
        assert_eq!(res.title, "Engineer");
    }
}
