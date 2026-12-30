import { useEffect, useRef, useState } from "react";
import {
  IconChevronDown,
  IconEdit,
  IconGlobe,
  IconPlus,
  IconSparkles,
  IconTrash,
} from "../../components/Icons";
import type { GeneralCvRecord, ProfileRecord } from "../../types/domain";
import {
  CV_LANGUAGE_PRESETS,
  getDisplayLanguageName,
} from "./cvLanguages";

interface CvLanguageMenuProps {
  /** Current document language code or custom label (defaults to English). */
  currentLanguage?: string | null;
  /** Optional display name override (e.g., from an active ProfileRecord or GeneralCvRecord). */
  currentLanguageName?: string | null;
  /** Saved language profiles (passed in General CV mode to switch profile language). */
  profileLanguages?: ProfileRecord[];
  onSelectProfileLanguage?: (languageCode: string) => void;
  /** Shortcut to add a new language in Profile (General CV mode). */
  onOpenAddProfileLanguage?: () => void;
  /** Legacy/direct General CV versions list (optional). */
  savedVersions?: GeneralCvRecord[];
  activeVersionId?: string | null;
  onSelectVersion?: (id: string) => void;
  onDeleteVersion?: (version: GeneralCvRecord) => void;
  /** Switches only the current CV's section headers & date label to a preset language (offline). */
  onSwitchHeadersLanguage: (languageCode: string, languageName: string) => void;
  /** Opens the add-language modal (optional). */
  onOpenAddLanguage?: () => void;
  /** Opens the AI translation modal for the currently open CV (e.g., in ApplicationWorkspace). */
  onOpenTranslateModal?: () => void;
  /** Expands & scrolls to the inline Section Headers & Labels panel in the editor. */
  onCustomizeHeaders: () => void;
}

const QUICK_HEADER_CODES = ["en", "pt", "es", "fr", "de", "it", "nl"];

