import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  IconCheckCircle,
  IconClipboard,
  IconExternalLink,
  IconSparkles,
  IconUpload,
  ProviderBrandIcon,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { api, formatApiError, isTauriRuntime } from "../../services/api";
import {
  getEffectiveAuthMethod,
  isProviderConfigured,
  type ApiKeyStatus,
  type ExtractedProfilePreview,
  type OAuthAccountStatus,
  type ParsedCvFile,
  type ProviderConfig,
  type ProviderMetadata,
  type UserProfile,
} from "../../types/domain";
import {
  applyImportedProfile,
  createDefaultSelection,
  formatImportToast,
  hasAnyContactData,
  hasAnyProfileData,
  type ImportMergeMode,
  type ImportSelection,
} from "./profileMerge";

export type ImportInitialTab = "file" | "paste";

interface ImportProfileModalProps {
  open: boolean;
  initialTab?: ImportInitialTab;
  targetLanguageName?: string | null;
  existingProfile: UserProfile;
  activeProviderId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  onClose: () => void;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onApplyProfile: (nextProfile: UserProfile, toastMessage: string) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ImportProfileModal({
  open,
  initialTab = "file",
  targetLanguageName,
  existingProfile,
  activeProviderId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  onClose,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onApplyProfile,
}: ImportProfileModalProps) {
  const [step, setStep] = useState<"source" | "extracting" | "review">("source");
  const [sourceTab, setSourceTab] = useState<ImportInitialTab>(initialTab);
  const [pastedText, setPastedText] = useState("");
  const [loadedFile, setLoadedFile] = useState<ParsedCvFile | null>(null);
  const [showRawPreview, setShowRawPreview] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [readingFile, setReadingFile] = useState(false);

  const [providerId, setProviderId] = useState(activeProviderId);
  const [autoFallbackNotice, setAutoFallbackNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [extracted, setExtracted] = useState<ExtractedProfilePreview | null>(null);
  const [selection, setSelection] = useState<ImportSelection | null>(null);
  const [mergeMode, setMergeMode] = useState<ImportMergeMode>("merge");
  const [applying, setApplying] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync defaults cleanly whenever modal opens.
  useEffect(() => {
    if (!open) return;
    setStep("source");
    setSourceTab(initialTab);
    setError(null);
    setShowRawPreview(false);

    const activeMeta = providers.find((p) => p.id === activeProviderId);
    const activeReady = isProviderConfigured(
      activeMeta,
      providerConfigs[activeProviderId],
      keyStatuses.find((k) => k.providerId === activeProviderId),
      oauthStatuses.find((o) => o.providerId === activeProviderId)
    );

    // Never block first-time import if the user hasn't signed in or added an API key yet.
    if (!activeReady) {
      setProviderId("local-extractive");
      setAutoFallbackNotice(true);
    } else {
      setProviderId(activeProviderId);
      setAutoFallbackNotice(false);
    }
  }, [open, initialTab, activeProviderId, providers, providerConfigs, keyStatuses, oauthStatuses]);

  const selectedProvider = providers.find((p) => p.id === providerId);
  const selectedConfig = providerConfigs[providerId];
  const selectedKeyStatus = keyStatuses.find((k) => k.providerId === providerId);
  const selectedOAuthStatus = oauthStatuses.find((o) => o.providerId === providerId);
  const selectedAuthMethod = getEffectiveAuthMethod(selectedProvider, selectedConfig);
  const needsKey = !isProviderConfigured(
    selectedProvider,
    selectedConfig,
    selectedKeyStatus,
    selectedOAuthStatus
  );
  const usingOAuthPlan =
    selectedAuthMethod === "oauth" &&
    Boolean(selectedProvider?.oauth) &&
    Boolean(selectedOAuthStatus?.connected && selectedOAuthStatus.planUsageEnabled);

  const providerOptions = providers.map((p) => {
    const pCfg = providerConfigs[p.id];
    const pOAuth = oauthStatuses.find((o) => o.providerId === p.id);
    const isOAuthActive =
      Boolean(p.oauth) &&
      pCfg?.authMethod === "oauth" &&
      Boolean(pOAuth?.connected && pOAuth.planUsageEnabled);

    return {
      value: p.id,
      label: p.name,
      description: p.isOffline
        ? "Instant · runs locally · no API key"
        : isOAuthActive && p.oauth
          ? `${p.oauth.connectedBadgeLabel} · ${pCfg?.model || p.defaultModel}`
          : `${pCfg?.model || p.defaultModel} · richer extraction`,
    };
  });

  const existingHasData = hasAnyProfileData(existingProfile);

  const activeRawText =
    sourceTab === "file" ? loadedFile?.extractedText ?? "" : pastedText;
  const activeFileName = sourceTab === "file" ? loadedFile?.fileName ?? null : null;
  const canExtract = activeRawText.trim().length >= 20 && !needsKey && !readingFile;

  const resetAndClose = () => {
    setStep("source");
    setPastedText("");
    setLoadedFile(null);
    setExtracted(null);
    setSelection(null);
    setShowRawPreview(false);
    setError(null);
    setIsDragging(false);
    onClose();
  };

  const handleBrowseFile = async () => {
    setError(null);
    if (isTauriRuntime()) {
      setReadingFile(true);
      try {
        const parsed = await api.pickAndParseCvFile();
        if (parsed) {
          setLoadedFile(parsed);
          setShowRawPreview(false);
        }
      } catch (err) {
        setError(formatApiError(err));
      } finally {
        setReadingFile(false);
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileFromBrowser = async (file: File) => {
    setError(null);
    setReadingFile(true);
    try {
      const parsed = await api.parseCvFileBytes(file);
      setLoadedFile(parsed);
      setShowRawPreview(false);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setReadingFile(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void handleFileFromBrowser(droppedFile);
    }
  };

  const handleExtract = async () => {
    if (!canExtract) return;
    setError(null);
    setStep("extracting");
    try {
      const preview = await api.extractProfileFromCvText(
        activeRawText,
        activeFileName,
        providerId
      );
      setExtracted(preview);
      setSelection(createDefaultSelection(preview.profile));
      setMergeMode(existingHasData ? "merge" : "replace");
      setStep("review");
    } catch (err) {
      setError(formatApiError(err));
      setStep("source");
    }
  };

  const handleApply = async () => {
    if (!extracted || !selection) return;
    setApplying(true);
    setError(null);
    try {
      const { profile: merged, stats } = applyImportedProfile(
        existingProfile,
        extracted.profile,
        selection,
        existingHasData ? mergeMode : "replace"
      );
      await onApplyProfile(merged, formatImportToast(stats));
      resetAndClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setApplying(false);
    }
  };

  const toggleExperience = (id: string) => {
    setSelection((prev) => {
      if (!prev) return prev;
      const exists = prev.experienceIds.includes(id);
      return {
        ...prev,
        experienceIds: exists
          ? prev.experienceIds.filter((x) => x !== id)
          : [...prev.experienceIds, id],
      };
    });
  };

  const toggleEducation = (id: string) => {
    setSelection((prev) => {
      if (!prev) return prev;
      const exists = prev.educationIds.includes(id);
      return {
        ...prev,
        educationIds: exists
          ? prev.educationIds.filter((x) => x !== id)
          : [...prev.educationIds, id],
      };
    });
  };

  const toggleCustomSection = (id: string) => {
    setSelection((prev) => {
      if (!prev) return prev;
      const exists = prev.customSectionIds.includes(id);
      return {
        ...prev,
        customSectionIds: exists
          ? prev.customSectionIds.filter((x) => x !== id)
          : [...prev.customSectionIds, id],
      };
    });
  };

  const selectedCount = selection
    ? (selection.contact ? 1 : 0) +
      (selection.summary ? 1 : 0) +
      selection.experienceIds.length +
      selection.educationIds.length +
      selection.customSectionIds.length +
      (selection.skills ? 1 : 0) +
      (selection.languages ? 1 : 0)
    : 0;

  const wordCount = pastedText.trim()
    ? pastedText.trim().split(/\s+/).length
    : 0;

  return (
    <Modal
      open={open}
      title={
        targetLanguageName
          ? `Prefill ${targetLanguageName} Profile from CV`
          : "Prefill Profile from Existing CV"
      }
      onClose={resetAndClose}
      size="lg"
      footer={
        step === "source" ? (
          <>
            <button type="button" className="btn" onClick={resetAndClose}>
              Cancel
            </button>
            <button
              type="button"
              id="extract-profile-btn"
              className="btn btn-primary"
              disabled={!canExtract}
              onClick={handleExtract}
            >
              <IconSparkles size={14} />
              Extract profile
            </button>
          </>
        ) : step === "extracting" ? (
          <button type="button" className="btn" onClick={resetAndClose}>
            Cancel
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn"
              disabled={applying}
              onClick={() => setStep("source")}
            >
              Back
            </button>
            <button
              type="button"
              id="apply-import-btn"
              className="btn btn-primary"
              disabled={applying || selectedCount === 0}
              onClick={handleApply}
            >
              <IconCheckCircle size={14} />
              {applying ? "Saving to Profile…" : "Apply & save to Profile"}
            </button>
          </>
        )
      }
    >
      {/* 2-Step Calm Progress Indicator */}
      <div className="import-stepper" aria-label="Import progress">
        <div
          className={`import-step ${
            step === "review" ? "done" : "active"
          }`}
        >
          <span className="import-step-num" aria-hidden="true">
            {step === "review" ? "✓" : "1"}
          </span>
          <span>Add existing CV</span>
        </div>
        <span className="import-step-line" aria-hidden="true" />
        <div className={`import-step ${step === "review" ? "active" : ""}`}>
          <span className="import-step-num" aria-hidden="true">
            2
          </span>
          <span>Review & apply</span>
        </div>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {step === "source" && (
        <div className="section-stack">
          {/* Segmented Input Mode Switcher */}
          <div
            className="segmented-control"
            role="tablist"
            aria-label="CV import method"
          >
            <button
              type="button"
              role="tab"
              id="import-tab-file"
              aria-selected={sourceTab === "file"}
              className="segmented-btn"
              onClick={() => {
                setSourceTab("file");
                setError(null);
              }}
            >
              <IconUpload size={15} />
              <span>Upload CV file</span>
            </button>
            <button
              type="button"
              role="tab"
              id="import-tab-paste"
              aria-selected={sourceTab === "paste"}
              className="segmented-btn"
              onClick={() => {
                setSourceTab("paste");
                setError(null);
              }}
            >
              <IconClipboard size={15} />
              <span>Paste CV text</span>
            </button>
          </div>

          {sourceTab === "file" ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleFileFromBrowser(file);
                  }
                  e.target.value = "";
                }}
              />

              {!loadedFile ? (
                <div
                  role="button"
                  tabIndex={0}
                  id="cv-file-dropzone"
                  className={`pp-dropzone ${isDragging ? "dragging" : ""}`}
                  aria-label="Drop a CV file here or press Enter to browse"
                  onClick={handleBrowseFile}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void handleBrowseFile();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={handleDrop}
                >
                  <div className="pp-dropzone-icon">
                    {readingFile ? (
                      <span className="spinner" aria-hidden="true" />
                    ) : (
                      <IconUpload size={20} />
                    )}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>
                      {readingFile
                        ? "Reading your CV document…"
                        : isDragging
                          ? "Drop your CV to read it"
                          : "Drop your CV here, or click to browse"}
                    </div>
                    <p className="text-muted" style={{ marginTop: 3 }}>
                      Paperpuff reads text locally on your device. Max 10 MB.
                    </p>
                  </div>
                  <div className="pp-format-row" aria-label="Supported formats">
                    <span className="pp-format-badge">PDF</span>
                    <span className="pp-format-badge">DOCX</span>
                    <span className="pp-format-badge">TXT</span>
                    <span className="pp-format-badge">MD</span>
                  </div>
                </div>
              ) : (
                <div className="file-loaded-card">
                  <div className="file-loaded-top">
                    <div className="file-loaded-meta">
                      <span className="file-format-pill">{loadedFile.format}</span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {loadedFile.fileName}
                        </div>
                        <div className="text-muted">
                          {formatBytes(loadedFile.byteSize)} ·{" "}
                          {loadedFile.characterCount.toLocaleString()} characters read
                        </div>
                      </div>
                    </div>

                    <div className="row-inline">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={handleBrowseFile}
                        disabled={readingFile}
                      >
                        Change file
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setLoadedFile(null)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ paddingLeft: 0 }}
                      onClick={() => setShowRawPreview((v) => !v)}
                    >
                      {showRawPreview
                        ? "Hide extracted text preview"
                        : "Preview extracted text"}
                    </button>
                    {showRawPreview && (
                      <div className="file-extracted-preview" style={{ marginTop: 6 }}>
                        {loadedFile.extractedText}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="field">
              <div className="row-between">
                <label htmlFor="paste-cv-textarea">Paste your existing CV or resume</label>
                {pastedText.trim() && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPastedText("")}
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                id="paste-cv-textarea"
                className="textarea"
                rows={9}
                style={{ minHeight: 205 }}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={
                  "Paste text from your PDF, Word document, Google Doc, or LinkedIn profile...\n\nInclude your contact details, work experience, education, skills, and languages."
                }
                autoFocus
              />
              <div className="row-between">
                <span className="field-hint">
                  Everything is parsed cleanly - you&apos;ll review each item before saving.
                </span>
                <span className="text-muted">
                  {wordCount.toLocaleString()} words
                </span>
              </div>
            </div>
          )}

          {/* Extraction Provider Picker */}
          <div className="entry-card" style={{ background: "var(--bg-subtle)" }}>
            <div className="field">
              <label htmlFor="import-provider-select">Extraction engine</label>
              <Select
                id="import-provider-select"
                value={providerId}
                onValueChange={(val) => {
                  setProviderId(val);
                  setAutoFallbackNotice(false);
                }}
                options={providerOptions}
              />
              {usingOAuthPlan && selectedProvider?.oauth && (
                <div className="oauth-plan-indicator">
                  <span className="oauth-plan-indicator-left">
                    <ProviderBrandIcon brandId={selectedProvider.oauth.brandId} size={14} />
                    <span>{selectedProvider.oauth.connectedBadgeLabel}</span>
                  </span>
                  {selectedProvider.oauth.manageUsageUrl && (
                    <button
                      type="button"
                      className="oauth-link-btn"
                      onClick={() => onOpenOAuthManageUsage(selectedProvider.id)}
                    >
                      Manage usage
                      <IconExternalLink size={12} />
                    </button>
                  )}
                </div>
              )}
              {autoFallbackNotice && (
                <span className="field-hint">
                  Using the Built-in Offline Matcher so you can import immediately with no API key. Sign in with ChatGPT or add an AI key in{" "}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{
                      display: "inline",
                      height: "auto",
                      padding: 0,
                      textDecoration: "underline",
                    }}
                    onClick={() => {
                      resetAndClose();
                      onGoToSettings();
                    }}
                  >
                    Settings
                  </button>{" "}
                  for even richer parsing on complex layouts.
                </span>
              )}
              {needsKey && (
                <div className="notice notice-warning" style={{ marginTop: 6 }}>
                  <span>
                    {selectedProvider?.oauth ? (
                      <>
                        <strong>{selectedProvider.name}</strong> isn&apos;t connected yet. Sign in
                        with your {selectedProvider.oauth.authMethodLabel} or add a key in
                        Settings, or switch to the Built-in Offline Matcher above.
                      </>
                    ) : (
                      <>
                        No API key is saved for <strong>{selectedProvider?.name}</strong>. Switch to
                        the Built-in Offline Matcher above or add a key in Settings.
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {step === "extracting" && (
        <div className="extracting-card" role="status" aria-live="polite">
          <div className="extracting-spinner-wrap">
            <span className="spinner" aria-hidden="true" />
          </div>
          <div>
            <h3>Structuring your profile…</h3>
            <p className="text-muted" style={{ marginTop: 4 }}>
              Extracting contact details, experience, education, skills, and languages using{" "}
              {selectedProvider?.name ?? "Paperpuff"}.
            </p>
          </div>
        </div>
      )}

      {step === "review" && extracted && selection && (
        <div className="section-stack">
          {/* At-a-glance Summary */}
          <div className="review-summary-strip">
            <span className="text-muted" style={{ marginRight: 4 }}>
              Detected:
            </span>
            {hasAnyContactData(extracted.profile.contact) && (
              <span className="review-stat-pill">Contact</span>
            )}
            <span className="review-stat-pill">
              {extracted.profile.experiences.length}{" "}
              {extracted.profile.experiences.length === 1 ? "Experience" : "Experiences"}
            </span>
            {(extracted.profile.customSections ?? []).length > 0 && (
              <span className="review-stat-pill">
                {(extracted.profile.customSections ?? []).length}{" "}
                {(extracted.profile.customSections ?? []).length === 1
                  ? "Custom Section"
                  : "Custom Sections"}
              </span>
            )}
            <span className="review-stat-pill">
              {extracted.profile.education.length} Education
            </span>
            <span className="review-stat-pill">
              {extracted.profile.skills.length} Skills
            </span>
            <span className="review-stat-pill">
              {extracted.profile.languages.length} Languages
            </span>
          </div>

          {extracted.warnings.length > 0 && (
            <div className="notice notice-warning">
              {extracted.warnings.map((w, i) => (
                <span key={i}>{w}</span>
              ))}
            </div>
          )}

          {/* Merge vs Replace when existing profile already has saved items */}
          {existingHasData && (
            <div className="field">
              <label>How should this update your existing Profile?</label>
              <div className="merge-mode-grid" role="radiogroup" aria-label="Import merge mode">
                <label
                  className={`merge-option-card ${mergeMode === "merge" ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="merge-mode"
                    checked={mergeMode === "merge"}
                    onChange={() => setMergeMode("merge")}
                  />
                  <div>
                    <div className="review-item-title">Merge (Recommended)</div>
                    <div className="review-item-sub">
                      Keeps existing data, fills empty fields, and adds non-duplicate entries.
                    </div>
                  </div>
                </label>

                <label
                  className={`merge-option-card ${mergeMode === "replace" ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="merge-mode"
                    checked={mergeMode === "replace"}
                    onChange={() => setMergeMode("replace")}
                  />
                  <div>
                    <div className="review-item-title">Replace selected sections</div>
                    <div className="review-item-sub">
                      Overwrites checked sections with the newly extracted CV data.
                    </div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Contact & Summary Review */}
          {(hasAnyContactData(extracted.profile.contact) ||
            extracted.profile.summary.trim().length > 0) && (
            <div className="review-section-card">
              <h3>Contact & Summary</h3>
              {hasAnyContactData(extracted.profile.contact) && (
                <label className="review-item-row">
                  <input
                    type="checkbox"
                    checked={selection.contact}
                    onChange={(e) =>
                      setSelection({ ...selection, contact: e.target.checked })
                    }
                  />
                  <div>
                    <div className="review-item-title">
                      {extracted.profile.contact.fullName || "Contact details"}
                      {extracted.profile.contact.headline
                        ? ` · ${extracted.profile.contact.headline}`
                        : ""}
                    </div>
                    <div className="review-item-sub">
                      {[
                        extracted.profile.contact.email,
                        extracted.profile.contact.phone,
                        extracted.profile.contact.location,
                        extracted.profile.contact.website,
                        extracted.profile.contact.linkedin,
                        extracted.profile.contact.github,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                </label>
              )}

              {extracted.profile.summary.trim().length > 0 && (
                <label className="review-item-row">
                  <input
                    type="checkbox"
                    checked={selection.summary}
                    onChange={(e) =>
                      setSelection({ ...selection, summary: e.target.checked })
                    }
                  />
                  <div>
                    <div className="review-item-title">Professional Summary</div>
                    <div className="review-item-sub">{extracted.profile.summary}</div>
                  </div>
                </label>
              )}
            </div>
          )}

          {/* Experiences Review */}
          {extracted.profile.experiences.length > 0 && (
            <div className="review-section-card">
              <div className="row-between">
                <h3>
                  Experience ({selection.experienceIds.length}/
                  {extracted.profile.experiences.length})
                </h3>
              </div>
              <div className="review-item-list">
                {extracted.profile.experiences.map((exp) => (
                  <label key={exp.id} className="review-item-row">
                    <input
                      type="checkbox"
                      checked={selection.experienceIds.includes(exp.id)}
                      onChange={() => toggleExperience(exp.id)}
                    />
                    <div>
                      <div className="review-item-title">
                        {exp.role} · {exp.company}
                      </div>
                      <div className="review-item-sub">
                        {[
                          exp.startDate &&
                            `${exp.startDate} – ${exp.current ? "Present" : exp.endDate || ""}`,
                          exp.location,
                          exp.highlights.length > 0
                            ? `${exp.highlights.length} highlight${exp.highlights.length === 1 ? "" : "s"}`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Custom Sections Review */}
          {(extracted.profile.customSections ?? []).length > 0 && (
            <div className="review-section-card">
              <h3>
                Custom Sections ({selection.customSectionIds.length}/
                {(extracted.profile.customSections ?? []).length})
              </h3>
              <div className="review-item-list">
                {(extracted.profile.customSections ?? []).map((sec) => (
                  <label key={sec.id} className="review-item-row">
                    <input
                      type="checkbox"
                      checked={selection.customSectionIds.includes(sec.id)}
                      onChange={() => toggleCustomSection(sec.id)}
                    />
                    <div>
                      <div className="review-item-title">{sec.title}</div>
                      <div className="review-item-sub">
                        {sec.items.map((item) => item.title).filter(Boolean).join(" · ")}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Education Review */}
          {extracted.profile.education.length > 0 && (
            <div className="review-section-card">
              <h3>
                Education ({selection.educationIds.length}/
                {extracted.profile.education.length})
              </h3>
              <div className="review-item-list">
                {extracted.profile.education.map((edu) => (
                  <label key={edu.id} className="review-item-row">
                    <input
                      type="checkbox"
                      checked={selection.educationIds.includes(edu.id)}
                      onChange={() => toggleEducation(edu.id)}
                    />
                    <div>
                      <div className="review-item-title">
                        {edu.degree}
                        {edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ""}
                      </div>
                      <div className="review-item-sub">
                        {[
                          edu.institution,
                          edu.startDate && edu.endDate
                            ? `${edu.startDate} – ${edu.endDate}`
                            : edu.endDate || edu.startDate,
                          edu.honors,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Skills & Languages Review */}
          {extracted.profile.skills.length > 0 && (
            <div className="review-section-card">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={selection.skills}
                  onChange={(e) =>
                    setSelection({ ...selection, skills: e.target.checked })
                  }
                />
                <h3>Skills ({extracted.profile.skills.length})</h3>
              </label>
              <div className="chip-list">
                {extracted.profile.skills.map((skill) => (
                  <span key={skill.id} className="chip">
                    {skill.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {extracted.profile.languages.length > 0 && (
            <div className="review-section-card">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={selection.languages}
                  onChange={(e) =>
                    setSelection({ ...selection, languages: e.target.checked })
                  }
                />
                <h3>Languages ({extracted.profile.languages.length})</h3>
              </label>
              <div className="chip-list">
                {extracted.profile.languages.map((lang) => (
                  <span key={lang.id} className="chip">
                    {lang.name} ({lang.proficiency})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
