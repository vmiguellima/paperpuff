use std::collections::HashSet;

use async_trait::async_trait;

use crate::ai::provider::{
    AiProvider, JobExtractionInput, ProfileExtractionInput, ProviderRuntimeConfig,
    RawExtractedProfile, RawGeneratedTemplate, RawTailoredCvOutput, RawTailoredEducation,
    RawTailoredExperience, TailorCvInput, TemplateGenerationInput,
};
use crate::domain::job::JobPosting;
use crate::domain::settings::ProviderMetadata;
use crate::domain::template::{
    classic_editorial_style, BulletMarkerStyle, CvSectionKey, DensityPreset, FontFamilyChoice,
    HeaderStyle, SectionHeadingStyle, SidebarPosition, SkillsDisplayStyle, TemplateStructure,
};
use crate::error::AppResult;
use crate::parser::offline_profile::parse_profile_offline;

/// Deterministic, zero-network extractive matcher implementing the exact same `AiProvider` trait.
/// Prioritizes the user's existing profile items by keyword overlap against the job posting
/// without ever inventing text or sending data off the device.
pub struct LocalExtractiveProvider;

impl LocalExtractiveProvider {
    pub fn new() -> Self {
        Self
    }
}

impl Default for LocalExtractiveProvider {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl AiProvider for LocalExtractiveProvider {
    fn id(&self) -> &'static str {
        "local-extractive"
    }

    fn metadata(&self) -> ProviderMetadata {
        ProviderMetadata {
            id: self.id().to_string(),
            name: "Built-in Offline Matcher (No API Key)".to_string(),
            description: "Ranks and selects your existing experience and skills locally using keyword matching. Never leaves your device.".to_string(),
            default_model: "extractive-v1".to_string(),
            suggested_models: vec!["extractive-v1".to_string()],
            requires_api_key: false,
            supports_custom_base_url: false,
            default_base_url: None,
            is_offline: true,
            oauth: None,
        }
    }

    async fn extract_job(
        &self,
        input: &JobExtractionInput,
        _config: &ProviderRuntimeConfig,
    ) -> AppResult<JobPosting> {
        let mut title = String::new();
        let mut company = String::new();
        let mut location = String::new();
        let mut employment_type = String::new();
        let mut requirements = Vec::new();
        let mut responsibilities = Vec::new();
        let mut desc_lines = Vec::new();

        for raw_line in input.raw_text.lines() {
            let line = raw_line.trim();
            if line.is_empty() {
                continue;
            }
            if let Some(val) = strip_prefix_ci(line, "Job Title:") {
                if title.is_empty() {
                    title = val;
                    continue;
                }
            }
            if let Some(val) = strip_prefix_ci(line, "Company:") {
                if company.is_empty() {
                    company = val;
                    continue;
                }
            }
            if let Some(val) = strip_prefix_ci(line, "Location:") {
                if location.is_empty() {
                    location = val;
                    continue;
                }
            }
            if let Some(val) = strip_prefix_ci(line, "Employment Type:") {
                if employment_type.is_empty() {
                    employment_type = val;
                    continue;
                }
            }

            if let Some(bullet) = line.strip_prefix("- ").or_else(|| line.strip_prefix("• ")) {
                let b = bullet.trim();
                let lower = b.to_ascii_lowercase();
                if lower.contains("experience")
                    || lower.contains("proficien")
                    || lower.contains("degree")
                    || lower.contains("knowledge")
                    || lower.contains("years")
                    || lower.contains("familiar")
                    || lower.contains("strong")
                {
                    if requirements.len() < 12 {
                        requirements.push(b.to_string());
                    }
                } else if responsibilities.len() < 12 {
                    responsibilities.push(b.to_string());
                }
            } else if desc_lines.len() < 6 && line.len() > 25 {
                desc_lines.push(line.to_string());
            }
        }

        if title.is_empty() {
            let (parsed_title, parsed_company) = split_page_title(&input.page_title);
            title = parsed_title;
            if company.is_empty() {
                company = parsed_company;
            }
        }

        if title.is_empty() {
            title = "Target Vacancy".to_string();
        }

        Ok(JobPosting {
            url: input.url.clone(),
            title,
            company,
            location,
            employment_type,
            description: desc_lines.join(" "),
            requirements,
            responsibilities,
            fetched_at: input.fetched_at.clone(),
        })
    }

    async fn extract_profile(
        &self,
        input: &ProfileExtractionInput,
        _config: &ProviderRuntimeConfig,
    ) -> AppResult<RawExtractedProfile> {
        Ok(parse_profile_offline(&input.raw_text))
    }

