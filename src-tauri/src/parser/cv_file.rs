use std::fs;
use std::io::{Cursor, Read};
use std::path::Path;

use quick_xml::events::Event;
use quick_xml::Reader;
use serde::{Deserialize, Serialize};
use zip::ZipArchive;

use crate::error::{AppError, AppResult};

const MAX_CV_FILE_BYTES: usize = 10 * 1024 * 1024; // 10 MB
const MAX_EXTRACTED_CHARS: usize = 24_000;

/// Result of reading an existing CV file (.pdf, .docx, .txt, .md) into clean text.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ParsedCvFile {
    pub file_name: String,
    pub format: String,
    pub byte_size: usize,
    pub character_count: usize,
    pub extracted_text: String,
}

/// Reads a CV file from a local filesystem path and extracts readable text.
pub fn read_cv_file_from_path(raw_path: &str) -> AppResult<ParsedCvFile> {
    let trimmed = raw_path.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation("Please select a CV file.".into()));
    }

    let path = Path::new(trimmed);
    let metadata = fs::metadata(path)
        .map_err(|e| AppError::Validation(format!("Could not read selected file: {e}")))?;

    if metadata.len() as usize > MAX_CV_FILE_BYTES {
        return Err(AppError::Validation(
            "Selected file is larger than 10 MB. Please choose a smaller CV file.".into(),
        ));
    }

    let bytes = fs::read(path)
        .map_err(|e| AppError::Validation(format!("Could not open selected file: {e}")))?;

    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("cv")
        .to_string();

    extract_text_from_cv_bytes(&file_name, &bytes)
}

/// Extracts readable text from CV file bytes (used for both native file picker and drag-and-drop).
pub fn extract_text_from_cv_bytes(file_name: &str, bytes: &[u8]) -> AppResult<ParsedCvFile> {
    if bytes.is_empty() {
        return Err(AppError::Validation("The selected file is empty.".into()));
    }
    if bytes.len() > MAX_CV_FILE_BYTES {
        return Err(AppError::Validation(
            "Selected file is larger than 10 MB. Please choose a smaller CV file.".into(),
        ));
    }

    let ext = Path::new(file_name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();

    let (format, raw_text) = match ext.as_str() {
        "pdf" => ("PDF".to_string(), extract_pdf_text(bytes)?),
        "docx" => ("DOCX".to_string(), extract_docx_text(bytes)?),
        "txt" | "text" => ("TXT".to_string(), extract_utf8_text(bytes)),
        "md" | "markdown" => ("Markdown".to_string(), extract_utf8_text(bytes)),
        other => {
            return Err(AppError::Validation(format!(
                "Unsupported file type '.{other}'. Please upload a PDF, DOCX, TXT, or Markdown (.md) file, or paste your CV text directly."
            )));
        }
    };

    let cleaned = normalize_extracted_text(&raw_text);
    if cleaned.len() < 20 {
        let hint = if ext == "pdf" {
            "This PDF appears to be a scanned image without selectable text. Try exporting a text-based PDF or pasting your CV text directly."
        } else {
            "Very little readable text was found in this file. Try pasting your CV text directly instead."
        };
        return Err(AppError::Validation(hint.into()));
    }

    let truncated: String = cleaned.chars().take(MAX_EXTRACTED_CHARS).collect();
    let character_count = truncated.chars().count();

    Ok(ParsedCvFile {
        file_name: file_name.to_string(),
        format,
        byte_size: bytes.len(),
        character_count,
        extracted_text: truncated,
    })
}

fn extract_utf8_text(bytes: &[u8]) -> String {
    let text = String::from_utf8_lossy(bytes);
    text.trim_start_matches('\u{feff}').to_string()
}

fn extract_pdf_text(bytes: &[u8]) -> AppResult<String> {
    let raw = std::panic::catch_unwind(|| pdf_extract::extract_text_from_mem(bytes))
        .map_err(|_| {
            AppError::Validation(
                "Could not parse this PDF file. Try saving a fresh copy or pasting your CV text directly."
                    .into(),
            )
        })?
        .map_err(|e| {
            AppError::Validation(format!(
                "Could not read text from PDF ({e}). If it is password-protected or scanned, paste your CV text directly."
            ))
        })?;

    Ok(raw)
}

fn extract_docx_text(bytes: &[u8]) -> AppResult<String> {
    let cursor = Cursor::new(bytes);
    let mut archive = ZipArchive::new(cursor).map_err(|_| {
        AppError::Validation(
            "Could not open this DOCX file (it may be corrupted or an older .doc format). Save as .docx or .pdf, or paste text directly."
                .into(),
        )
    })?;

    let mut sections: Vec<String> = Vec::new();

    // Extract header XML parts first (many CVs place name/email/phone inside Word headers).
    let header_names: Vec<String> = (0..archive.len())
        .filter_map(|i| archive.by_index(i).ok().map(|f| f.name().to_string()))
        .filter(|name| name.starts_with("word/header") && name.ends_with(".xml"))
        .collect();

    for name in header_names {
        if let Ok(mut file) = archive.by_name(&name) {
            let mut xml = String::new();
            if file.read_to_string(&mut xml).is_ok() {
                let text = extract_wordprocessing_xml_text(&xml);
                if !text.trim().is_empty() {
                    sections.push(text);
                }
            }
        }
    }

    // Main document body.
    let mut doc_xml = String::new();
    {
        let mut doc_file = archive.by_name("word/document.xml").map_err(|_| {
            AppError::Validation("This DOCX file is missing word/document.xml.".into())
        })?;
        doc_file
            .read_to_string(&mut doc_xml)
            .map_err(|e| AppError::Validation(format!("Could not read DOCX contents: {e}")))?;
    }

    let body_text = extract_wordprocessing_xml_text(&doc_xml);
    if !body_text.trim().is_empty() {
        sections.push(body_text);
    }

    Ok(sections.join("\n\n"))
}

fn extract_wordprocessing_xml_text(xml: &str) -> String {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);

    let mut out = String::new();
    let mut buf = Vec::new();
    let mut in_text_node = false;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => {
                let qname = e.name();
                if local_tag_name(qname.as_ref()) == b"t" {
                    in_text_node = true;
                }
            }
            Ok(Event::Empty(e)) => {
                let qname = e.name();
                match local_tag_name(qname.as_ref()) {
                    b"br" | b"cr" => out.push('\n'),
                    b"tab" => out.push_str("  "),
                    _ => {}
                }
            }
            Ok(Event::Text(e)) if in_text_node => {
                if let Ok(text) = e.unescape() {
                    out.push_str(&text);
                }
            }
            Ok(Event::End(e)) => {
                let qname = e.name();
                match local_tag_name(qname.as_ref()) {
                    b"t" => in_text_node = false,
                    b"p" | b"tr" if !out.ends_with('\n') => {
                        out.push('\n');
                    }
                    b"tc" if !out.ends_with(' ') && !out.ends_with('\n') => {
                        out.push_str(" | ");
                    }
                    _ => {}
                }
            }
            Ok(Event::Eof) => break,
            Err(_) => break,
            _ => {}
        }
        buf.clear();
    }

    out
}

