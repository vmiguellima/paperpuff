import type { CvDocument, UserProfile } from "../../types/domain";

/**
 * Returns true when the user's profile contains enough real information to
 * preview and export a general-purpose CV (as opposed to an empty profile).
 */
export function hasExportableProfileContent(profile: UserProfile): boolean {
  const customSections = profile.customSections ?? [];
  return (
    Boolean(profile.contact.fullName.trim()) ||
    Boolean(profile.summary.trim()) ||
    profile.experiences.length > 0 ||
    profile.education.length > 0 ||
    profile.skills.length > 0 ||
    profile.languages.length > 0 ||
    customSections.some((s) => s.items.length > 0)
  );
}

/**
 * Builds a complete, generalistic `CvDocument` directly from the user's master
 * `UserProfile` with every entry included by default and no job-specific tailoring.
 */
export function buildGeneralCvDocument(profile: UserProfile): CvDocument {
  const customSections = profile.customSections ?? [];

  return {
    // Store the editable headline in `targetRole` and clear `contact.headline`
    // on the working document so clearing the headline field cleanly hides it
    // in both live preview and PDF export without mutating the master Profile.
    contact: {
      ...profile.contact,
      headline: "",
    },
    targetRole: profile.contact.headline.trim(),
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
          ? [...exp.highlights]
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
      highlights: [...edu.highlights],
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
            ? [...item.highlights]
            : item.summary.trim()
              ? [item.summary.trim()]
              : [],
        included: true,
      })),
    })),
  };
}