    async fn tailor_cv(
        &self,
        input: &TailorCvInput,
        _config: &ProviderRuntimeConfig,
    ) -> AppResult<RawTailoredCvOutput> {
        let job_corpus = format!(
            "{} {} {} {} {}",
            input.job.title,
            input.job.company,
            input.job.description,
            input.job.requirements.join(" "),
            input.job.responsibilities.join(" ")
        );
        let job_tokens = tokenize(&job_corpus);

        // Score and order highlights within each saved experience.
        let mut scored_exps: Vec<(usize, RawTailoredExperience)> = input
            .profile
            .experiences
            .iter()
            .enumerate()
            .map(|(idx, exp)| {
                let mut highlights = if !exp.highlights.is_empty() {
                    exp.highlights.clone()
                } else if !exp.summary.trim().is_empty() {
                    vec![exp.summary.clone()]
                } else {
                    Vec::new()
                };

                highlights.sort_by(|a, b| {
                    let sb = overlap_score(b, &job_tokens);
                    let sa = overlap_score(a, &job_tokens);
                    sb.cmp(&sa)
                });

                let exp_text = format!(
                    "{} {} {} {}",
                    exp.role,
                    exp.summary,
                    exp.highlights.join(" "),
                    exp.technologies.join(" ")
                );
                let score = overlap_score(&exp_text, &job_tokens);
                (
                    score * 100 + (100usize.saturating_sub(idx)),
                    RawTailoredExperience {
                        source_id: exp.id.clone(),
                        highlights,
                        included: true,
                    },
                )
            })
            .collect();

        // Keep chronological order mostly intact, bubbling strongest matches up when clearly relevant.
        scored_exps.sort_by_key(|a| std::cmp::Reverse(a.0));
        let experiences = scored_exps.into_iter().map(|(_, e)| e).collect();

        let education = input
            .profile
            .education
            .iter()
            .map(|edu| RawTailoredEducation {
                source_id: edu.id.clone(),
                highlights: edu.highlights.clone(),
                included: true,
            })
            .collect();

        // Score skills by direct appearance in the job corpus.
        let job_lower = job_corpus.to_ascii_lowercase();
        let mut matched_skills: Vec<(usize, String, String)> = input
            .profile
            .skills
            .iter()
            .enumerate()
            .map(|(idx, s)| {
                let direct = job_lower.contains(&s.name.to_ascii_lowercase());
                let token_hits = overlap_score(&s.name, &job_tokens);
                let score = if direct { 100 } else { token_hits * 10 };
                (score * 100 + (100usize.saturating_sub(idx)), s.id.clone(), s.name.clone())
            })
            .collect();
        matched_skills.sort_by_key(|a| std::cmp::Reverse(a.0));

        let mut matched_strengths = Vec::new();
        for (score, _, name) in &matched_skills {
            if *score >= 1000 {
                matched_strengths.push(format!("Saved skill '{name}' matches the vacancy."));
            }
        }
        matched_strengths.truncate(6);

        let selected_skill_ids = matched_skills.into_iter().map(|(_, id, _)| id).collect();
        let selected_language_ids = input
            .profile
            .languages
            .iter()
            .map(|l| l.id.clone())
            .collect();

        // Detect vacancy requirements that have zero overlap with the user's saved profile.
        let profile_corpus = build_profile_corpus(&input.profile);
        let profile_tokens = tokenize(&profile_corpus);
        let missing_requirements = input
            .job
            .requirements
            .iter()
            .filter(|req| overlap_score(req, &profile_tokens) == 0)
            .take(6)
            .cloned()
            .collect();

        let target_role = if !input.profile.contact.headline.trim().is_empty() {
            input.profile.contact.headline.clone()
        } else {
            input.job.title.clone()
        };

        Ok(RawTailoredCvOutput {
            target_role,
            summary: input.profile.summary.clone(),
            experiences,
            education,
            selected_skill_ids,
            selected_language_ids,
            matched_strengths,
            missing_requirements,
        })
    }

    async fn generate_template(
        &self,
        input: &TemplateGenerationInput,
        _config: &ProviderRuntimeConfig,
    ) -> AppResult<RawGeneratedTemplate> {
        Ok(synthesize_template_offline(input))
    }
}

