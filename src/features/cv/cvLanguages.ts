import type { CvDocument, CvLabels } from "../../types/domain";

export interface CvLanguagePreset {
  code: string;
  nativeName: string;
  englishName: string;
  labels: CvLabels;
}

export const DEFAULT_CV_LABELS: CvLabels = {
  profile: "Profile",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  languages: "Languages",
  contact: "Contact",
  present: "Present",
  coreSkills: "Core",
};

export const CV_LANGUAGE_PRESETS: CvLanguagePreset[] = [
  {
    code: "en",
    nativeName: "English",
    englishName: "English",
    labels: DEFAULT_CV_LABELS,
  },
  {
    code: "pt",
    nativeName: "Português",
    englishName: "Portuguese",
    labels: {
      profile: "Perfil",
      experience: "Experiência",
      education: "Formação",
      skills: "Competências",
      languages: "Idiomas",
      contact: "Contacto",
      present: "Atual",
      coreSkills: "Principais",
    },
  },
  {
    code: "es",
    nativeName: "Español",
    englishName: "Spanish",
    labels: {
      profile: "Perfil",
      experience: "Experiencia",
      education: "Formación",
      skills: "Habilidades",
      languages: "Idiomas",
      contact: "Contacto",
      present: "Actualidad",
      coreSkills: "Principales",
    },
  },
  {
    code: "fr",
    nativeName: "Français",
    englishName: "French",
    labels: {
      profile: "Profil",
      experience: "Expérience",
      education: "Formation",
      skills: "Compétences",
      languages: "Langues",
      contact: "Contact",
      present: "Présent",
      coreSkills: "Clés",
    },
  },
  {
    code: "de",
    nativeName: "Deutsch",
    englishName: "German",
    labels: {
      profile: "Profil",
      experience: "Berufserfahrung",
      education: "Ausbildung",
      skills: "Kenntnisse",
      languages: "Sprachen",
      contact: "Kontakt",
      present: "Heute",
      coreSkills: "Kernkompetenzen",
    },
  },
  {
    code: "it",
    nativeName: "Italiano",
    englishName: "Italian",
    labels: {
      profile: "Profilo",
      experience: "Esperienza",
      education: "Formazione",
      skills: "Competenze",
      languages: "Lingue",
      contact: "Contatti",
      present: "Presente",
      coreSkills: "Principali",
    },
  },
  {
    code: "nl",
    nativeName: "Nederlands",
    englishName: "Dutch",
    labels: {
      profile: "Profiel",
      experience: "Werkervaring",
      education: "Opleiding",
      skills: "Vaardigheden",
      languages: "Talen",
      contact: "Contact",
      present: "Heden",
      coreSkills: "Kern",
    },
  },
  {
    code: "pl",
    nativeName: "Polski",
    englishName: "Polish",
    labels: {
      profile: "Profil",
      experience: "Doświadczenie",
      education: "Wykształcenie",
      skills: "Umiejętności",
      languages: "Języki",
      contact: "Kontakt",
      present: "Obecnie",
      coreSkills: "Główne",
    },
  },
  {
    code: "sv",
    nativeName: "Svenska",
    englishName: "Swedish",
    labels: {
      profile: "Profil",
      experience: "Erfarenhet",
      education: "Utbildning",
      skills: "Kompetenser",
      languages: "Språk",
      contact: "Kontakt",
      present: "Nuvarande",
      coreSkills: "Kärna",
    },
  },
  {
    code: "nb",
    nativeName: "Norsk",
    englishName: "Norwegian",
    labels: {
      profile: "Profil",
      experience: "Erfaring",
      education: "Utdanning",
      skills: "Ferdigheter",
      languages: "Språk",
      contact: "Kontakt",
      present: "Nåværende",
      coreSkills: "Kjerne",
    },
  },
  {
    code: "da",
    nativeName: "Dansk",
    englishName: "Danish",
    labels: {
      profile: "Profil",
      experience: "Erfaring",
      education: "Uddannelse",
      skills: "Kompetencer",
      languages: "Sprog",
      contact: "Kontakt",
      present: "Nuværende",
      coreSkills: "Kerne",
    },
  },
  {
    code: "cs",
    nativeName: "Čeština",
    englishName: "Czech",
    labels: {
      profile: "Profil",
      experience: "Zkušenosti",
      education: "Vzdělání",
      skills: "Dovednosti",
      languages: "Jazyky",
      contact: "Kontakt",
      present: "Současnost",
      coreSkills: "Hlavní",
    },
  },
  {
    code: "ro",
    nativeName: "Română",
    englishName: "Romanian",
    labels: {
      profile: "Profil",
      experience: "Experiență",
      education: "Educație",
      skills: "Competențe",
      languages: "Limbi",
      contact: "Contact",
      present: "Prezent",
      coreSkills: "Principale",
    },
  },
  {
    code: "tr",
    nativeName: "Türkçe",
    englishName: "Turkish",
    labels: {
      profile: "Profil",
      experience: "Deneyim",
      education: "Eğitim",
      skills: "Yetenekler",
      languages: "Diller",
      contact: "İletişim",
      present: "Günümüz",
      coreSkills: "Temel",
    },
  },
  {
    code: "ca",
    nativeName: "Català",
    englishName: "Catalan",
    labels: {
      profile: "Perfil",
      experience: "Experiència",
      education: "Formació",
      skills: "Competències",
      languages: "Idiomes",
      contact: "Contacte",
      present: "Actualitat",
      coreSkills: "Principals",
    },
  },
];

