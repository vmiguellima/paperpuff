import type { ContactInfo, TailoredLanguage, TailoredSkill } from "../types/domain";

export function formatDateRange(
  start: string,
  end: string | null,
  current: boolean,
  presentLabel = "Present"
): string {
  const s = start.trim();
  const e = current ? (presentLabel.trim() || "Present") : (end ?? "").trim();
  if (!s && !e) return "";
  if (s && !e) return s;
  if (!s && e) return e;
  return `${s} – ${e}`;
}

export function getContactItems(contact: ContactInfo): string[] {
  return [
    contact.location,
    contact.email,
    contact.phone,
    contact.website,
    contact.linkedin,
    contact.github,
  ]
    .map((s) => s.trim())
    .filter(Boolean);
}

export function groupSkillsByCategory(
  skills: TailoredSkill[],
  defaultCategory = "Core"
): Array<[string, string[]]> {
  const fallback = defaultCategory.trim() || "Core";
  const map = new Map<string, string[]>();
  for (const skill of skills) {
    if (!skill.included) continue;
    const category = skill.category.trim() || fallback;
    const list = map.get(category) ?? [];
    list.push(skill.name);
    map.set(category, list);
  }
  return Array.from(map.entries());
}

export function formatLanguageLabel(language: TailoredLanguage): string {
  return language.proficiency.trim()
    ? `${language.name} (${language.proficiency})`
    : language.name;
}
