use std::sync::OnceLock;

use regex::Regex;

use crate::ai::provider::{
    RawExtractedContact, RawExtractedCustomSection, RawExtractedCustomSectionItem,
    RawExtractedEducation, RawExtractedExperience, RawExtractedLanguage, RawExtractedProfile,
    RawExtractedSkill,
};

#[derive(Debug, Clone, PartialEq, Eq)]
enum CvSection {
    Header,
    Summary,
    Experience,
    Education,
    Skills,
    Languages,
    Custom(usize),
    Ignore,
}

/// Deterministic, zero-network heuristic CV parser used when the user chooses the
/// Built-in Offline Matcher to prefill their profile without an external AI key.
pub fn parse_profile_offline(raw_text: &str) -> RawExtractedProfile {
    let lines: Vec<&str> = raw_text
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect();

    let mut header_lines = Vec::new();
    let mut summary_lines = Vec::new();
    let mut exp_lines = Vec::new();
    let mut edu_lines = Vec::new();
    let mut skill_lines = Vec::new();
    let mut lang_lines = Vec::new();
    let mut custom_buckets: Vec<(String, Vec<&str>)> = Vec::new();

    let mut section = CvSection::Header;

    for line in &lines {
        if let Some(next_section) = detect_section_heading(line, &mut custom_buckets) {
            section = next_section;
            continue;
        }
        match section {
            CvSection::Header => header_lines.push(*line),
            CvSection::Summary => summary_lines.push(*line),
            CvSection::Experience => exp_lines.push(*line),
            CvSection::Education => edu_lines.push(*line),
            CvSection::Skills => skill_lines.push(*line),
            CvSection::Languages => lang_lines.push(*line),
            CvSection::Custom(idx) => {
                if let Some((_, bucket_lines)) = custom_buckets.get_mut(idx) {
                    bucket_lines.push(*line);
                }
            }
            CvSection::Ignore => {}
        }
    }

    let contact = parse_contact_header(&header_lines, raw_text);
    let summary = summary_lines.join(" ");
    let experiences = parse_experiences(&exp_lines);
    let education = parse_education(&edu_lines);
    let skills = parse_skills(&skill_lines);
    let languages = parse_languages(&lang_lines);
    let custom_sections = custom_buckets
        .into_iter()
        .filter_map(|(title, bucket_lines)| {
            let items = parse_custom_section_items(&bucket_lines);
            if items.is_empty() {
                None
            } else {
                Some(RawExtractedCustomSection { title, items })
            }
        })
        .collect();

    RawExtractedProfile {
        contact,
        summary,
        experiences,
        education,
        skills,
        languages,
        custom_sections,
    }
}

fn detect_section_heading(
    line: &str,
    custom_buckets: &mut Vec<(String, Vec<&str>)>,
) -> Option<CvSection> {
    let stripped = line
        .trim_start_matches('#')
        .trim()
        .trim_end_matches(':')
        .trim();
    if stripped.len() > 42 || stripped.contains('@') || is_bullet(line) {
        return None;
    }

    let lower = stripped.to_ascii_lowercase();
    match lower.as_str() {
        "profile" | "summary" | "professional summary" | "about" | "about me" | "overview" => {
            Some(CvSection::Summary)
        }
        "experience"
        | "work experience"
        | "professional experience"
        | "employment"
        | "employment history"
        | "career history"
        | "work history" => Some(CvSection::Experience),
        "education" | "academic background" | "qualifications" | "academic qualifications" => {
            Some(CvSection::Education)
        }
        "skills"
        | "technical skills"
        | "core skills"
        | "core competencies"
        | "competencies"
        | "skills & technologies"
        | "technologies" => Some(CvSection::Skills),
        "languages" | "spoken languages" => Some(CvSection::Languages),
        "open source"
        | "open-source"
        | "open source work"
        | "open-source work"
        | "open source projects"
        | "projects"
        | "selected projects"
        | "personal projects"
        | "side projects"
        | "certifications"
        | "licenses & certifications"
        | "publications"
        | "awards"
        | "honors & awards"
        | "volunteering"
        | "volunteer experience"
        | "speaking"
        | "talks"
        | "talks & speaking"
        | "community"
        | "patents"
        | "interests" => {
            let idx = custom_buckets.len();
            custom_buckets.push((stripped.to_string(), Vec::new()));
            Some(CvSection::Custom(idx))
        }
        "references" => Some(CvSection::Ignore),
        _ => None,
    }
}

fn email_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?i)[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}").expect("valid email regex")
    })
}

