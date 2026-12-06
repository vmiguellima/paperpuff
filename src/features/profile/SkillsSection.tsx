import { useState, type FormEvent } from "react";
import { EmptyState } from "../../components/EmptyState";
import { IconPlus } from "../../components/Icons";
import type { SkillItem } from "../../types/domain";

interface SkillsSectionProps {
  items: SkillItem[];
  onChange: (items: SkillItem[]) => void;
}

const SUGGESTED_CATEGORIES = [
  "Languages",
  "Frameworks & Libraries",
  "Tools & Infrastructure",
  "Design & Product",
  "Domain & Methods",
];

export function SkillsSection({ items, onChange }: SkillsSectionProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Languages");

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const parts = name
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existingLower = new Set(items.map((s) => s.name.toLowerCase()));
    const added: SkillItem[] = [];
    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        existingLower.add(part.toLowerCase());
        added.push({
          id: crypto.randomUUID(),
          name: part,
          category: category.trim() || "General",
          proficiency: null,
        });
      }
    }
    if (added.length > 0) {
      onChange([...items, ...added]);
    }
    setName("");
  };

  const removeSkill = (id: string) => {
    onChange(items.filter((s) => s.id !== id));
  };

  const grouped = new Map<string, SkillItem[]>();
  for (const skill of items) {
    const cat = skill.category.trim() || "General";
    const list = grouped.get(cat) ?? [];
    list.push(skill);
    grouped.set(cat, list);
  }

  return (
    <div className="section-stack">
      <div>
        <h2>Skills</h2>
        <p className="text-muted">
          Only skills listed here can appear on your tailored CVs - Paperpuff strictly blocks invented skills.
        </p>
      </div>

      <form className="surface-card" onSubmit={handleAdd}>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="skill-name-input">Skill name (comma-separated supported)</label>
            <input
              id="skill-name-input"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., TypeScript, Rust, SQLite, Accessibility"
            />
          </div>
          <div className="field">
            <label htmlFor="skill-category-input">Category</label>
            <input
              id="skill-category-input"
              className="input"
              list="skill-category-suggestions"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g., Languages"
            />
            <datalist id="skill-category-suggestions">
              {SUGGESTED_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button type="submit" className="btn btn-primary btn-sm">
            <IconPlus size={14} />
            Add skill
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState
          title="No skills saved yet"
          description="Add your technical, domain, and professional skills above. You can enter multiple separated by commas."
        />
      ) : (
        <div className="item-list">
          {Array.from(grouped.entries()).map(([cat, list]) => (
            <div key={cat} className="entry-card">
              <h3>{cat}</h3>
              <div className="chip-list">
                {list.map((skill) => (
                  <span key={skill.id} className="chip">
                    {skill.name}
                    <button
                      type="button"
                      className="chip-remove"
                      onClick={() => removeSkill(skill.id)}
                      aria-label={`Remove skill ${skill.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
