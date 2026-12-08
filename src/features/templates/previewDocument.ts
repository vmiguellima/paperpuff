import type { CvDocument, UserProfile } from "../../types/domain";

const SAMPLE_PREVIEW_CV: CvDocument = {
  contact: {
    fullName: "Maren Lindqvist",
    headline: "Senior Product & Systems Engineer",
    email: "maren@example.com",
    phone: "+46 70 123 4567",
    location: "Stockholm, Sweden",
    website: "maren.dev",
    linkedin: "linkedin.com/in/maren",
    github: "github.com/maren",
  },
  targetRole: "Staff Frontend & Desktop Architect",
  summary:
    "Product-focused software engineer building fast, local-first desktop and web applications with deep attention to typographic clarity, accessibility, and resilient architecture.",
  experiences: [
    {
      sourceId: "sample-exp-1",
      role: "Senior Software Engineer",
      company: "Nordic Studio",
      location: "Stockholm",
      startDate: "2022-03",
      endDate: null,
      current: true,
      highlights: [
        "Architected a local-first Tauri desktop workflow used by 12,000+ daily engineers across macOS, Windows, and Linux.",
        "Led WCAG 2.1 AA accessibility improvements across editor workspaces, forms, and keyboard navigation.",
      ],
      included: true,
    },
    {
      sourceId: "sample-exp-2",
      role: "Frontend Engineer",
      company: "Klara Systems",
      location: "Gothenburg",
      startDate: "2019-08",
      endDate: "2022-02",
      current: false,
      highlights: [
        "Designed a modular design token system shared across 6 customer-facing web applications.",
        "Reduced initial document rendering latency by 42% through incremental state updates.",
      ],
      included: true,
    },
  ],
  education: [
    {
      sourceId: "sample-edu-1",
      degree: "MSc",
      fieldOfStudy: "Human-Computer Interaction",
      institution: "KTH Royal Institute of Technology",
      location: "Stockholm",
      startDate: "2014",
      endDate: "2019",
      honors: "With Distinction",
      highlights: [],
      included: true,
    },
  ],
  skills: [
    { sourceId: "sample-sk-1", name: "TypeScript", category: "Languages", included: true },
    { sourceId: "sample-sk-2", name: "Rust", category: "Languages", included: true },
    { sourceId: "sample-sk-3", name: "React", category: "Frameworks", included: true },
    { sourceId: "sample-sk-4", name: "Tauri", category: "Frameworks", included: true },
    { sourceId: "sample-sk-5", name: "SQLite", category: "Infrastructure", included: true },
    { sourceId: "sample-sk-6", name: "Design Systems", category: "Craft", included: true },
  ],
  languages: [
    { sourceId: "sample-l-1", name: "Swedish", proficiency: "Native", included: true },
    { sourceId: "sample-l-2", name: "English", proficiency: "Fluent (C2)", included: true },
  ],
  customSections: [
    {
      sourceId: "sample-sec-oss",
      title: "Open Source",
      included: true,
      items: [
        {
          sourceId: "sample-oss-1",
          title: "Paperpuff",
          subtitle: "Creator & Maintainer",
          location: "",
          url: "github.com/vmiguellima/paperpuff",
          startDate: "2026-01",
          endDate: null,
          current: true,
          highlights: [
            "Built a local-first AI CV tailoring desktop app in Rust, Tauri, and React with zero-hallucination grounding.",
          ],
          included: true,
        },
      ],
    },
  ],
};

/**
 * Builds a live preview `CvDocument` from the user's saved profile, or returns a clean
 * realistic sample CV when the profile has no entries yet.
 */
export function buildPreviewCvDocument(profile: UserProfile): CvDocument {
  const customSections = profile.customSections ?? [];
  const hasContent =
    Boolean(profile.contact.fullName.trim()) ||
    profile.experiences.length > 0 ||
    profile.education.length > 0 ||
    profile.skills.length > 0 ||
    customSections.some((s) => s.items.length > 0);

  if (!hasContent) {
    return SAMPLE_PREVIEW_CV;
  }

  return {
    contact: { ...profile.contact },
    targetRole: profile.contact.headline || "",
    summary: profile.summary,
    experiences: profile.experiences.map((exp) => ({
      sourceId: exp.id,
      role: exp.role,
      company: exp.company,
      location: exp.location,
      startDate: exp.startDate,
      endDate: exp.endDate,
      current: exp.current,
      highlights:
        exp.highlights.length > 0
          ? exp.highlights
          : exp.summary.trim()
            ? [exp.summary.trim()]
            : [],
      included: true,
    })),
    education: profile.education.map((edu) => ({
      sourceId: edu.id,
      degree: edu.degree,
      fieldOfStudy: edu.fieldOfStudy,
      institution: edu.institution,
      location: edu.location,
      startDate: edu.startDate,
      endDate: edu.endDate,
      honors: edu.honors,
      highlights: edu.highlights,
      included: true,
    })),
    skills: profile.skills.map((skill) => ({
      sourceId: skill.id,
      name: skill.name,
      category: skill.category,
      included: true,
    })),
    languages: profile.languages.map((lang) => ({
      sourceId: lang.id,
      name: lang.name,
      proficiency: lang.proficiency,
      included: true,
    })),
    customSections: customSections.map((section) => ({
      sourceId: section.id,
      title: section.title,
      included: true,
      items: section.items.map((item) => ({
        sourceId: item.id,
        title: item.title,
        subtitle: item.subtitle,
        location: item.location,
        url: item.url,
        startDate: item.startDate,
        endDate: item.endDate,
        current: item.current,
        highlights:
          item.highlights.length > 0
            ? item.highlights
            : item.summary.trim()
              ? [item.summary.trim()]
              : [],
        included: true,
      })),
    })),
  };
}