fn phone_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(\+?\d[\d\s().\-]{7,18}\d)").expect("valid phone regex")
    })
}

fn linkedin_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?i)(?:https?://)?(?:www\.)?linkedin\.com/in/[a-z0-9\-_%]+")
            .expect("valid linkedin regex")
    })
}

fn github_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"(?i)(?:https?://)?(?:www\.)?github\.com/[a-z0-9\-_]+")
            .expect("valid github regex")
    })
}

fn date_range_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(
            r"(?i)((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4}-\d{2}|\d{4})\s*(?:[-–—]|to)\s*(present|current|now|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4}-\d{2}|\d{4})",
        )
        .expect("valid date range regex")
    })
}

fn parse_contact_header(header_lines: &[&str], full_text: &str) -> RawExtractedContact {
    let header_blob = header_lines.join("\n");
    let search_blob = if header_blob.is_empty() {
        full_text
    } else {
        &header_blob
    };

    let email = email_regex()
        .find(search_blob)
        .or_else(|| email_regex().find(full_text))
        .map(|m| m.as_str().to_string())
        .unwrap_or_default();

    let phone = phone_regex()
        .find(search_blob)
        .map(|m| m.as_str().trim().to_string())
        .filter(|p| !date_range_regex().is_match(p))
        .unwrap_or_default();

    let linkedin = linkedin_regex()
        .find(full_text)
        .map(|m| m.as_str().to_string())
        .unwrap_or_default();

    let github = github_regex()
        .find(full_text)
        .map(|m| m.as_str().to_string())
        .unwrap_or_default();

    let mut full_name = String::new();
    let mut headline = String::new();
    let mut location = String::new();
    let mut website = String::new();

    for (idx, raw) in header_lines.iter().enumerate() {
        let line = raw.trim_start_matches('#').trim();
        let has_contact_token = line.contains('@')
            || line.contains("linkedin.com")
            || line.contains("github.com")
            || line.contains("·")
            || line.contains('|');

        if idx == 0 && !has_contact_token && line.len() <= 60 {
            full_name = line.to_string();
            continue;
        }

        if idx == 1 && headline.is_empty() && !has_contact_token && line.len() <= 90 {
            headline = line.to_string();
            continue;
        }

        // Split contact metadata rows on · or |
        if line.contains('·') || line.contains('|') {
            for part in line.split(['·', '|']).map(str::trim).filter(|s| !s.is_empty()) {
                let lower = part.to_ascii_lowercase();
                if part.contains('@')
                    || lower.contains("linkedin.com")
                    || lower.contains("github.com")
                    || phone_regex().is_match(part)
                {
                    continue;
                }
                if website.is_empty()
                    && (lower.starts_with("http")
                        || lower.ends_with(".dev")
                        || lower.ends_with(".io")
                        || lower.ends_with(".com")
                        || lower.ends_with(".me")
                        || lower.ends_with(".org"))
                {
                    website = part.to_string();
                } else if location.is_empty() && part.len() <= 55 {
                    location = part.to_string();
                }
            }
        }
    }

    RawExtractedContact {
        full_name,
        headline,
        email,
        phone,
        location,
        website,
        linkedin,
        github,
    }
}

fn parse_experiences(lines: &[&str]) -> Vec<RawExtractedExperience> {
    let mut entries: Vec<RawExtractedExperience> = Vec::new();
    let date_re = date_range_regex();

    for line in lines {
        if is_bullet(line) {
            let bullet = strip_bullet(line);
            if !bullet.is_empty() {
                if let Some(current) = entries.last_mut() {
                    current.highlights.push(bullet);
                }
            }
            continue;
        }

        if let Some(caps) = date_re.captures(line) {
            let start_date = caps.get(1).map(|m| m.as_str().trim()).unwrap_or("").to_string();
            let end_raw = caps.get(2).map(|m| m.as_str().trim()).unwrap_or("");
            let is_current = matches!(
                end_raw.to_ascii_lowercase().as_str(),
                "present" | "current" | "now"
            );
            let end_date = if is_current || end_raw.is_empty() {
                None
            } else {
                Some(end_raw.to_string())
            };

            let without_dates = date_re
                .replace(line, "")
                .trim()
                .trim_matches(|c: char| matches!(c, '|' | '·' | '-' | '–' | '—' | '(' | ')' | ','))
                .trim()
                .to_string();

            let (role, company, location) = split_role_company_location(&without_dates);
            entries.push(RawExtractedExperience {
                role,
                company,
                location,
                start_date,
                end_date,
                current: is_current,
                summary: String::new(),
                highlights: Vec::new(),
                technologies: Vec::new(),
            });
            continue;
        }

        // Line right after a header-only experience line (e.g., "Acme Corp · Berlin")
        if let Some(current) = entries.last_mut() {
            if current.company.is_empty() && current.highlights.is_empty() && line.len() <= 90 {
                let parts: Vec<&str> = line
                    .split(['·', '|', '—'])
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .collect();
                if let Some(first) = parts.first() {
                    current.company = (*first).to_string();
                }
                if let Some(second) = parts.get(1) {
                    current.location = (*second).to_string();
                }
                continue;
            }

            if line.len() > 12 {
                current.highlights.push((*line).to_string());
            }
        }
    }

    entries
}

