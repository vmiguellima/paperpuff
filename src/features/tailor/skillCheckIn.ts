import type {
  JobPosting,
  JobSkillRequirement,
  SkillItem,
  UserProfile,
} from "../../types/domain";

export const SKILL_CATEGORIES = [
  "Languages",
  "Frameworks & Libraries",
  "Tools & Infrastructure",
  "Design & Product",
  "Domain & Methods",
  "General",
] as const;

export const SKILL_PROFICIENCY_NONE = "__none__";

export const SKILL_PROFICIENCY_OPTIONS = [
  { value: SKILL_PROFICIENCY_NONE, label: "Not specified" },
  { value: "Familiar", label: "Familiar" },
  { value: "Proficient", label: "Proficient" },
  { value: "Expert", label: "Expert" },
];

const CANONICAL_ALIAS_MAP: Record<string, string> = {
  ts: "typescript",
  js: "javascript",
  ecmascript: "javascript",
  es6: "javascript",
  golang: "go",
  k8s: "kubernetes",
  postgres: "postgresql",
  postgresql: "postgresql",
  node: "nodejs",
  "node.js": "nodejs",
  nodejs: "nodejs",
  react: "react",
  "react.js": "react",
  reactjs: "react",
  next: "nextjs",
  "next.js": "nextjs",
  nextjs: "nextjs",
  vue: "vuejs",
  "vue.js": "vuejs",
  vuejs: "vuejs",
  nuxt: "nuxtjs",
  "nuxt.js": "nuxtjs",
  express: "express",
  "express.js": "express",
  expressjs: "express",
  nest: "nestjs",
  "nest.js": "nestjs",
  nestjs: "nestjs",
  dotnet: ".net",
  "asp.net": ".net",
  csharp: "c#",
  cpp: "c++",
  mongo: "mongodb",
  "amazon web services": "aws",
  "google cloud": "gcp",
  "google cloud (gcp)": "gcp",
  "microsoft azure": "azure",
  tailwind: "tailwindcss",
  "tailwind css": "tailwindcss",
  tailwindcss: "tailwindcss",
  "ci/cd": "cicd",
  "ci cd": "cicd",
  "git & ci/cd": "cicd",
  "rest api": "restapis",
  "rest apis": "restapis",
  restful: "restapis",
  "graph ql": "graphql",
  graphql: "graphql",
  a11y: "accessibility",
  wcag: "accessibility",
  "accessibility (wcag)": "accessibility",
  "design system": "designsystems",
  "design systems": "designsystems",
  agile: "agilescrum",
  scrum: "agilescrum",
  "agile / scrum": "agilescrum",
  "ruby on rails": "rails",
  rails: "rails",
  "spring boot": "springboot",
  springboot: "springboot",
  "apache kafka": "kafka",
  "apache airflow": "airflow",
  "apache spark": "spark",
  pyspark: "spark",
  otel: "opentelemetry",
  wasm: "webassembly",
  websocket: "websockets",
  websockets: "websockets",
  "scikit-learn": "sklearn",
  sklearn: "sklearn",
  llm: "llms",
  llms: "llms",
  "llms & generative ai": "llms",
  oauth2: "oauth",
  "security & oauth": "oauth",
};

/**
 * Normalizes a skill name to a canonical comparison key so equivalent variants
 * (e.g., "Postgres" vs "PostgreSQL", "Node.js" vs "Node", "K8s" vs "Kubernetes")
 * are recognized as the same skill.
 */
export function normalizeSkillKey(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!cleaned) return "";

  const mapped = CANONICAL_ALIAS_MAP[cleaned];
  if (mapped) return mapped;

  const compact = cleaned.replace(/[\s._\-/]+/g, "");
  return CANONICAL_ALIAS_MAP[compact] ?? compact;
}

export interface MissingSkillCandidate {
  id: string;
  skill: JobSkillRequirement;
  /** True when the skill isn't in profile.skills yet, but appears in a saved experience's technologies. */
  mentionedInExperience: boolean;
}

export interface JobSkillGapAnalysis {
  matchedSkills: JobSkillRequirement[];
  missingSkills: MissingSkillCandidate[];
}

/**
 * Compares the job vacancy's extracted requiredSkills against the user's saved Profile skills.
 * Returns matched skills and deduplicated missing skills (core requirements first).
 */
