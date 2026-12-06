import { useState, type FormEvent } from "react";
import { EmptyState } from "../../components/EmptyState";
import { IconPlus, IconTrash } from "../../components/Icons";
import { Select } from "../../components/Select";
import type { LanguageItem } from "../../types/domain";

interface LanguagesSectionProps {
  items: LanguageItem[];
  onChange: (items: LanguageItem[]) => void;
}

const PROFICIENCY_LEVELS = [
  "Native",
  "Fluent (C2)",
  "Professional (C1)",
  "Upper Intermediate (B2)",
  "Intermediate (B1)",
  "Basic (A2)",
];

const PROFICIENCY_OPTIONS = PROFICIENCY_LEVELS.map((level) => ({
  value: level,
  label: level,
}));

export function LanguagesSection({ items, onChange }: LanguagesSectionProps) {
  const [name, setName] = useState("");
  const [proficiency, setProficiency] = useState("Fluent (C2)");

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    onChange([
      ...items,
      {
        id: crypto.randomUUID(),
        name: trimmed,
        proficiency,
      },
    ]);
    setName("");
  };

  const updateItem = (id: string, patch: Partial<LanguageItem>) => {
    onChange(items.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeItem = (id: string) => {
    onChange(items.filter((l) => l.id !== id));
  };

  return (
    <div className="section-stack">
      <div>
        <h2>Languages</h2>
        <p className="text-muted">
          Add the languages you speak and your proficiency level.
        </p>
      </div>

      <form className="surface-card" onSubmit={handleAdd}>
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="language-name-input">Language</label>
            <input
              id="language-name-input"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., English, Dutch, Spanish"
            />
          </div>
          <div className="field">
            <label htmlFor="language-level-select">Proficiency</label>
            <Select
              id="language-level-select"
              value={proficiency}
              onValueChange={setProficiency}
              options={PROFICIENCY_OPTIONS}
            />
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button type="submit" className="btn btn-primary btn-sm">
            <IconPlus size={14} />
            Add language
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState
          title="No languages added yet"
          description="Add your spoken and written languages so they can be included in your tailored CVs."
        />
      ) : (
        <div className="item-list">
          {items.map((lang) => {
            const itemOptions = PROFICIENCY_LEVELS.includes(lang.proficiency)
              ? PROFICIENCY_OPTIONS
              : [{ value: lang.proficiency, label: lang.proficiency }, ...PROFICIENCY_OPTIONS];

            return (
              <div key={lang.id} className="entry-card">
                <div className="row-between">
                  <div className="form-grid-2" style={{ flex: 1 }}>
                    <input
                      className="input input-sm"
                      aria-label="Language name"
                      value={lang.name}
                      onChange={(e) => updateItem(lang.id, { name: e.target.value })}
                    />
                    <Select
                      size="sm"
                      ariaLabel={`Proficiency for ${lang.name}`}
                      value={lang.proficiency}
                      onValueChange={(value) =>
                        updateItem(lang.id, { proficiency: value })
                      }
                      options={itemOptions}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => removeItem(lang.id)}
                    aria-label={`Remove ${lang.name}`}
                  >
                    <IconTrash />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