fn split_role_company_location(text: &str) -> (String, String, String) {
    if let Some((left, right)) = split_once_ci(text, " at ") {
        let right_parts: Vec<&str> = right.split(['·', '|', ',']).map(str::trim).collect();
        let company = right_parts.first().copied().unwrap_or("").to_string();
        let location = right_parts.get(1).copied().unwrap_or("").to_string();
        return (left.trim().to_string(), company, location);
    }

    for sep in [" | ", " · ", " — ", " - "] {
        if let Some((left, right)) = text.split_once(sep) {
            let right_parts: Vec<&str> = right.split(['·', '|']).map(str::trim).collect();
            let company = right_parts.first().copied().unwrap_or("").to_string();
            let location = right_parts.get(1).copied().unwrap_or("").to_string();
            return (left.trim().to_string(), company, location);
        }
    }

    (text.trim().to_string(), String::new(), String::new())
}

fn parse_education(lines: &[&str]) -> Vec<RawExtractedEducation> {
    let mut entries: Vec<RawExtractedEducation> = Vec::new();
    let date_re = date_range_regex();

    for line in lines {
        if is_bullet(line) {
            if let Some(last) = entries.last_mut() {
                let bullet = strip_bullet(line);
                if !bullet.is_empty() {
                    last.highlights.push(bullet);
                }
            }
            continue;
        }

        if let Some(caps) = date_re.captures(line) {
            let start_date = caps.get(1).map(|m| m.as_str().trim()).unwrap_or("").to_string();
            let end_date = caps
                .get(2)
                .map(|m| m.as_str().trim())
                .filter(|s| !s.is_empty())
                .map(ToString::to_string);

            let without_dates = date_re
                .replace(line, "")
                .trim()
                .trim_matches(|c: char| matches!(c, '|' | '·' | '-' | '–' | '—' | '(' | ')' | ','))
                .trim()
                .to_string();

            let (degree, field_of_study, institution) = split_degree_and_school(&without_dates);
            entries.push(RawExtractedEducation {
                degree,
                field_of_study,
                institution,
                location: String::new(),
                start_date,
                end_date,
                honors: String::new(),
                highlights: Vec::new(),
            });
            continue;
        }

        if let Some(last) = entries.last_mut() {
            if last.institution.is_empty() && line.len() <= 100 {
                let parts: Vec<&str> = line
                    .split(['·', '|'])
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .collect();
                if let Some(inst) = parts.first() {
                    last.institution = (*inst).to_string();
                }
                if let Some(loc) = parts.get(1) {
                    last.location = (*loc).to_string();
                }
                if let Some(honors) = parts.get(2) {
                    last.honors = (*honors).to_string();
                }
                continue;
            }
        }

        // Single-line education entry without a date range
        let (degree, field_of_study, institution) = split_degree_and_school(line);
        if !degree.is_empty() || !institution.is_empty() {
            entries.push(RawExtractedEducation {
                degree,
                field_of_study,
                institution,
                location: String::new(),
                start_date: String::new(),
                end_date: None,
                honors: String::new(),
                highlights: Vec::new(),
            });
        }
    }

    entries
}

fn split_degree_and_school(text: &str) -> (String, String, String) {
    let mut main = text;
    let mut institution = String::new();

    for sep in [" · ", " | ", " — ", " - "] {
        if let Some((left, right)) = text.split_once(sep) {
            main = left.trim();
            institution = right.trim().to_string();
            break;
        }
    }

    if let Some((deg, field)) = main.split_once(',') {
        (deg.trim().to_string(), field.trim().to_string(), institution)
    } else if let Some((deg, field)) = split_once_ci(main, " in ") {
        (deg.trim().to_string(), field.trim().to_string(), institution)
    } else {
        (main.trim().to_string(), String::new(), institution)
    }
}