export function analyzeJobSkills(
  job: JobPosting,
  profile: UserProfile
): JobSkillGapAnalysis {
  const required = job.requiredSkills ?? [];
  if (required.length === 0) {
    return { matchedSkills: [], missingSkills: [] };
  }

  const profileSkillKeys = new Set<string>();
  for (const s of profile.skills) {
    const key = normalizeSkillKey(s.name);
    if (key) profileSkillKeys.add(key);
  }

  const experienceTechKeys = new Set<string>();
  for (const exp of profile.experiences) {
    for (const tech of exp.technologies) {
      const key = normalizeSkillKey(tech);
      if (key) experienceTechKeys.add(key);
    }
  }
  for (const section of profile.customSections ?? []) {
    for (const item of section.items) {
      for (const tech of item.technologies) {
        const key = normalizeSkillKey(tech);
        if (key) experienceTechKeys.add(key);
      }
    }
  }

  const seenJobKeys = new Set<string>();
  const matchedSkills: JobSkillRequirement[] = [];
  const missingSkills: MissingSkillCandidate[] = [];

  for (const req of required) {
    const trimmedName = req.name.trim();
    if (!trimmedName) continue;
    const key = normalizeSkillKey(trimmedName);
    if (!key || seenJobKeys.has(key)) continue;
    seenJobKeys.add(key);

    const normalizedReq: JobSkillRequirement = {
      name: trimmedName,
      category: normalizeSkillCategory(req.category),
      priority: req.priority === "preferred" ? "preferred" : "core",
      context: req.context.trim(),
    };

    if (profileSkillKeys.has(key)) {
      matchedSkills.push(normalizedReq);
    } else {
      missingSkills.push({
        id: key,
        skill: normalizedReq,
        mentionedInExperience: experienceTechKeys.has(key),
      });
    }
  }

  // Sort missing skills: core requirements first, then preferred; within same priority,
  // bubble up skills already mentioned in the user's work history.
  missingSkills.sort((a, b) => {
    const prioA = a.skill.priority === "core" ? 0 : 1;
    const prioB = b.skill.priority === "core" ? 0 : 1;
    if (prioA !== prioB) return prioA - prioB;
    if (a.mentionedInExperience !== b.mentionedInExperience) {
      return a.mentionedInExperience ? -1 : 1;
    }
    return 0;
  });

  return { matchedSkills, missingSkills };
}

export function normalizeSkillCategory(category: string): string {
  const trimmed = category.trim();
  if (!trimmed) return "General";
  const match = SKILL_CATEGORIES.find(
    (c) => c.toLowerCase() === trimmed.toLowerCase()
  );
  return match ?? trimmed;
}

export interface ConfirmedSkillDraft {
  name: string;
  category: string;
  proficiency: string | null;
}

/**
 * Merges confirmed Skill Check-In skills into the user's master Profile without duplicating
 * existing skills.
 */
export function mergeConfirmedSkillsIntoProfile(
  profile: UserProfile,
  confirmed: ConfirmedSkillDraft[]
): { nextProfile: UserProfile; addedSkills: SkillItem[] } {
  const existingKeys = new Set(
    profile.skills.map((s) => normalizeSkillKey(s.name)).filter(Boolean)
  );
  const addedSkills: SkillItem[] = [];

  for (const draft of confirmed) {
    const name = draft.name.trim();
    const key = normalizeSkillKey(name);
    if (!name || !key || existingKeys.has(key)) {
      continue;
    }
    existingKeys.add(key);
    addedSkills.push({
      id: crypto.randomUUID(),
      name,
      category: draft.category.trim() || "General",
      proficiency:
        draft.proficiency && draft.proficiency !== SKILL_PROFICIENCY_NONE
          ? draft.proficiency.trim()
          : null,
    });
  }

  if (addedSkills.length === 0) {
    return { nextProfile: profile, addedSkills: [] };
  }

  return {
    nextProfile: {
      ...profile,
      skills: [...profile.skills, ...addedSkills],
    },
    addedSkills,
  };
}

export interface HighlightSegment {
  text: string;
  highlight: boolean;
}

/**
 * Splits a job posting quote into plain and highlighted segments for the target skill name,
 * enabling safe JSX <mark> rendering without raw HTML injection.
 */
export function highlightSkillInQuote(
  quote: string,
  skillName: string
): HighlightSegment[] {
  const trimmedQuote = quote.trim();
  const trimmedSkill = skillName.trim();
  if (!trimmedQuote || !trimmedSkill) {
    return trimmedQuote ? [{ text: trimmedQuote, highlight: false }] : [];
  }

  const lowerQuote = trimmedQuote.toLowerCase();
  const candidates = [
    trimmedSkill,
    // Also match base word when skill has parenthetical suffix like "Accessibility (WCAG)"
    trimmedSkill.replace(/\s*\([^)]*\)\s*/g, "").trim(),
  ].filter(Boolean);

  for (const needle of candidates) {
    const idx = lowerQuote.indexOf(needle.toLowerCase());
    if (idx !== -1) {
      const end = idx + needle.length;
      const segments: HighlightSegment[] = [];
      if (idx > 0) {
        segments.push({ text: trimmedQuote.slice(0, idx), highlight: false });
      }
      segments.push({ text: trimmedQuote.slice(idx, end), highlight: true });
      if (end < trimmedQuote.length) {
        segments.push({ text: trimmedQuote.slice(end), highlight: false });
      }
      return segments;
    }
  }

  return [{ text: trimmedQuote, highlight: false }];
}
