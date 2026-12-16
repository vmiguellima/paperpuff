use std::collections::HashSet;

use async_trait::async_trait;

use crate::ai::provider::{
    AiProvider, JobExtractionInput, ProfileExtractionInput, ProviderRuntimeConfig,
    RawExtractedProfile, RawGeneratedTemplate, RawTailoredCustomSection,
    RawTailoredCustomSectionItem, RawTailoredCvOutput, RawTailoredEducation,
    RawTailoredExperience, TailorCvInput, TemplateGenerationInput,
};
use crate::domain::job::{JobPosting, JobSkillPriority, JobSkillRequirement};
use crate::domain::settings::ProviderMetadata;
use crate::domain::template::{
    classic_editorial_style, BulletMarkerStyle, CvSectionKey, DensityPreset, FontFamilyChoice,
    HeaderStyle, ParagraphAlignment, SectionHeadingStyle, SidebarPosition, SkillsDisplayStyle,
    TemplateStructure,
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

        let description = desc_lines.join(" ");
        let required_skills = extract_job_skills_offline(
            &input.raw_text,
            &requirements,
            &responsibilities,
            &description,
        );

        Ok(JobPosting {
            url: input.url.clone(),
            title,
            company,
            location,
            employment_type,
            description,
            requirements,
            responsibilities,
            required_skills,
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

        // Score and order items and highlights within each custom section.
        let custom_sections: Vec<RawTailoredCustomSection> = input
            .profile
            .custom_sections
            .iter()
            .map(|section| {
                let mut scored_items: Vec<(usize, RawTailoredCustomSectionItem)> = section
                    .items
                    .iter()
                    .enumerate()
                    .map(|(idx, item)| {
                        let mut highlights = if !item.highlights.is_empty() {
                            item.highlights.clone()
                        } else if !item.summary.trim().is_empty() {
                            vec![item.summary.clone()]
                        } else {
                            Vec::new()
                        };

                        highlights.sort_by(|a, b| {
                            let sb = overlap_score(b, &job_tokens);
                            let sa = overlap_score(a, &job_tokens);
                            sb.cmp(&sa)
                        });

                        let item_text = format!(
                            "{} {} {} {} {}",
                            item.title,
                            item.subtitle,
                            item.summary,
                            item.highlights.join(" "),
                            item.technologies.join(" ")
                        );
                        let score = overlap_score(&item_text, &job_tokens);
                        (
                            score * 100 + (100usize.saturating_sub(idx)),
                            RawTailoredCustomSectionItem {
                                source_id: item.id.clone(),
                                highlights,
                                included: true,
                            },
                        )
                    })
                    .collect();

                scored_items.sort_by_key(|a| std::cmp::Reverse(a.0));
                let items = scored_items.into_iter().map(|(_, i)| i).collect();

                RawTailoredCustomSection {
                    source_id: section.id.clone(),
                    items,
                    included: !section.items.is_empty(),
                }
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
            custom_sections,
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

    async fn translate_cv(
        &self,
        _input: &crate::ai::provider::CvTranslationInput,
        _config: &ProviderRuntimeConfig,
    ) -> AppResult<crate::ai::provider::RawTranslatedCv> {
        Err(crate::error::AppError::Validation(
            "Automatic AI translation requires an AI provider (OpenAI, Anthropic, Gemini, or a local OpenAI-compatible server). Configure one in Settings -> AI Provider, or apply localized section headers and edit manually offline.".into(),
        ))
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

    // 3. Typography pairing & paragraph alignment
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

    if lower.contains("justify") || lower.contains("justified") {
        style.typography.paragraph_alignment = ParagraphAlignment::Justify;
    } else if lower.contains("right-aligned paragraph")
        || lower.contains("right aligned paragraph")
        || lower.contains("right-aligned text")
        || lower.contains("right aligned text")
        || lower.contains("align right")
        || lower.contains("text right")
    {
        style.typography.paragraph_alignment = ParagraphAlignment::Right;
    } else if lower.contains("centered paragraph")
        || lower.contains("center paragraph")
        || lower.contains("center-aligned paragraph")
        || lower.contains("center aligned paragraph")
        || lower.contains("centered text")
        || lower.contains("align center")
    {
        style.typography.paragraph_alignment = ParagraphAlignment::Center;
    } else if lower.contains("left-aligned paragraph")
        || lower.contains("left aligned paragraph")
        || lower.contains("ragged right")
        || lower.contains("align left")
    {
        style.typography.paragraph_alignment = ParagraphAlignment::Left;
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
            CvSectionKey::CustomSections,
            CvSectionKey::Education,
            CvSectionKey::Languages,
        ];
    } else if lower.contains("education first") || lower.contains("academic") {
        style.section_order = vec![
            CvSectionKey::Summary,
            CvSectionKey::Education,
            CvSectionKey::Experience,
            CvSectionKey::CustomSections,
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
    for section in &profile.custom_sections {
        parts.push(section.title.clone());
        for item in &section.items {
            parts.push(item.title.clone());
            parts.push(item.subtitle.clone());
            parts.push(item.summary.clone());
            parts.extend(item.highlights.clone());
            parts.extend(item.technologies.clone());
        }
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

struct SkillCatalogEntry {
    canonical: &'static str,
    category: &'static str,
    aliases: &'static [&'static str],
    case_sensitive: bool,
}

const JOB_SKILL_CATALOG: &[SkillCatalogEntry] = &[
    // Languages
    SkillCatalogEntry { canonical: "TypeScript", category: "Languages", aliases: &["typescript"], case_sensitive: false },
    SkillCatalogEntry { canonical: "JavaScript", category: "Languages", aliases: &["javascript", "es6", "ecmascript"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Python", category: "Languages", aliases: &["python"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Rust", category: "Languages", aliases: &["rust"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Go", category: "Languages", aliases: &["golang"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Go", category: "Languages", aliases: &["Go"], case_sensitive: true },
    SkillCatalogEntry { canonical: "Java", category: "Languages", aliases: &["java"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Kotlin", category: "Languages", aliases: &["kotlin"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Swift", category: "Languages", aliases: &["swift"], case_sensitive: false },
    SkillCatalogEntry { canonical: "C#", category: "Languages", aliases: &["c#", "csharp"], case_sensitive: false },
    SkillCatalogEntry { canonical: "C++", category: "Languages", aliases: &["c++", "cpp"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Ruby", category: "Languages", aliases: &["ruby"], case_sensitive: false },
    SkillCatalogEntry { canonical: "PHP", category: "Languages", aliases: &["php"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Scala", category: "Languages", aliases: &["scala"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Elixir", category: "Languages", aliases: &["elixir"], case_sensitive: false },
    SkillCatalogEntry { canonical: "SQL", category: "Languages", aliases: &["sql"], case_sensitive: false },
    SkillCatalogEntry { canonical: "HTML & CSS", category: "Languages", aliases: &["html/css", "html5", "css3"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Bash", category: "Languages", aliases: &["bash", "shell scripting"], case_sensitive: false },

    // Frameworks & Libraries
    SkillCatalogEntry { canonical: "React", category: "Frameworks & Libraries", aliases: &["react", "react.js", "reactjs"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Next.js", category: "Frameworks & Libraries", aliases: &["next.js", "nextjs"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Vue.js", category: "Frameworks & Libraries", aliases: &["vue", "vue.js", "vuejs"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Angular", category: "Frameworks & Libraries", aliases: &["angular"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Svelte", category: "Frameworks & Libraries", aliases: &["svelte", "sveltekit"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Node.js", category: "Frameworks & Libraries", aliases: &["node.js", "nodejs"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Express", category: "Frameworks & Libraries", aliases: &["express.js", "expressjs"], case_sensitive: false },
    SkillCatalogEntry { canonical: "NestJS", category: "Frameworks & Libraries", aliases: &["nestjs", "nest.js"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Django", category: "Frameworks & Libraries", aliases: &["django"], case_sensitive: false },
    SkillCatalogEntry { canonical: "FastAPI", category: "Frameworks & Libraries", aliases: &["fastapi"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Flask", category: "Frameworks & Libraries", aliases: &["flask"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Spring Boot", category: "Frameworks & Libraries", aliases: &["spring boot", "springboot"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Ruby on Rails", category: "Frameworks & Libraries", aliases: &["ruby on rails", "rails"], case_sensitive: false },
    SkillCatalogEntry { canonical: ".NET", category: "Frameworks & Libraries", aliases: &[".net", "asp.net", "dotnet"], case_sensitive: false },
    SkillCatalogEntry { canonical: "GraphQL", category: "Frameworks & Libraries", aliases: &["graphql"], case_sensitive: false },
    SkillCatalogEntry { canonical: "gRPC", category: "Frameworks & Libraries", aliases: &["grpc"], case_sensitive: false },
    SkillCatalogEntry { canonical: "REST APIs", category: "Frameworks & Libraries", aliases: &["rest api", "rest apis", "restful"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Tailwind CSS", category: "Frameworks & Libraries", aliases: &["tailwind", "tailwind css", "tailwindcss"], case_sensitive: false },
    SkillCatalogEntry { canonical: "React Native", category: "Frameworks & Libraries", aliases: &["react native"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Flutter", category: "Frameworks & Libraries", aliases: &["flutter"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Tauri", category: "Frameworks & Libraries", aliases: &["tauri"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Electron", category: "Frameworks & Libraries", aliases: &["electron"], case_sensitive: false },
    SkillCatalogEntry { canonical: "PyTorch", category: "Frameworks & Libraries", aliases: &["pytorch"], case_sensitive: false },
    SkillCatalogEntry { canonical: "TensorFlow", category: "Frameworks & Libraries", aliases: &["tensorflow"], case_sensitive: false },
    SkillCatalogEntry { canonical: "scikit-learn", category: "Frameworks & Libraries", aliases: &["scikit-learn", "sklearn"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Pandas", category: "Frameworks & Libraries", aliases: &["pandas"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Apache Spark", category: "Frameworks & Libraries", aliases: &["spark", "pyspark", "apache spark"], case_sensitive: false },

    // Tools & Infrastructure
    SkillCatalogEntry { canonical: "Kubernetes", category: "Tools & Infrastructure", aliases: &["kubernetes", "k8s"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Docker", category: "Tools & Infrastructure", aliases: &["docker", "containers", "containerization"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Terraform", category: "Tools & Infrastructure", aliases: &["terraform"], case_sensitive: false },
    SkillCatalogEntry { canonical: "AWS", category: "Tools & Infrastructure", aliases: &["aws", "amazon web services"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Google Cloud (GCP)", category: "Tools & Infrastructure", aliases: &["gcp", "google cloud"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Azure", category: "Tools & Infrastructure", aliases: &["azure", "microsoft azure"], case_sensitive: false },
    SkillCatalogEntry { canonical: "PostgreSQL", category: "Tools & Infrastructure", aliases: &["postgresql", "postgres"], case_sensitive: false },
    SkillCatalogEntry { canonical: "MySQL", category: "Tools & Infrastructure", aliases: &["mysql"], case_sensitive: false },
    SkillCatalogEntry { canonical: "SQLite", category: "Tools & Infrastructure", aliases: &["sqlite"], case_sensitive: false },
    SkillCatalogEntry { canonical: "MongoDB", category: "Tools & Infrastructure", aliases: &["mongodb", "mongo"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Redis", category: "Tools & Infrastructure", aliases: &["redis"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Kafka", category: "Tools & Infrastructure", aliases: &["kafka", "apache kafka"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Elasticsearch", category: "Tools & Infrastructure", aliases: &["elasticsearch", "opensearch"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Snowflake", category: "Tools & Infrastructure", aliases: &["snowflake"], case_sensitive: false },
    SkillCatalogEntry { canonical: "dbt", category: "Tools & Infrastructure", aliases: &["dbt"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Airflow", category: "Tools & Infrastructure", aliases: &["airflow", "apache airflow"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Git", category: "Tools & Infrastructure", aliases: &["git"], case_sensitive: false },
    SkillCatalogEntry { canonical: "CI/CD", category: "Tools & Infrastructure", aliases: &["ci/cd", "github actions", "gitlab ci", "jenkins"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Linux", category: "Tools & Infrastructure", aliases: &["linux"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Playwright", category: "Tools & Infrastructure", aliases: &["playwright"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Cypress", category: "Tools & Infrastructure", aliases: &["cypress"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Jest", category: "Tools & Infrastructure", aliases: &["jest"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Vitest", category: "Tools & Infrastructure", aliases: &["vitest"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Datadog", category: "Tools & Infrastructure", aliases: &["datadog"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Prometheus", category: "Tools & Infrastructure", aliases: &["prometheus", "grafana"], case_sensitive: false },
    SkillCatalogEntry { canonical: "OpenTelemetry", category: "Tools & Infrastructure", aliases: &["opentelemetry", "otel"], case_sensitive: false },
    SkillCatalogEntry { canonical: "WebSockets", category: "Tools & Infrastructure", aliases: &["websockets", "websocket"], case_sensitive: false },
    SkillCatalogEntry { canonical: "WebAssembly", category: "Tools & Infrastructure", aliases: &["webassembly", "wasm"], case_sensitive: false },

    // Design & Product
    SkillCatalogEntry { canonical: "Figma", category: "Design & Product", aliases: &["figma"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Design Systems", category: "Design & Product", aliases: &["design systems", "design system"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Accessibility (WCAG)", category: "Design & Product", aliases: &["accessibility", "wcag", "a11y"], case_sensitive: false },
    SkillCatalogEntry { canonical: "User Research", category: "Design & Product", aliases: &["user research", "usability testing"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Prototyping", category: "Design & Product", aliases: &["prototyping"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Product Analytics", category: "Design & Product", aliases: &["product analytics", "a/b testing", "experimentation"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Roadmapping", category: "Design & Product", aliases: &["roadmapping", "product roadmap"], case_sensitive: false },

    // Domain & Methods
    SkillCatalogEntry { canonical: "Microservices", category: "Domain & Methods", aliases: &["microservices"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Distributed Systems", category: "Domain & Methods", aliases: &["distributed systems"], case_sensitive: false },
    SkillCatalogEntry { canonical: "System Design", category: "Domain & Methods", aliases: &["system design", "software architecture"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Agile / Scrum", category: "Domain & Methods", aliases: &["agile", "scrum"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Machine Learning", category: "Domain & Methods", aliases: &["machine learning", "deep learning"], case_sensitive: false },
    SkillCatalogEntry { canonical: "LLMs & Generative AI", category: "Domain & Methods", aliases: &["llm", "llms", "generative ai", "rag"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Security & OAuth", category: "Domain & Methods", aliases: &["oauth", "oauth2", "oidc", "application security"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Observability", category: "Domain & Methods", aliases: &["observability"], case_sensitive: false },
    SkillCatalogEntry { canonical: "Data Modeling", category: "Domain & Methods", aliases: &["data modeling", "data pipelines", "etl"], case_sensitive: false },
];

fn is_skill_boundary_char(ch: char) -> bool {
    !(ch.is_alphanumeric() || ch == '_' || ch == '+' || ch == '#')
}

fn contains_skill_alias(haystack: &str, alias: &str, case_sensitive: bool) -> bool {
    if alias.is_empty() || haystack.len() < alias.len() {
        return false;
    }

    let (source, needle): (String, String) = if case_sensitive {
        (haystack.to_string(), alias.to_string())
    } else {
        (haystack.to_ascii_lowercase(), alias.to_ascii_lowercase())
    };

    let mut search_start = 0;
    while let Some(rel_idx) = source[search_start..].find(&needle) {
        let start = search_start + rel_idx;
        let end = start + needle.len();
        let left_ok = source[..start]
            .chars()
            .next_back()
            .is_none_or(is_skill_boundary_char);
        let right_ok = source[end..]
            .chars()
            .next()
            .is_none_or(is_skill_boundary_char);

        if left_ok && right_ok {
            return true;
        }
        search_start = start + needle.len().max(1);
        if search_start >= source.len() {
            break;
        }
    }
    false
}

fn line_looks_preferred(line_lower: &str) -> bool {
    line_lower.contains("nice to have")
        || line_lower.contains("nice-to-have")
        || line_lower.contains("bonus")
        || line_lower.contains("is a plus")
        || line_lower.contains("a plus")
        || line_lower.contains("preferred")
        || line_lower.contains("optional")
        || line_lower.contains("ideally")
        || line_lower.contains("advantage")
}

/// Deterministic extractor identifying concrete skills mentioned in a job posting,
/// along with the best context snippet and inferred priority (core vs. preferred).
pub(crate) fn extract_job_skills_offline(
    raw_text: &str,
    requirements: &[String],
    responsibilities: &[String],
    description: &str,
) -> Vec<JobSkillRequirement> {
    // Build candidate lines tagged with whether they appear inside a "nice to have" section.
    let mut tagged_lines: Vec<(String, bool)> = Vec::new();
    let mut in_preferred_section = false;

    for raw_line in raw_text.lines() {
        let raw_trimmed = raw_line.trim();
        let is_bullet = raw_trimmed.starts_with("- ")
            || raw_trimmed.starts_with("• ")
            || raw_trimmed.starts_with("* ");
        let trimmed = raw_trimmed
            .trim_start_matches("- ")
            .trim_start_matches("• ")
            .trim_start_matches("* ")
            .trim();
        if trimmed.is_empty() {
            continue;
        }
        let lower = trimmed.to_ascii_lowercase();
        let looks_like_heading = !is_bullet
            && (trimmed.ends_with(':') || trimmed.split_whitespace().count() <= 5)
            && trimmed.len() <= 55;
        if looks_like_heading && line_looks_preferred(&lower) {
            in_preferred_section = true;
            continue;
        }
        if looks_like_heading
            && (lower.starts_with("requirements")
                || lower.starts_with("qualifications")
                || lower.starts_with("what you'll need")
                || lower.starts_with("must have")
                || lower.starts_with("responsibilities"))
        {
            in_preferred_section = false;
            continue;
        }
        tagged_lines.push((
            trimmed.to_string(),
            in_preferred_section || line_looks_preferred(&lower),
        ));
    }

    if tagged_lines.is_empty() {
        for req in requirements {
            let lower = req.to_ascii_lowercase();
            tagged_lines.push((req.trim().to_string(), line_looks_preferred(&lower)));
        }
        for resp in responsibilities {
            let lower = resp.to_ascii_lowercase();
            tagged_lines.push((resp.trim().to_string(), line_looks_preferred(&lower)));
        }
        if !description.trim().is_empty() {
            for sentence in description.split(". ") {
                let s = sentence.trim();
                if !s.is_empty() {
                    tagged_lines.push((s.to_string(), line_looks_preferred(&s.to_ascii_lowercase())));
                }
            }
        }
    }

    let mut seen: HashSet<String> = HashSet::new();
    let mut found: Vec<JobSkillRequirement> = Vec::new();

    for entry in JOB_SKILL_CATALOG {
        let key = entry.canonical.to_ascii_lowercase();
        if seen.contains(&key) {
            continue;
        }

        let mut matched_context: Option<(String, bool)> = None;
        for (line, is_pref) in &tagged_lines {
            if entry
                .aliases
                .iter()
                .any(|alias| contains_skill_alias(line, alias, entry.case_sensitive))
            {
                let snippet = if line.chars().count() > 180 {
                    let truncated: String = line.chars().take(177).collect();
                    format!("{truncated}…")
                } else {
                    line.clone()
                };
                match &matched_context {
                    None => matched_context = Some((snippet, *is_pref)),
                    // Upgrade from preferred to core if mentioned again as a core requirement.
                    Some((_, true)) if !*is_pref => matched_context = Some((snippet, false)),
                    _ => {}
                }
            }
        }

        if let Some((context, is_pref)) = matched_context {
            seen.insert(key);
            found.push(JobSkillRequirement {
                name: entry.canonical.to_string(),
                category: entry.category.to_string(),
                priority: if is_pref {
                    JobSkillPriority::Preferred
                } else {
                    JobSkillPriority::Core
                },
                context,
            });
        }
    }

    // Core requirements first, then preferred/nice-to-have.
    found.sort_by_key(|s| match s.priority {
        JobSkillPriority::Core => 0u8,
        JobSkillPriority::Preferred => 1u8,
    });
    found.truncate(12);
    found
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_discrete_job_skills_with_priority_and_safe_word_boundaries() {
        let posting = "\
Job Title: Senior Full-Stack Engineer
Company: Linear
Requirements:
- Strong experience with TypeScript, React, and GraphQL APIs.
- Operate production services on Kubernetes and PostgreSQL.
- Write reliable browser tests with Playwright.
Nice to have:
- Experience with Redis caching is a plus.
- Collaborating on Design Systems and going above and beyond.
";
        let skills = extract_job_skills_offline(posting, &[], &[], "");
        let names: Vec<&str> = skills.iter().map(|s| s.name.as_str()).collect();

        assert!(names.contains(&"TypeScript"));
        assert!(names.contains(&"React"));
        assert!(names.contains(&"GraphQL"));
        assert!(names.contains(&"Kubernetes"));
        assert!(names.contains(&"PostgreSQL"));
        assert!(names.contains(&"Playwright"));
        assert!(names.contains(&"Redis"));
        assert!(names.contains(&"Design Systems"));
        // "going" must not false-match Go, and "JavaScript" must not false-match Java
        assert!(!names.contains(&"Go"));
        assert!(!names.contains(&"Java"));

        let graphql = skills.iter().find(|s| s.name == "GraphQL").unwrap();
        assert_eq!(graphql.priority, JobSkillPriority::Core);
        assert!(graphql.context.contains("GraphQL"));

        let redis = skills.iter().find(|s| s.name == "Redis").unwrap();
        assert_eq!(redis.priority, JobSkillPriority::Preferred);
    }
}