fn synthesize_template_offline(input: &TemplateGenerationInput) -> RawGeneratedTemplate {
    let lower = input.prompt.to_ascii_lowercase();
    let mut style = input
        .base_style
        .clone()
        .unwrap_or_else(classic_editorial_style);

    // 1. Column structure & sidebar side
    if lower.contains("two-column")
        || lower.contains("two column")
        || lower.contains("2-column")
        || lower.contains("sidebar")
        || lower.contains("split layout")
    {
        style.structure = TemplateStructure::TwoColumnSidebar;
        style.spacing.page_margin_mm = 15.0;
    } else if lower.contains("single-column")
        || lower.contains("single column")
        || lower.contains("ats")
        || lower.contains("one column")
    {
        style.structure = TemplateStructure::SingleColumn;
    }

    if lower.contains("right sidebar") || lower.contains("sidebar right") {
        style.structure = TemplateStructure::TwoColumnSidebar;
        style.sidebar_position = SidebarPosition::Right;
    } else if lower.contains("left sidebar") || lower.contains("sidebar left") {
        style.structure = TemplateStructure::TwoColumnSidebar;
        style.sidebar_position = SidebarPosition::Left;
    }

    // 2. Header treatment
    if lower.contains("banner") || lower.contains("bold header") || lower.contains("hero") {
        style.header_style = HeaderStyle::AccentBanner;
    } else if lower.contains("center") || lower.contains("academic") || lower.contains("formal") {
        style.header_style = HeaderStyle::Centered;
    } else if lower.contains("split header") || lower.contains("two-side header") {
        style.header_style = HeaderStyle::Split;
    } else if lower.contains("left-aligned") || lower.contains("left aligned") {
        style.header_style = HeaderStyle::LeftAligned;
    }

    // 3. Typography pairing
    if lower.contains("editorial") || lower.contains("magazine") || lower.contains("executive") {
        style.typography.font_family = FontFamilyChoice::Editorial;
    } else if lower.contains("serif")
        || lower.contains("classic")
        || lower.contains("academic")
        || lower.contains("legal")
        || lower.contains("finance")
    {
        style.typography.font_family = FontFamilyChoice::Serif;
    } else if lower.contains("sans")
        || lower.contains("tech")
        || lower.contains("minimal")
        || lower.contains("modern")
    {
        style.typography.font_family = FontFamilyChoice::Sans;
    }

    // 4. Section heading treatment
    if lower.contains("accent bar") || lower.contains("left bar") || lower.contains("modern") {
        style.section_heading_style = SectionHeadingStyle::LeftAccentBar;
    } else if lower.contains("shaded") || lower.contains("subtle fill") || lower.contains("tinted heading") {
        style.section_heading_style = SectionHeadingStyle::SubtleFill;
    } else if lower.contains("minimal") || lower.contains("underline") {
        style.section_heading_style = SectionHeadingStyle::MinimalUnderline;
    } else if lower.contains("rule") || lower.contains("swiss") || lower.contains("classic") {
        style.section_heading_style = SectionHeadingStyle::UppercaseRule;
    }

    // 5. Skills & bullet treatment
    if lower.contains("pill") || lower.contains("tag") || lower.contains("badge") || lower.contains("chip") {
        style.skills_style = SkillsDisplayStyle::Pills;
    } else if lower.contains("stacked") || lower.contains("list skills") {
        style.skills_style = SkillsDisplayStyle::Stacked;
    } else if lower.contains("inline") {
        style.skills_style = SkillsDisplayStyle::GroupedInline;
    }

    if lower.contains("dash") {
        style.bullet_style = BulletMarkerStyle::Dash;
    } else if lower.contains("square") {
        style.bullet_style = BulletMarkerStyle::Square;
    }

    // 6. Spacing & density
    if lower.contains("compact") || lower.contains("dense") || lower.contains("one page") || lower.contains("1-page") {
        style.spacing.density = DensityPreset::Compact;
        style.spacing.page_margin_mm = 13.5;
        style.spacing.section_gap_mm = 4.0;
        style.typography.body_size_pt = 8.9;
        style.typography.line_height = 1.36;
    } else if lower.contains("spacious") || lower.contains("airy") || lower.contains("generous") {
        style.spacing.density = DensityPreset::Spacious;
        style.spacing.page_margin_mm = 20.0;
        style.spacing.section_gap_mm = 6.5;
        style.typography.body_size_pt = 9.7;
        style.typography.line_height = 1.54;
    }

    // 7. Curated print-safe accent palettes by color/mood keyword
    let (palette_label, accent, tint, rule) = if lower.contains("green")
        || lower.contains("forest")
        || lower.contains("emerald")
        || lower.contains("sage")
    {
        ("Forest", "#1B4332", "#F3F8F5", "#C7DDD1")
    } else if lower.contains("burgundy")
        || lower.contains("wine")
        || lower.contains("crimson")
        || lower.contains("maroon")
    {
        ("Burgundy", "#6B1D2F", "#FAF4F6", "#E2CDD3")
    } else if lower.contains("terracotta")
        || lower.contains("warm")
        || lower.contains("amber")
        || lower.contains("rust")
        || lower.contains("copper")
    {
        ("Terracotta", "#9A3412", "#FCF6F2", "#E7D5C8")
    } else if lower.contains("teal") || lower.contains("ocean") || lower.contains("cyan") {
        ("Teal", "#0F4C5C", "#F2F8FA", "#C8DEE4")
    } else if lower.contains("indigo") || lower.contains("purple") || lower.contains("plum") || lower.contains("violet") {
        ("Indigo", "#3730A3", "#F5F5FC", "#D4D3EC")
    } else if lower.contains("magenta") || lower.contains("pink") || lower.contains("rose") {
        ("Rose", "#9D174D", "#FDF4F8", "#E9CBD8")
    } else if lower.contains("monochrome") || lower.contains("black") || lower.contains("minimal") || lower.contains("charcoal") {
        ("Monochrome", "#18181B", "#F5F5F6", "#D4D4D8")
    } else {
        ("Navy", "#0F2942", "#F4F7FB", "#CBD5E1")
    };

    style.palette.accent = accent.to_string();
    style.palette.surface_tint = tint.to_string();
    style.palette.rule_color = rule.to_string();
    style.palette.banner_text = "#FFFFFF".to_string();

    // 8. Optional section ordering cues
    if lower.contains("skills first") || lower.contains("skills at top") {
        style.section_order = vec![
            CvSectionKey::Summary,
            CvSectionKey::Skills,
            CvSectionKey::Experience,
            CvSectionKey::Education,
            CvSectionKey::Languages,
        ];
    } else if lower.contains("education first") || lower.contains("academic") {
        style.section_order = vec![
            CvSectionKey::Summary,
            CvSectionKey::Education,
            CvSectionKey::Experience,
            CvSectionKey::Skills,
            CvSectionKey::Languages,
        ];
    }

    let layout_noun = match style.structure {
        TemplateStructure::TwoColumnSidebar => "Sidebar",
        TemplateStructure::SingleColumn => match style.typography.font_family {
            FontFamilyChoice::Serif => "Serif",
            FontFamilyChoice::Editorial => "Editorial",
            FontFamilyChoice::Sans => "Studio",
        },
    };

    RawGeneratedTemplate {
        name: format!("{palette_label} {layout_noun}"),
        description: format!(
            "Offline-styled {} template with {} typography and {} spacing.",
            palette_label.to_ascii_lowercase(),
            match style.typography.font_family {
                FontFamilyChoice::Sans => "clean sans-serif",
                FontFamilyChoice::Serif => "classic serif",
                FontFamilyChoice::Editorial => "editorial serif & sans",
            },
            match style.spacing.density {
                DensityPreset::Compact => "compact",
                DensityPreset::Balanced => "balanced",
                DensityPreset::Spacious => "spacious",
            }
        ),
        style,
    }
}

