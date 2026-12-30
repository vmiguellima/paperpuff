import { useEffect, useRef, useState } from "react";
import {
  IconChevronDown,
  IconEdit,
  IconGlobe,
  IconPlus,
  IconSparkles,
  IconTrash,
} from "../../components/Icons";
import type { ProfileRecord } from "../../types/domain";
import { getDisplayLanguageName } from "../cv/cvLanguages";

interface ProfileLanguageMenuProps {
  currentLanguageCode?: string | null;
  currentLanguageName?: string | null;
  profiles?: ProfileRecord[];
  activeProfileId?: string | null;
  canTranslate?: boolean;
  onSelectProfile?: (id: string) => void;
  onSetPrimaryProfile?: (id: string) => void;
  onDeleteProfile?: (record: ProfileRecord) => void;
  onOpenAddLanguage?: () => void;
  onOpenTranslateModal?: () => void;
  onOpenChangeLabelModal?: () => void;
}

export function ProfileLanguageMenu({
  currentLanguageCode,
  currentLanguageName,
  profiles = [],
  activeProfileId,
  canTranslate = false,
  onSelectProfile,
  onSetPrimaryProfile,
  onDeleteProfile,
  onOpenAddLanguage,
  onOpenTranslateModal,
  onOpenChangeLabelModal,
}: ProfileLanguageMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const displayName =
    currentLanguageName?.trim() || getDisplayLanguageName(currentLanguageCode);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);

  return (
    <div ref={rootRef} className="cv-lang-menu-root">
      <button
        type="button"
        id="profile-language-menu-btn"
        className="btn btn-sm cv-lang-trigger"
        aria-label={`Profile language: ${displayName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Switch, add, or translate profile languages"
        onClick={() => setOpen((prev) => !prev)}
      >
        <IconGlobe size={13} />
        <span>{displayName}</span>
        {profiles.length > 1 && (
          <span
            className="cv-lang-count-badge"
            aria-label={`${profiles.length} profile languages`}
          >
            {profiles.length}
          </span>
        )}
        <IconChevronDown size={12} />
      </button>

      {open && (
        <div
          className="cv-lang-popover"
          role="menu"
          aria-label="Profile language options"
        >
          {onSelectProfile && profiles.length > 0 && (
            <div className="cv-lang-popover-section">
              <div className="cv-lang-popover-label">Profile languages</div>
              <div className="cv-lang-version-list">
                {profiles.map((record) => {
                  const isActive = record.id === activeProfileId;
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
                          onSelectProfile(record.id);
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

                      {!record.isPrimary && onSetPrimaryProfile && (
                        <button
                          type="button"
                          className="btn btn-ghost cv-lang-set-primary-btn"
                          title={`Set ${record.languageName} as primary profile`}
                          onClick={(e) => {
                            e.stopPropagation();
                            closeMenu();
                            onSetPrimaryProfile(record.id);
                          }}
                        >
                          Primary
                        </button>
                      )}

                      {onDeleteProfile && profiles.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon cv-lang-delete-btn"
                          aria-label={`Delete ${record.languageName} profile`}
                          title={`Delete ${record.languageName} profile`}
                          onClick={(e) => {
                            e.stopPropagation();
                            closeMenu();
                            onDeleteProfile(record);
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

          <div className="cv-lang-popover-actions">
            {onOpenAddLanguage && (
              <button
                type="button"
                role="menuitem"
                id="profile-lang-add-btn"
                className="cv-lang-action-item"
                onClick={() => {
                  closeMenu();
                  onOpenAddLanguage();
                }}
              >
                <IconPlus size={13} />
                <span>Add profile language…</span>
              </button>
            )}
            {onOpenTranslateModal && canTranslate && (
              <button
                type="button"
                role="menuitem"
                id="profile-lang-translate-btn"
                className="cv-lang-action-item"
                onClick={() => {
                  closeMenu();
                  onOpenTranslateModal();
                }}
              >
                <IconSparkles size={13} />
                <span>Translate this profile with AI…</span>
              </button>
            )}
            {onOpenChangeLabelModal && (
              <button
                type="button"
                role="menuitem"
                id="profile-lang-retag-btn"
                className="cv-lang-action-item"
                onClick={() => {
                  closeMenu();
                  onOpenChangeLabelModal();
                }}
              >
                <IconEdit size={13} />
                <span>Change language label…</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