export const CV_LABEL_FIELD_META: Array<{
  key: keyof CvLabels;
  label: string;
  placeholder: string;
}> = [
  { key: "profile", label: "Summary heading", placeholder: DEFAULT_CV_LABELS.profile },
  { key: "experience", label: "Experience heading", placeholder: DEFAULT_CV_LABELS.experience },
  { key: "education", label: "Education heading", placeholder: DEFAULT_CV_LABELS.education },
  { key: "skills", label: "Skills heading", placeholder: DEFAULT_CV_LABELS.skills },
  { key: "languages", label: "Languages heading", placeholder: DEFAULT_CV_LABELS.languages },
  { key: "contact", label: "Sidebar contact heading", placeholder: DEFAULT_CV_LABELS.contact },
  { key: "present", label: "Current date label", placeholder: DEFAULT_CV_LABELS.present },
  { key: "coreSkills", label: "Default skill group", placeholder: DEFAULT_CV_LABELS.coreSkills },
];

export function findLanguagePreset(codeOrName?: string | null): CvLanguagePreset | undefined {
  if (!codeOrName) return undefined;
  const normalized = codeOrName.trim().toLowerCase();
  if (!normalized) return undefined;
  return CV_LANGUAGE_PRESETS.find(
    (p) =>
      p.code === normalized ||
      p.nativeName.toLowerCase() === normalized ||
      p.englishName.toLowerCase() === normalized
  );
}

export function resolveCvLabels(labels?: Partial<CvLabels> | null): CvLabels {
  if (!labels) return { ...DEFAULT_CV_LABELS };
  const pick = (value: string | undefined, fallback: string) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : fallback;
  };
  return {
    profile: pick(labels.profile, DEFAULT_CV_LABELS.profile),
    experience: pick(labels.experience, DEFAULT_CV_LABELS.experience),
    education: pick(labels.education, DEFAULT_CV_LABELS.education),
    skills: pick(labels.skills, DEFAULT_CV_LABELS.skills),
    languages: pick(labels.languages, DEFAULT_CV_LABELS.languages),
    contact: pick(labels.contact, DEFAULT_CV_LABELS.contact),
    present: pick(labels.present, DEFAULT_CV_LABELS.present),
    coreSkills: pick(labels.coreSkills, DEFAULT_CV_LABELS.coreSkills),
  };
}

export function getDisplayLanguageName(codeOrName?: string | null): string {
  if (!codeOrName || !codeOrName.trim()) return "English";
  const preset = findLanguagePreset(codeOrName);
  if (preset) return preset.nativeName;
  return codeOrName.trim();
}

export function getLanguageCode(nameOrCode?: string | null): string {
  if (!nameOrCode || !nameOrCode.trim()) return "en";
  const preset = findLanguagePreset(nameOrCode);
  if (preset) return preset.code;
  const slug = nameOrCode
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  return slug || "custom";
}

export function applyLanguagePresetToDocument(
  document: CvDocument,
  languageCodeOrName: string
): CvDocument {
  const preset = findLanguagePreset(languageCodeOrName);
  if (preset) {
    return {
      ...document,
      language: preset.code,
      labels: { ...preset.labels },
    };
  }
  return {
    ...document,
    language: languageCodeOrName.trim() || "en",
    labels: resolveCvLabels(document.labels),
  };
}

export function hasCustomLabels(labels?: CvLabels | null, languageCode?: string | null): boolean {
  const resolved = resolveCvLabels(labels);
  const base = findLanguagePreset(languageCode)?.labels ?? DEFAULT_CV_LABELS;
  return (Object.keys(DEFAULT_CV_LABELS) as Array<keyof CvLabels>).some(
    (key) => resolved[key] !== base[key]
  );
}
