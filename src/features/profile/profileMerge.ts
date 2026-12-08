import type {
  ContactInfo,
  CustomSection,
  CustomSectionItem,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  SkillItem,
  UserProfile,
} from "../../types/domain";

export type ImportMergeMode = "merge" | "replace";

export interface ImportSelection {
  contact: boolean;
  summary: boolean;
  experienceIds: string[];
  educationIds: string[];
  customSectionIds: string[];
  skills: boolean;
  languages: boolean;
}

export interface ImportApplyStats {
  contactUpdated: boolean;
  summaryUpdated: boolean;
  experiencesAdded: number;
  educationAdded: number;
  customSectionsAdded: number;
  skillsAdded: number;
  languagesAdded: number;
}

export function hasAnyContactData(contact: ContactInfo): boolean {
  return Object.values(contact).some((v) => v.trim().length > 0);
}

export function hasAnyProfileData(profile: UserProfile): boolean {
  return (
    hasAnyContactData(profile.contact) ||
    profile.summary.trim().length > 0 ||
    profile.experiences.length > 0 ||
    profile.education.length > 0 ||
    profile.skills.length > 0 ||
    profile.languages.length > 0 ||
    (profile.customSections ?? []).some((s) => s.items.length > 0)
  );
}

export function createDefaultSelection(imported: UserProfile): ImportSelection {
  return {
    contact: hasAnyContactData(imported.contact),
    summary: imported.summary.trim().length > 0,
    experienceIds: imported.experiences.map((e) => e.id),
    educationIds: imported.education.map((e) => e.id),
    customSectionIds: (imported.customSections ?? []).map((s) => s.id),
    skills: imported.skills.length > 0,
    languages: imported.languages.length > 0,
  };
}

/**
 * Cleanly merges or replaces selected imported CV fields into the user's existing profile,
 * avoiding duplicate entries in merge mode and never erasing unselected sections.
 */
