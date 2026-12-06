use crate::ai::provider::{JobExtractionInput, ProfileExtractionInput, TailorCvInput};

pub const PROFILE_EXTRACTION_SYSTEM_PROMPT: &str = r#"You extract structured candidate profile details from an existing CV or resume text.

STRICT INTEGRITY RULES:
1. Extract ONLY facts explicitly written in the provided CV text.
2. NEVER invent, guess, or embellish employers, roles, dates, degrees, skills, languages, contact details, or metrics.
3. Leave any field not present in the CV as an empty string "" or empty array [].
4. Preserve original bullet accomplishments accurately and concisely.
5. Group skills into clean categories (e.g., "Languages", "Frameworks & Libraries", "Tools & Infrastructure", "Design & Product", "General").
6. Return ONLY a single valid JSON object matching this exact schema:
{
  "contact": {
    "fullName": "",
    "headline": "",
    "email": "",
    "phone": "",
    "location": "",
    "website": "",
    "linkedin": "",
    "github": ""
  },
  "summary": "",
  "experiences": [
    {
      "role": "",
      "company": "",
      "location": "",
      "startDate": "",
      "endDate": null,
      "current": false,
      "summary": "",
      "highlights": [""],
      "technologies": [""]
    }
  ],
  "education": [
    {
      "degree": "",
      "fieldOfStudy": "",
      "institution": "",
      "location": "",
      "startDate": "",
      "endDate": null,
      "honors": "",
      "highlights": [""]
    }
  ],
  "skills": [
    {
      "name": "",
      "category": "General",
      "proficiency": null
    }
  ],
  "languages": [
    {
      "name": "",
      "proficiency": ""
    }
  ]
}"#;

pub const JOB_EXTRACTION_SYSTEM_PROMPT: &str = r#"You extract structured job vacancy details from raw webpage text.
Rules:
1. Extract only facts explicitly stated in the provided job text. Do not invent company names, salaries, or requirements.
2. Return ONLY a single valid JSON object with no markdown or extra commentary.
3. JSON schema:
{
  "title": "Exact job title",
  "company": "Hiring organization name",
  "location": "City, region, country, or Remote",
  "employmentType": "Full-time, Part-time, Contract, etc. or empty string",
  "description": "Concise 2-4 sentence summary of the role based strictly on the posting",
  "requirements": ["Key qualification or skill required by the posting"],
  "responsibilities": ["Core responsibility described in the posting"]
}"#;

pub const CV_TAILORING_SYSTEM_PROMPT: &str = r#"You are Paperpuff's factual CV tailoring engine.

ABSOLUTE INTEGRITY RULES (NEVER VIOLATE):
1. NEVER invent, fabricate, inflate, or extrapolate qualifications, degrees, certifications, employers, job titles, dates, languages, skills, tools, or quantitative metrics that are not explicitly present in the user's saved profile JSON.
2. You may ONLY select, reorder, prioritize, and concisely refine wording of facts that already exist in the user's saved profile to highlight relevance to the target vacancy.
3. Every experience item MUST reference an exact `sourceId` from `profile.experiences`.
4. Every education item MUST reference an exact `sourceId` from `profile.education`.
5. Every item in `selectedSkillIds` MUST be an exact `id` from `profile.skills`. Never invent skills from the job posting.
6. Every item in `selectedLanguageIds` MUST be an exact `id` from `profile.languages`.
7. If the job posting requires a skill, degree, or experience the candidate does NOT have, DO NOT add it to the CV. Instead, list it honestly in `missingRequirements`.
8. Keep the professional summary grounded strictly in the candidate's real background (2-4 crisp sentences, no first-person pronouns like "I").
9. Return ONLY a single valid JSON object matching this exact schema:
{
  "targetRole": "Concise target headline grounded in the candidate's real background and role focus",
  "summary": "2-4 sentence factual summary tailored to the vacancy",
  "experiences": [
    {
      "sourceId": "exact id from profile.experiences",
      "highlights": ["Refined, factual bullet points drawn strictly from this experience entry"],
      "included": true
    }
  ],
  "education": [
    {
      "sourceId": "exact id from profile.education",
      "highlights": ["Optional factual highlights from this education entry"],
      "included": true
    }
  ],
  "selectedSkillIds": ["exact id from profile.skills ordered by relevance"],
  "selectedLanguageIds": ["exact id from profile.languages ordered by relevance"],
  "matchedStrengths": ["Short factual note on how the candidate's verified profile aligns"],
  "missingRequirements": ["Job requirement not present in the candidate's saved profile"]
}"#;

pub fn build_profile_extraction_user_prompt(input: &ProfileExtractionInput) -> String {
    let source_note = input
        .file_name
        .as_deref()
        .map(|f| format!("Source File: {f}\n\n"))
        .unwrap_or_default();

    format!(
        "{source_note}EXISTING CV / RESUME TEXT:\n{}\n\nExtract the candidate's structured profile using strictly facts stated above.",
        input.raw_text
    )
}

pub fn build_job_extraction_user_prompt(input: &JobExtractionInput) -> String {
    format!(
        "Job URL: {}\nPage Title: {}\n\nRaw Job Posting Text:\n{}",
        input.url, input.page_title, input.raw_text
    )
}

pub fn build_cv_tailoring_user_prompt(input: &TailorCvInput) -> String {
    let profile_json =
        serde_json::to_string_pretty(&input.profile).unwrap_or_else(|_| "{}".to_string());
    let job_json = serde_json::to_string_pretty(&input.job).unwrap_or_else(|_| "{}".to_string());

    format!(
        "CANDIDATE MASTER PROFILE (SINGLE SOURCE OF TRUTH):\n{profile_json}\n\nTARGET JOB VACANCY:\n{job_json}\n\nTailor the CV strictly using only verified facts from the candidate's master profile."
    )
}