fn local_tag_name(raw: &[u8]) -> &[u8] {
    match raw.iter().rposition(|&b| b == b':') {
        Some(pos) => &raw[pos + 1..],
        None => raw,
    }
}

fn normalize_extracted_text(raw: &str) -> String {
    let mut lines: Vec<String> = Vec::new();
    let mut prev_blank = false;

    for raw_line in raw.replace("\r\n", "\n").replace('\r', "\n").lines() {
        let cleaned = raw_line
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ");
        if cleaned.is_empty() {
            if !prev_blank && !lines.is_empty() {
                lines.push(String::new());
                prev_blank = true;
            }
        } else {
            lines.push(cleaned);
            prev_blank = false;
        }
    }

    lines.join("\n").trim().to_string()
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    use super::*;
    use crate::domain::cv::{CvDocument, TailoredExperience, TailoredSkill};
    use crate::domain::profile::ContactInfo;
    use crate::domain::settings::PageSize;
    use crate::pdf::classic_editorial::ClassicEditorialPdfRenderer;
    use crate::pdf::PdfLayoutRenderer;

    #[test]
    fn extracts_docx_header_and_body_paragraphs() {
        let mut cursor = Cursor::new(Vec::new());
        {
            let mut zip = ZipWriter::new(&mut cursor);
            let opts = SimpleFileOptions::default();

            zip.start_file("word/header1.xml", opts).unwrap();
            zip.write_all(
                br#"<?xml version="1.0" encoding="UTF-8"?>
                <w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                  <w:p><w:r><w:t>Clara Lindholm - clara@example.com</w:t></w:r></w:p>
                </w:hdr>"#,
            )
            .unwrap();

            zip.start_file("word/document.xml", opts).unwrap();
            zip.write_all(
                br#"<?xml version="1.0" encoding="UTF-8"?>
                <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                  <w:body>
                    <w:p><w:r><w:t>Experience</w:t></w:r></w:p>
                    <w:p><w:r><w:t>Senior Designer at Studio North (2021 - Present)</w:t></w:r></w:p>
                  </w:body>
                </w:document>"#,
            )
            .unwrap();
            zip.finish().unwrap();
        }

        let parsed = extract_text_from_cv_bytes("clara_cv.docx", cursor.get_ref()).unwrap();
        assert_eq!(parsed.format, "DOCX");
        assert!(parsed.extracted_text.contains("Clara Lindholm"));
        assert!(parsed.extracted_text.contains("Senior Designer at Studio North"));
    }

    #[test]
    fn extracts_text_from_generated_pdf_roundtrip() {
        let cv = CvDocument {
            contact: ContactInfo {
                full_name: "Jonas Berg".into(),
                headline: "Staff Engineer".into(),
                email: "jonas@example.com".into(),
                location: "Oslo, Norway".into(),
                ..Default::default()
            },
            target_role: "Staff Platform Engineer".into(),
            summary: "Distributed systems engineer building reliable Rust platforms.".into(),
            experiences: vec![TailoredExperience {
                source_id: "e1".into(),
                role: "Staff Engineer".into(),
                company: "Fjord Cloud".into(),
                location: "Oslo".into(),
                start_date: "2021".into(),
                end_date: None,
                current: true,
                highlights: vec!["Scaled telemetry pipeline to 2M events per second.".into()],
                included: true,
            }],
            education: vec![],
            skills: vec![TailoredSkill {
                source_id: "s1".into(),
                name: "Rust".into(),
                category: "Languages".into(),
                included: true,
            }],
            languages: vec![],
            custom_sections: vec![crate::domain::cv::TailoredCustomSection {
                source_id: "sec-oss".into(),
                title: "Open Source".into(),
                items: vec![crate::domain::cv::TailoredCustomSectionItem {
                    source_id: "oss-1".into(),
                    title: "Paperpuff".into(),
                    subtitle: "Creator".into(),
                    location: String::new(),
                    url: "github.com/vmiguellima/paperpuff".into(),
                    start_date: "2026".into(),
                    end_date: None,
                    current: true,
                    highlights: vec!["Built local-first AI CV tailoring app.".into()],
                    included: true,
                }],
                included: true,
            }],
            language: None,
            labels: None,
        };

        let pdf_bytes = ClassicEditorialPdfRenderer::new()
            .render(&cv, PageSize::A4)
            .unwrap();
        let parsed = extract_text_from_cv_bytes("jonas_cv.pdf", &pdf_bytes).unwrap();
        assert_eq!(parsed.format, "PDF");
        assert!(parsed.extracted_text.contains("Jonas Berg"));
        assert!(parsed.extracted_text.contains("Fjord Cloud"));
        assert!(parsed.extracted_text.contains("OPEN SOURCE"));
        assert!(parsed.extracted_text.contains("Paperpuff"));
    }

    #[test]
    fn renders_localized_headings_and_present_label_in_pdf_roundtrip() {
        let pt_labels = crate::domain::cv::CvLabels {
            profile: "Perfil".into(),
            experience: "Experiência".into(),
            education: "Formação".into(),
            skills: "Competências".into(),
            languages: "Idiomas".into(),
            contact: "Contacto".into(),
            present: "Atual".into(),
            core_skills: "Principais".into(),
        };
        let cv = CvDocument {
            contact: ContactInfo {
                full_name: "Inês Ferreira".into(),
                email: "ines@example.com".into(),
                location: "Lisboa, Portugal".into(),
                ..Default::default()
            },
            target_role: "Engenheira de Software".into(),
            summary: "Engenheira focada em aplicações locais.".into(),
            experiences: vec![TailoredExperience {
                source_id: "e1".into(),
                role: "Engenheira Sénior".into(),
                company: "Atlantic Labs".into(),
                location: "Lisboa".into(),
                start_date: "2023-01".into(),
                end_date: None,
                current: true,
                highlights: vec!["Construiu exportação PDF multilingue.".into()],
                included: true,
            }],
            education: vec![],
            skills: vec![TailoredSkill {
                source_id: "s1".into(),
                name: "Rust".into(),
                category: String::new(),
                included: true,
            }],
            languages: vec![],
            custom_sections: vec![],
            language: Some("pt".into()),
            labels: Some(pt_labels),
        };

        let classic_bytes = ClassicEditorialPdfRenderer::new()
            .render(&cv, PageSize::A4)
            .unwrap();
        let classic_text = extract_text_from_cv_bytes("ines_pt.pdf", &classic_bytes)
            .unwrap()
            .extracted_text;
        assert!(classic_text.contains("PERFIL"));
        assert!(classic_text.contains("EXPERIÊNCIA"));
        assert!(classic_text.contains("COMPETÊNCIAS"));
        assert!(classic_text.contains("Atual"));
        assert!(classic_text.contains("Principais"));

        let modern_bytes = crate::pdf::styled_renderer::render_styled_cv_pdf(
            &crate::domain::template::modern_executive_style(),
            &cv,
            PageSize::A4,
        )
        .unwrap();
        let modern_text = extract_text_from_cv_bytes("ines_pt_modern.pdf", &modern_bytes)
            .unwrap()
            .extracted_text;
        assert!(modern_text.contains("CONTACTO"));
        assert!(modern_text.contains("EXPERIÊNCIA"));
        assert!(modern_text.contains("Atual"));
    }

    #[test]
    fn rejects_unsupported_extensions() {
        let err = extract_text_from_cv_bytes("photo.png", b"not-a-cv").unwrap_err();
        assert!(err.to_string().contains("Unsupported file type"));
    }
}