fn parse_skills(lines: &[&str]) -> Vec<RawExtractedSkill> {
    let mut out = Vec::new();
    for line in lines {
        let clean = strip_bullet(line);
        let (category, rest) = if let Some((cat, items)) = clean.split_once(':') {
            if cat.trim().len() <= 32 && !items.trim().is_empty() {
                (cat.trim().to_string(), items.trim())
            } else {
                ("General".to_string(), clean.as_str())
            }
        } else {
            ("General".to_string(), clean.as_str())
        };

        for token in rest.split([',', '·', '|', ';']).map(str::trim) {
            let item = token.trim_matches(|c: char| c == '•' || c == '-').trim();
            if !item.is_empty() && item.len() <= 45 {
                out.push(RawExtractedSkill {
                    name: item.to_string(),
                    category: category.clone(),
                    proficiency: None,
                });
            }
        }
    }
    out
}

fn parse_languages(lines: &[&str]) -> Vec<RawExtractedLanguage> {
    let mut out = Vec::new();
    for line in lines {
        let clean = strip_bullet(line);
        for chunk in clean.split(['·', '|', ',', ';']).map(str::trim) {
            if chunk.is_empty() {
                continue;
            }
            if let Some((name, rest)) = chunk.split_once('(') {
                let prof = rest.trim_end_matches(')').trim();
                out.push(RawExtractedLanguage {
                    name: name.trim().to_string(),
                    proficiency: prof.to_string(),
                });
            } else if let Some((name, prof)) = chunk.split_once(':').or_else(|| chunk.split_once(" - ")) {
                out.push(RawExtractedLanguage {
                    name: name.trim().to_string(),
                    proficiency: prof.trim().to_string(),
                });
            } else if chunk.len() <= 30 {
                out.push(RawExtractedLanguage {
                    name: chunk.to_string(),
                    proficiency: "Professional (C1)".to_string(),
                });
            }
        }
    }
    out
}

fn parse_custom_section_items(lines: &[&str]) -> Vec<RawExtractedCustomSectionItem> {
    let mut entries: Vec<RawExtractedCustomSectionItem> = Vec::new();
    let date_re = date_range_regex();
    let url_re = OnceLock::new();
    let url_pattern = url_re.get_or_init(|| {
        Regex::new(r"(?i)(?:https?://)?(?:www\.)?[a-z0-9\-]+\.[a-z]{2,}(?:/[^\s·|,]*)?")
            .expect("valid url regex")
    });

    for line in lines {
        if is_bullet(line) {
            let bullet = strip_bullet(line);
            if !bullet.is_empty() {
                if let Some(current) = entries.last_mut() {
                    current.highlights.push(bullet);
                } else {
                    entries.push(RawExtractedCustomSectionItem {
                        title: bullet,
                        ..Default::default()
                    });
                }
            }
            continue;
        }

        let mut start_date = String::new();
        let mut end_date: Option<String> = None;
        let mut is_current = false;
        let working = if let Some(caps) = date_re.captures(line) {
            start_date = caps.get(1).map(|m| m.as_str().trim()).unwrap_or("").to_string();
            let end_raw = caps.get(2).map(|m| m.as_str().trim()).unwrap_or("");
            is_current = matches!(
                end_raw.to_ascii_lowercase().as_str(),
                "present" | "current" | "now"
            );
            if !is_current && !end_raw.is_empty() {
                end_date = Some(end_raw.to_string());
            }
            date_re
                .replace(line, "")
                .trim()
                .trim_matches(|c: char| matches!(c, '|' | '·' | '-' | '–' | '—' | '(' | ')' | ','))
                .trim()
                .to_string()
        } else {
            (*line).to_string()
        };

        let mut url = String::new();
        let mut parts: Vec<String> = Vec::new();
        for part in working.split(['·', '|', '—']).map(str::trim).filter(|s| !s.is_empty()) {
            if url.is_empty() && url_pattern.is_match(part) && !part.contains(' ') {
                url = part.to_string();
            } else {
                parts.push(part.to_string());
            }
        }

        // Handle "Project Name - Subtitle" when no ·/| separator was used.
        if parts.len() == 1 {
            if let Some((left, right)) = parts[0].split_once(" - ") {
                parts = vec![left.trim().to_string(), right.trim().to_string()];
            }
        }

        let title = parts.first().cloned().unwrap_or_default();
        let subtitle = if parts.len() > 1 {
            parts[1..].join(" · ")
        } else {
            String::new()
        };

        if !title.is_empty() {
            entries.push(RawExtractedCustomSectionItem {
                title,
                subtitle,
                location: String::new(),
                url,
                start_date,
                end_date,
                current: is_current,
                summary: String::new(),
                highlights: Vec::new(),
                technologies: Vec::new(),
            });
        }
    }

    entries
}