export function CvLanguageMenu({
  currentLanguage,
  currentLanguageName,
  profileLanguages = [],
  onSelectProfileLanguage,
  onOpenAddProfileLanguage,
  savedVersions = [],
  activeVersionId,
  onSelectVersion,
  onDeleteVersion,
  onSwitchHeadersLanguage,
  onOpenAddLanguage,
  onOpenTranslateModal,
  onCustomizeHeaders,
}: CvLanguageMenuProps) {
  const [open, setOpen] = useState(false);
  const [showAllPresets, setShowAllPresets] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const displayName =
    currentLanguageName?.trim() || getDisplayLanguageName(currentLanguage);

  const normalizedCurrent = (currentLanguage ?? "en").toLowerCase();
  const useProfileLanguageList =
    Boolean(onSelectProfileLanguage) && profileLanguages.length > 0;
  const languageCount = useProfileLanguageList
    ? profileLanguages.length
    : savedVersions.length;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowAllPresets(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setShowAllPresets(false);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const visiblePresets = showAllPresets
    ? CV_LANGUAGE_PRESETS
    : CV_LANGUAGE_PRESETS.filter((p) => QUICK_HEADER_CODES.includes(p.code));

  const closeMenu = () => {
    setOpen(false);
    setShowAllPresets(false);
  };

  return (
    <div ref={rootRef} className="cv-lang-menu-root">
      <button
        type="button"
        id="cv-language-menu-btn"
        className="btn btn-sm cv-lang-trigger"
        aria-label={`CV language: ${displayName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="CV language and section headers"
        onClick={() => setOpen((prev) => !prev)}
      >
        <IconGlobe size={13} />
        <span>{displayName}</span>
        {languageCount > 1 && (
          <span
            className="cv-lang-count-badge"
            aria-label={`${languageCount} saved languages`}
          >
            {languageCount}
          </span>
        )}
        <IconChevronDown size={12} />
      </button>

      {open && (
        <div
          className="cv-lang-popover"
          role="menu"
          aria-label="CV language options"
        >
          {useProfileLanguageList && onSelectProfileLanguage && (
            <div className="cv-lang-popover-section">
              <div className="cv-lang-popover-label">Profile language</div>
              <div className="cv-lang-version-list">
                {profileLanguages.map((record) => {
                  const isActive =
                    record.languageCode.toLowerCase() === normalizedCurrent;
                  return (
                    <div
                      key={record.id}
                      className={`cv-lang-version-row ${isActive ? "active" : ""}`}
                    >
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        className="cv-lang-version-btn"
                        onClick={() => {
                          onSelectProfileLanguage(record.languageCode);
                          closeMenu();
                        }}
                      >
                        <span className="cv-lang-version-name">
                          {record.languageName}
                        </span>
                        {record.isPrimary && (
                          <span className="cv-lang-primary-tag">Primary</span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!useProfileLanguageList && onSelectVersion && savedVersions.length > 0 && (
            <div className="cv-lang-popover-section">
              <div className="cv-lang-popover-label">Saved General CVs</div>
              <div className="cv-lang-version-list">
                {savedVersions.map((version) => {
                  const isActive = version.id === activeVersionId;
                  return (
                    <div
                      key={version.id}
                      className={`cv-lang-version-row ${isActive ? "active" : ""}`}
                    >
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        className="cv-lang-version-btn"
                        onClick={() => {
                          onSelectVersion(version.id);
                          closeMenu();
                        }}
                      >
                        <span className="cv-lang-version-name">
                          {version.languageName}
                        </span>
                        {version.isPrimary && (
                          <span className="cv-lang-primary-tag">Primary</span>
                        )}
                      </button>
                      {onDeleteVersion && savedVersions.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon cv-lang-delete-btn"
                          aria-label={`Delete ${version.languageName} CV`}
                          title={`Delete ${version.languageName} CV`}
                          onClick={(e) => {
                            e.stopPropagation();
                            closeMenu();
                            onDeleteVersion(version);
                          }}
                        >
                          <IconTrash size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="cv-lang-popover-section">
            <div className="cv-lang-popover-label">Headers &amp; date label</div>
            <div className="cv-lang-preset-pills">
              {visiblePresets.map((preset) => {
                const isSelected = normalizedCurrent === preset.code;
                return (
                  <button
                    key={preset.code}
                    type="button"
                    role="menuitem"
                    className={`cv-lang-preset-pill ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      onSwitchHeadersLanguage(preset.code, preset.nativeName);
                      closeMenu();
                    }}
                  >
                    {preset.nativeName}
                  </button>
                );
              })}
              {!showAllPresets && (
                <button
                  type="button"
                  className="cv-lang-preset-pill cv-lang-preset-more"
                  onClick={() => setShowAllPresets(true)}
                >
                  More…
                </button>
              )}
            </div>
          </div>

          <div className="cv-lang-popover-actions">
            {onOpenAddProfileLanguage && (
              <button
                type="button"
                role="menuitem"
                id="cv-lang-add-profile-btn"
                className="cv-lang-action-item"
                onClick={() => {
                  closeMenu();
                  onOpenAddProfileLanguage();
                }}
              >
                <IconPlus size={13} />
                <span>Add language in Profile…</span>
              </button>
            )}
            {onOpenAddLanguage && (
              <button
                type="button"
                role="menuitem"
                id="cv-lang-add-version-btn"
                className="cv-lang-action-item"
                onClick={() => {
                  closeMenu();
                  onOpenAddLanguage();
                }}
              >
                <IconPlus size={13} />
                <span>Add another language CV…</span>
              </button>
            )}
            {onOpenTranslateModal && (
              <button
                type="button"
                role="menuitem"
                id="cv-lang-translate-ai-btn"
                className="cv-lang-action-item"
                onClick={() => {
                  closeMenu();
                  onOpenTranslateModal();
                }}
              >
                <IconSparkles size={13} />
                <span>Translate this CV with AI…</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              id="cv-lang-customize-headers-btn"
              className="cv-lang-action-item"
              onClick={() => {
                closeMenu();
                onCustomizeHeaders();
              }}
            >
              <IconEdit size={13} />
              <span>Customize headers &amp; labels</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