fn strip_prefix_ci(line: &str, prefix: &str) -> Option<String> {
    if line.len() >= prefix.len() && line[..prefix.len()].eq_ignore_ascii_case(prefix) {
        Some(line[prefix.len()..].trim().to_string())
    } else {
        None
    }
}

fn split_page_title(page_title: &str) -> (String, String) {
    for sep in [" - ", " | ", " at ", " - "] {
        if let Some((left, right)) = page_title.split_once(sep) {
            return (left.trim().to_string(), right.trim().to_string());
        }
    }
    (page_title.trim().to_string(), String::new())
}

fn build_profile_corpus(profile: &crate::domain::profile::UserProfile) -> String {
    let mut parts = vec![profile.contact.headline.clone(), profile.summary.clone()];
    for exp in &profile.experiences {
        parts.push(exp.role.clone());
        parts.push(exp.summary.clone());
        parts.extend(exp.highlights.clone());
        parts.extend(exp.technologies.clone());
    }
    for edu in &profile.education {
        parts.push(edu.degree.clone());
        parts.push(edu.field_of_study.clone());
        parts.extend(edu.highlights.clone());
    }
    for skill in &profile.skills {
        parts.push(skill.name.clone());
    }
    for lang in &profile.languages {
        parts.push(lang.name.clone());
    }
    parts.join(" ")
}

fn tokenize(text: &str) -> HashSet<String> {
    const STOPWORDS: &[&str] = &[
        "the", "and", "for", "with", "that", "this", "from", "your", "will", "have", "are", "our",
        "you", "work", "team", "role", "job", "using", "into", "about", "across", "more", "years",
    ];
    let stops: HashSet<&str> = STOPWORDS.iter().copied().collect();

    text.split(|c: char| !c.is_alphanumeric() && c != '+' && c != '#')
        .map(|w| w.to_ascii_lowercase())
        .filter(|w| w.len() >= 2 && !stops.contains(w.as_str()))
        .collect()
}

fn overlap_score(text: &str, target_tokens: &HashSet<String>) -> usize {
    tokenize(text)
        .iter()
        .filter(|tok| target_tokens.contains(*tok))
        .count()
}