fn is_bullet(line: &str) -> bool {
    let t = line.trim_start();
    t.starts_with("- ")
        || t.starts_with("• ")
        || t.starts_with("* ")
        || t.starts_with("▪ ")
        || t.starts_with("– ")
}

fn strip_bullet(line: &str) -> String {
    let t = line.trim_start();
    for prefix in ["- ", "• ", "* ", "▪ ", "– "] {
        if let Some(rest) = t.strip_prefix(prefix) {
            return rest.trim().to_string();
        }
    }
    t.trim().to_string()
}

fn split_once_ci<'a>(haystack: &'a str, needle: &str) -> Option<(&'a str, &'a str)> {
    let lower = haystack.to_ascii_lowercase();
    let idx = lower.find(&needle.to_ascii_lowercase())?;
    Some((&haystack[..idx], &haystack[idx + needle.len()..]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_realistic_cv_text_into_structured_profile() {
        let sample = r#"
Elena Novak
Senior Frontend & Desktop Engineer
Amsterdam, Netherlands · elena@example.com · +31 6 1234 5678 · elena.dev · github.com/elena

Summary
Product-minded engineer with 7 years of experience building accessible web and desktop applications.

Experience
Senior Software Engineer at Bright Studio (2022-03 - Present)
- Built local-first Tauri desktop workflows in Rust and TypeScript.
- Improved WCAG keyboard navigation across core views.

Frontend Engineer | Harbor Tech | Jan 2019 - Feb 2022
- Shipped design system components used by 15 product teams.

Open Source
Paperpuff | Creator & Maintainer | github.com/vmiguellima/paperpuff (2026-01 - Present)
- Built a local-first AI CV tailoring app with Rust, Tauri, and encrypted SQLite storage.

Education
MSc, Computer Science 2016 - 2018
University of Amsterdam · Amsterdam · Cum Laude

Skills
Languages: TypeScript, Rust, SQL
Frameworks: React, Tauri

Languages
English (Fluent) · Dutch (Native) · German (Intermediate)
"#;

        let parsed = parse_profile_offline(sample);
        assert_eq!(parsed.contact.full_name, "Elena Novak");
        assert_eq!(parsed.contact.headline, "Senior Frontend & Desktop Engineer");
        assert_eq!(parsed.contact.email, "elena@example.com");
        assert_eq!(parsed.contact.location, "Amsterdam, Netherlands");
        assert_eq!(parsed.contact.website, "elena.dev");
        assert_eq!(parsed.contact.github, "github.com/elena");
        assert!(parsed.summary.contains("Product-minded engineer"));

        assert_eq!(parsed.experiences.len(), 2);
        assert_eq!(parsed.experiences[0].role, "Senior Software Engineer");
        assert_eq!(parsed.experiences[0].company, "Bright Studio");
        assert!(parsed.experiences[0].current);
        assert_eq!(parsed.experiences[0].highlights.len(), 2);

        assert_eq!(parsed.custom_sections.len(), 1);
        assert_eq!(parsed.custom_sections[0].title, "Open Source");
        assert_eq!(parsed.custom_sections[0].items.len(), 1);
        assert_eq!(parsed.custom_sections[0].items[0].title, "Paperpuff");
        assert_eq!(parsed.custom_sections[0].items[0].subtitle, "Creator & Maintainer");
        assert_eq!(parsed.custom_sections[0].items[0].url, "github.com/vmiguellima/paperpuff");
        assert!(parsed.custom_sections[0].items[0].current);
        assert_eq!(parsed.custom_sections[0].items[0].highlights.len(), 1);

        assert_eq!(parsed.education.len(), 1);
        assert_eq!(parsed.education[0].degree, "MSc");
        assert_eq!(parsed.education[0].field_of_study, "Computer Science");
        assert_eq!(parsed.education[0].institution, "University of Amsterdam");

        assert_eq!(parsed.skills.len(), 5);
        assert_eq!(parsed.skills[0].category, "Languages");
        assert_eq!(parsed.languages.len(), 3);
        assert_eq!(parsed.languages[1].name, "Dutch");
        assert_eq!(parsed.languages[1].proficiency, "Native");
    }
}