export function applyImportedProfile(
  existing: UserProfile,
  imported: UserProfile,
  selection: ImportSelection,
  mode: ImportMergeMode
): { profile: UserProfile; stats: ImportApplyStats } {
  const stats: ImportApplyStats = {
    contactUpdated: false,
    summaryUpdated: false,
    experiencesAdded: 0,
    educationAdded: 0,
    customSectionsAdded: 0,
    skillsAdded: 0,
    languagesAdded: 0,
  };

  // Contact
  const nextContact: ContactInfo = { ...existing.contact };
  if (selection.contact) {
    const keys = Object.keys(nextContact) as (keyof ContactInfo)[];
    for (const key of keys) {
      const incoming = imported.contact[key].trim();
      if (!incoming) continue;
      if (mode === "replace" || !nextContact[key].trim()) {
        if (nextContact[key].trim() !== incoming) {
          nextContact[key] = incoming;
          stats.contactUpdated = true;
        }
      }
    }
  }

  // Summary
  let nextSummary = existing.summary;
  if (selection.summary && imported.summary.trim()) {
    if (mode === "replace" || !existing.summary.trim()) {
      nextSummary = imported.summary.trim();
      stats.summaryUpdated = true;
    }
  }

  // Experiences
  const chosenExpIds = new Set(selection.experienceIds);
  const selectedExps = imported.experiences.filter((e) => chosenExpIds.has(e.id));
  let nextExperiences: ExperienceItem[];
  if (selectedExps.length === 0) {
    nextExperiences = existing.experiences;
  } else if (mode === "replace") {
    nextExperiences = selectedExps;
    stats.experiencesAdded = selectedExps.length;
  } else {
    const existingKeys = new Set(existing.experiences.map(experienceFingerprint));
    const uniqueNew = selectedExps.filter((e) => {
      const fp = experienceFingerprint(e);
      if (existingKeys.has(fp)) return false;
      existingKeys.add(fp);
      return true;
    });
    nextExperiences = [...uniqueNew, ...existing.experiences];
    stats.experiencesAdded = uniqueNew.length;
  }

  // Education
  const chosenEduIds = new Set(selection.educationIds);
  const selectedEdu = imported.education.filter((e) => chosenEduIds.has(e.id));
  let nextEducation: EducationItem[];
  if (selectedEdu.length === 0) {
    nextEducation = existing.education;
  } else if (mode === "replace") {
    nextEducation = selectedEdu;
    stats.educationAdded = selectedEdu.length;
  } else {
    const existingKeys = new Set(existing.education.map(educationFingerprint));
    const uniqueNew = selectedEdu.filter((e) => {
      const fp = educationFingerprint(e);
      if (existingKeys.has(fp)) return false;
      existingKeys.add(fp);
      return true;
    });
    nextEducation = [...uniqueNew, ...existing.education];
    stats.educationAdded = uniqueNew.length;
  }

  // Custom sections
  const existingCustom = existing.customSections ?? [];
  const importedCustom = imported.customSections ?? [];
  const chosenCustomIds = new Set(selection.customSectionIds ?? []);
  const selectedCustom = importedCustom.filter((s) => chosenCustomIds.has(s.id));
  let nextCustomSections: CustomSection[];
  if (selectedCustom.length === 0) {
    nextCustomSections = existingCustom;
  } else if (mode === "replace") {
    nextCustomSections = selectedCustom;
    stats.customSectionsAdded = selectedCustom.reduce((sum, s) => sum + s.items.length, 0);
  } else {
    nextCustomSections = existingCustom.map((s) => ({ ...s, items: [...s.items] }));
    for (const incomingSec of selectedCustom) {
      const titleKey = incomingSec.title.trim().toLowerCase();
      const match = nextCustomSections.find(
        (s) => s.title.trim().toLowerCase() === titleKey
      );
      if (match) {
        const existingItemKeys = new Set(match.items.map(customItemFingerprint));
        const uniqueItems = incomingSec.items.filter((item) => {
          const fp = customItemFingerprint(item);
          if (existingItemKeys.has(fp)) return false;
          existingItemKeys.add(fp);
          return true;
        });
        match.items = [...uniqueItems, ...match.items];
        stats.customSectionsAdded += uniqueItems.length;
      } else {
        nextCustomSections.push(incomingSec);
        stats.customSectionsAdded += incomingSec.items.length;
      }
    }
  }

  // Skills
  let nextSkills: SkillItem[];
  if (!selection.skills || imported.skills.length === 0) {
    nextSkills = existing.skills;
  } else if (mode === "replace") {
    nextSkills = imported.skills;
    stats.skillsAdded = imported.skills.length;
  } else {
    const existingNames = new Set(existing.skills.map((s) => s.name.trim().toLowerCase()));
    const uniqueNew = imported.skills.filter((s) => {
      const key = s.name.trim().toLowerCase();
      if (!key || existingNames.has(key)) return false;
      existingNames.add(key);
      return true;
    });
    nextSkills = [...existing.skills, ...uniqueNew];
    stats.skillsAdded = uniqueNew.length;
  }

  // Languages
  let nextLanguages: LanguageItem[];
  if (!selection.languages || imported.languages.length === 0) {
    nextLanguages = existing.languages;
  } else if (mode === "replace") {
    nextLanguages = imported.languages;
    stats.languagesAdded = imported.languages.length;
  } else {
    const existingNames = new Set(existing.languages.map((l) => l.name.trim().toLowerCase()));
    const uniqueNew = imported.languages.filter((l) => {
      const key = l.name.trim().toLowerCase();
      if (!key || existingNames.has(key)) return false;
      existingNames.add(key);
      return true;
    });
    nextLanguages = [...existing.languages, ...uniqueNew];
    stats.languagesAdded = uniqueNew.length;
  }

  return {
    profile: {
      ...existing,
      contact: nextContact,
      summary: nextSummary,
      experiences: nextExperiences,
      education: nextEducation,
      skills: nextSkills,
      languages: nextLanguages,
      customSections: nextCustomSections,
    },
    stats,
  };
}

export function formatImportToast(stats: ImportApplyStats): string {
  const parts: string[] = [];
  if (stats.contactUpdated) parts.push("contact info");
  if (stats.summaryUpdated) parts.push("summary");
  if (stats.experiencesAdded > 0) {
    parts.push(
      `${stats.experiencesAdded} ${stats.experiencesAdded === 1 ? "experience" : "experiences"}`
    );
  }
  if (stats.customSectionsAdded > 0) {
    parts.push(
      `${stats.customSectionsAdded} custom ${stats.customSectionsAdded === 1 ? "entry" : "entries"}`
    );
  }
  if (stats.educationAdded > 0) {
    parts.push(`${stats.educationAdded} education`);
  }
  if (stats.skillsAdded > 0) {
    parts.push(`${stats.skillsAdded} ${stats.skillsAdded === 1 ? "skill" : "skills"}`);
  }
  if (stats.languagesAdded > 0) {
    parts.push(
      `${stats.languagesAdded} ${stats.languagesAdded === 1 ? "language" : "languages"}`
    );
  }
  if (parts.length === 0) {
    return "Your profile already contained all selected items.";
  }
  return `Prefilled ${parts.join(", ")} into your Profile.`;
}

function experienceFingerprint(exp: ExperienceItem): string {
  return [exp.role, exp.company, exp.startDate]
    .map((s) => s.trim().toLowerCase())
    .join("|");
}

function educationFingerprint(edu: EducationItem): string {
  return [edu.degree, edu.institution, edu.startDate]
    .map((s) => s.trim().toLowerCase())
    .join("|");
}

function customItemFingerprint(item: CustomSectionItem): string {
  return [item.title, item.subtitle, item.url, item.startDate]
    .map((s) => s.trim().toLowerCase())
    .join("|");
}
