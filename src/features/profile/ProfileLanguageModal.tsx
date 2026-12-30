import { useEffect, useMemo, useState } from "react";
import {
  IconEdit,
  IconFileText,
  IconGlobe,
  IconSparkles,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { api, formatApiError } from "../../services/api";
import {
  createEmptyProfile,
  isProviderConfigured,
  type ApiKeyStatus,
  type CvLabels,
  type OAuthAccountStatus,
  type ProviderConfig,
  type ProviderMetadata,
  type TranslationProgressEvent,
  type UserProfile,
} from "../../types/domain";
import {
  CV_LANGUAGE_PRESETS,
  DEFAULT_CV_LABELS,
  findLanguagePreset,
  getLanguageCode,
} from "../cv/cvLanguages";
import { hasAnyProfileData } from "./profileMerge";

export type ProfileLanguageModalMode =
  | "add-language"
  | "translate-current"
  | "change-label";

export interface ProfileLanguageModalResult {
  profile: UserProfile;
  languageCode: string;
  languageName: string;
  suggestedLabels?: CvLabels | null;
  action: "ai" | "copy" | "blank" | "retag";
  providerUsed?: string;
}

interface ProfileLanguageModalProps {
  open: boolean;
  mode: ProfileLanguageModalMode;
  sourceProfile: UserProfile;
  currentLanguageCode: string;
  currentLanguageName: string;
  existingLanguageCodes?: string[];
  activeProviderId?: string;
  providers?: ProviderMetadata[];
  providerConfigs?: Record<string, ProviderConfig>;
  keyStatuses?: ApiKeyStatus[];
  oauthStatuses?: OAuthAccountStatus[];
  onClose: () => void;
  onGoToSettings?: () => void;
  onComplete: (result: ProfileLanguageModalResult) => Promise<void> | void;
}

const CUSTOM_LANGUAGE_VALUE = "__custom__";

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function ProfileLanguageModal({
  open,
  mode,
  sourceProfile,
  currentLanguageCode,
  currentLanguageName,
  existingLanguageCodes = [],
  activeProviderId = "openai",
  providers = [],
  providerConfigs = {},
  keyStatuses = [],
  oauthStatuses = [],
  onClose,
  onGoToSettings,
  onComplete,
}: ProfileLanguageModalProps) {
  const existingSet = useMemo(
    () => new Set(existingLanguageCodes.map((c) => c.toLowerCase())),
    [existingLanguageCodes]
  );

  const initialPresetCode = useMemo(() => {
    const current = (currentLanguageCode || "en").toLowerCase();
    const candidate = CV_LANGUAGE_PRESETS.find(
      (p) => p.code !== current && !existingSet.has(p.code)
    );
    return candidate?.code ?? "pt";
  }, [currentLanguageCode, existingSet]);

  const [selectedPreset, setSelectedPreset] = useState<string>(initialPresetCode);
  const [customLanguageName, setCustomLanguageName] = useState("");
  const [providerId, setProviderId] = useState(activeProviderId);
  const [translating, setTranslating] = useState(false);
  const [progress, setProgress] = useState<TranslationProgressEvent | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const onlineProviders = useMemo(
    () => providers.filter((p) => !p.isOffline),
    [providers]
  );

  const firstConfiguredOnlineProviderId = useMemo(() => {
    const active = onlineProviders.find((p) => p.id === activeProviderId);
    if (
      active &&
      isProviderConfigured(
        active,
        providerConfigs[active.id],
        keyStatuses.find((k) => k.providerId === active.id),
        oauthStatuses.find((o) => o.providerId === active.id)
      )
    ) {
      return active.id;
    }
    const configured = onlineProviders.find((p) =>
      isProviderConfigured(
        p,
        providerConfigs[p.id],
        keyStatuses.find((k) => k.providerId === p.id),
        oauthStatuses.find((o) => o.providerId === p.id)
      )
    );
    return configured?.id ?? active?.id ?? onlineProviders[0]?.id ?? activeProviderId;
  }, [onlineProviders, activeProviderId, providerConfigs, keyStatuses, oauthStatuses]);

  useEffect(() => {
    if (open) {
      setSelectedPreset(initialPresetCode);
      setCustomLanguageName("");
      setProviderId(firstConfiguredOnlineProviderId);
      setError(null);
      setTranslating(false);
      setProgress(null);
      setElapsedSeconds(0);
    }
  }, [open, initialPresetCode, firstConfiguredOnlineProviderId]);

  useEffect(() => {
    if (!translating) {
      setElapsedSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [translating]);

  const isCustom = selectedPreset === CUSTOM_LANGUAGE_VALUE;
  const preset = isCustom ? undefined : findLanguagePreset(selectedPreset);
  const targetLanguageName = isCustom
    ? customLanguageName.trim()
    : (preset?.nativeName ?? selectedPreset);
  const targetLanguagePromptName = isCustom
    ? customLanguageName.trim()
    : preset
      ? preset.nativeName === preset.englishName
        ? preset.nativeName
        : `${preset.englishName} (${preset.nativeName})`
      : selectedPreset;
  const targetLanguageCode = isCustom
    ? getLanguageCode(customLanguageName)
    : (preset?.code ?? getLanguageCode(selectedPreset));
  const suggestedLabels: CvLabels = preset?.labels ?? DEFAULT_CV_LABELS;

  const isDuplicateTarget =
    (mode === "add-language" && existingSet.has(targetLanguageCode.toLowerCase())) ||
    (mode === "change-label" &&
      targetLanguageCode.toLowerCase() !== currentLanguageCode.toLowerCase() &&
      existingSet.has(targetLanguageCode.toLowerCase()));

  const sourceHasData = hasAnyProfileData(sourceProfile);

  const selectedProvider = onlineProviders.find((p) => p.id === providerId);
  const selectedConfig = providerConfigs[providerId];
  const selectedKeyStatus = keyStatuses.find((k) => k.providerId === providerId);
  const selectedOAuthStatus = oauthStatuses.find((o) => o.providerId === providerId);
  const aiReady = Boolean(
    selectedProvider &&
      isProviderConfigured(
        selectedProvider,
        selectedConfig,
        selectedKeyStatus,
        selectedOAuthStatus
      )
  );

  const trackedSections = useMemo(() => {
    const sections: string[] = [];
    if (sourceProfile.summary.trim() || sourceProfile.contact.headline.trim()) {
      sections.push("Summary");
    }
    if (sourceProfile.experiences.length > 0) sections.push("Experience");
    if (sourceProfile.education.length > 0) sections.push("Education");
    if (sourceProfile.skills.length > 0) sections.push("Skills");
    if (sourceProfile.languages.length > 0) sections.push("Languages");
    if ((sourceProfile.customSections ?? []).length > 0) {
      sections.push("Custom sections");
    }
    sections.push("Fact check");
    return sections;
  }, [sourceProfile]);

  const languageOptions = [
    ...CV_LANGUAGE_PRESETS.map((p) => ({
      value: p.code,
      label:
        p.nativeName === p.englishName
          ? p.nativeName
          : `${p.nativeName} (${p.englishName})`,
      description:
        existingSet.has(p.code)
          ? p.code === currentLanguageCode.toLowerCase()
            ? "Current profile"
            : "Already saved"
          : `${p.labels.experience} · ${p.labels.education}`,
    })),
    {
      value: CUSTOM_LANGUAGE_VALUE,
      label: "Other language…",
      description: "Enter any language name manually",
    },
  ];

  const providerOptions = onlineProviders.map((p) => {
    const cfg = providerConfigs[p.id];
    const ready = isProviderConfigured(
      p,
      cfg,
      keyStatuses.find((k) => k.providerId === p.id),
      oauthStatuses.find((o) => o.providerId === p.id)
    );
    return {
      value: p.id,
      label: p.name,
      description: ready ? cfg?.model || p.defaultModel : "Not configured yet",
    };
  });

  const validateTarget = (): boolean => {
    if (!targetLanguageName) {
      setError("Please enter a language name.");
      return false;
    }
    if (isDuplicateTarget) {
      setError(
        `A ${targetLanguageName} profile already exists. Switch to it from the language menu instead.`
      );
      return false;
    }
    setError(null);
    return true;
  };

  const handleCopyManual = async () => {
    if (!validateTarget()) return;
    try {
      await onComplete({
        profile: sourceProfile,
        languageCode: targetLanguageCode,
        languageName: targetLanguageName,
        suggestedLabels: preset?.labels ?? null,
        action: "copy",
      });
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    }
  };

  const handleStartBlank = async () => {
    if (!validateTarget()) return;
    try {
      const blank = createEmptyProfile();
      // Keep non-translatable contact details (name, email, phone, links) as a helpful starting point.
      blank.contact = {
        ...blank.contact,
        fullName: sourceProfile.contact.fullName,
        email: sourceProfile.contact.email,
        phone: sourceProfile.contact.phone,
        website: sourceProfile.contact.website,
        linkedin: sourceProfile.contact.linkedin,
        github: sourceProfile.contact.github,
      };
      await onComplete({
        profile: blank,
        languageCode: targetLanguageCode,
        languageName: targetLanguageName,
        suggestedLabels: preset?.labels ?? null,
        action: "blank",
      });
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    }
  };

  const handleChangeLabel = async () => {
    if (!validateTarget()) return;
    try {
      await onComplete({
        profile: sourceProfile,
        languageCode: targetLanguageCode,
        languageName: targetLanguageName,
        suggestedLabels: preset?.labels ?? null,
        action: "retag",
      });
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    }
  };

  const handleAiTranslate = async () => {
    if (!validateTarget()) return;
    setTranslating(true);
    setElapsedSeconds(0);
    setProgress({
      stage: "preparing",
      message: `Preparing profile sections for ${targetLanguageName}…`,
      detail: selectedProvider
        ? `${selectedProvider.name} (${selectedConfig?.model || selectedProvider.defaultModel})`
        : null,
      percent: 6,
      completedSections: [],
    });

    let unlisten: (() => void) | null = null;
    try {
      unlisten = await api.onCvTranslationProgress((evt) => {
        setProgress(evt);
      });

      const result = await api.translateProfile(
        sourceProfile,
        targetLanguagePromptName,
        targetLanguageCode,
        preset?.labels ?? null,
        providerId
      );
      await onComplete({
        profile: result.profile,
        languageCode: targetLanguageCode,
        languageName: targetLanguageName,
        suggestedLabels: result.suggestedLabels ?? preset?.labels ?? null,
        action: "ai",
        providerUsed: result.providerUsed,
      });
      onClose();
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      if (unlisten) {
        unlisten();
      }
      setTranslating(false);
      setProgress(null);
    }
  };

  const modalTitle =
    mode === "add-language"
      ? "Add profile language"
      : mode === "change-label"
        ? "Change profile language label"
        : "Translate profile with AI";

  const modalDescription =
    mode === "add-language"
      ? "Save a version of your Profile in another language so both General CV and tailored applications can load it directly."
      : mode === "change-label"
        ? "Update the language label of this profile without modifying any of your text."
        : `Translate your ${currentLanguageName} profile's summary, roles, education, skills, and custom sections while keeping dates, companies, and links intact.`;

  const completedSectionSet = useMemo(
    () => new Set(progress?.completedSections ?? []),
    [progress?.completedSections]
  );

  return (
    <Modal
      open={open}
      title={modalTitle}
      size="default"
      onClose={() => {
        if (!translating) onClose();
      }}
    >
      <div className="section-stack" style={{ gap: 16 }}>
        <p className="text-muted" style={{ margin: 0 }}>
          {modalDescription}
        </p>

        <div className="field">
          <label htmlFor="profile-lang-modal-select">
            {mode === "change-label" ? "Profile language" : "Target language"}
          </label>
          <Select
            id="profile-lang-modal-select"
            value={selectedPreset}
            onValueChange={(val) => {
              setSelectedPreset(val);
              setError(null);
            }}
            options={languageOptions}
            disabled={translating}
          />
        </div>

        {isCustom && (
          <div className="field">
            <label htmlFor="profile-lang-custom-input">Language name</label>
            <input
              id="profile-lang-custom-input"
              className="input"
              placeholder="e.g., Finnish, Greek, Ukrainian, Japanese"
              value={customLanguageName}
              onChange={(e) => {
                setCustomLanguageName(e.target.value);
                setError(null);
              }}
              disabled={translating}
              autoFocus
            />
          </div>
        )}

        {preset && !translating && mode !== "change-label" && (
          <div className="cv-lang-preview-strip" aria-label="Default CV headers for this language">
            <IconGlobe size={13} />
            <span>
              Default CV headers: {suggestedLabels.profile} · {suggestedLabels.experience} ·{" "}
              {suggestedLabels.education} · {suggestedLabels.skills} ·{" "}
              {suggestedLabels.languages}
            </span>
          </div>
        )}

        {mode !== "change-label" && onlineProviders.length > 0 && !translating && (
          <div className="field">
            <div className="row-between">
              <label htmlFor="profile-lang-provider-select">AI provider (optional)</label>
              {!aiReady && onGoToSettings && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onClose();
                    onGoToSettings();
                  }}
                >
                  Configure in Settings
                </button>
              )}
            </div>
            <Select
              id="profile-lang-provider-select"
              size="sm"
              value={providerId}
              onValueChange={setProviderId}
              options={providerOptions}
              disabled={translating}
            />
          </div>
        )}

        {translating && progress && (
          <div
            className="cv-translate-progress"
            role="status"
            aria-live="polite"
            aria-label="Profile translation progress"
          >
            <div className="cv-translate-progress-head">
              <span className="cv-translate-progress-status">
                <span className="spinner" aria-hidden="true" />
                <span>{progress.message}</span>
              </span>
              <span className="cv-translate-progress-timer">
                {formatElapsed(elapsedSeconds)}
              </span>
            </div>

            <div
              className="cv-translate-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent}
            >
              <div
                className="cv-translate-progress-fill"
                style={{ width: `${Math.max(8, Math.min(100, progress.percent))}%` }}
              />
            </div>

            <div className="cv-translate-sections" aria-label="Profile sections progress">
              {trackedSections.map((section) => {
                const isDone = completedSectionSet.has(section);
                return (
                  <span
                    key={section}
                    className={`cv-translate-section-pill ${isDone ? "done" : ""}`}
                  >
                    {isDone ? "✓ " : ""}
                    {section}
                  </span>
                );
              })}
            </div>

            <div className="cv-translate-progress-foot">
              {progress.detail && <span>{progress.detail}</span>}
              {elapsedSeconds >= 8 && (
                <span>
                  Translating all sections carefully while keeping dates, companies, and links grounded.
                </span>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="notice notice-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        {!translating && mode === "add-language" && (
          <>
            <div className="cv-lang-action-grid">
              {sourceHasData && (
                <button
                  type="button"
                  id="profile-lang-ai-create-btn"
                  className="prefill-choice-btn"
                  disabled={!aiReady || !targetLanguageName || isDuplicateTarget}
                  onClick={handleAiTranslate}
                >
                  <span className="prefill-choice-icon" aria-hidden="true">
                    <IconSparkles size={16} />
                  </span>
                  <span>
                    <span className="prefill-choice-title">
                      Translate from {currentLanguageName} with AI
                    </span>
                    <span className="prefill-choice-sub">
                      {aiReady
                        ? `Uses ${selectedProvider?.name ?? "your AI provider"} · keeps dates, companies & links grounded`
                        : "Add an API key or sign in with ChatGPT in Settings"}
                    </span>
                  </span>
                </button>
              )}

              <button
                type="button"
                id="profile-lang-manual-create-btn"
                className="prefill-choice-btn"
                disabled={!targetLanguageName || isDuplicateTarget}
                onClick={sourceHasData ? handleCopyManual : handleStartBlank}
              >
                <span className="prefill-choice-icon" aria-hidden="true">
                  <IconEdit size={15} />
                </span>
                <span>
                  <span className="prefill-choice-title">
                    {sourceHasData ? "Copy & edit manually" : "Create language profile"}
                  </span>
                  <span className="prefill-choice-sub">
                    {sourceHasData
                      ? `100% offline · copies your ${currentLanguageName} profile so you can edit each tab`
                      : "100% offline · fill manually or prefill from an existing CV"}
                  </span>
                </span>
              </button>
            </div>

            {sourceHasData && (
              <div style={{ textAlign: "center" }}>
                <button
                  type="button"
                  id="profile-lang-blank-create-btn"
                  className="btn btn-ghost btn-sm"
                  disabled={!targetLanguageName || isDuplicateTarget}
                  onClick={handleStartBlank}
                >
                  <IconFileText size={13} />
                  Or start blank to prefill from a {targetLanguageName || "new"} CV
                </button>
              </div>
            )}
          </>
        )}

        {!translating && mode === "translate-current" && (
          <div className="modal-footer" style={{ padding: 0, borderTop: "none" }}>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              id="profile-lang-ai-translate-btn"
              className="btn btn-primary btn-sm"
              disabled={!aiReady || !targetLanguageName}
              onClick={handleAiTranslate}
            >
              <IconSparkles size={13} />
              Translate with AI
            </button>
          </div>
        )}

        {!translating && mode === "change-label" && (
          <div className="modal-footer" style={{ padding: 0, borderTop: "none" }}>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              id="profile-lang-retag-confirm-btn"
              className="btn btn-primary btn-sm"
              disabled={!targetLanguageName || isDuplicateTarget}
              onClick={handleChangeLabel}
            >
              Update language label
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
