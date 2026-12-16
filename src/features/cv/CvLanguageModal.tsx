import { useEffect, useMemo, useState } from "react";
import {
  IconEdit,
  IconGlobe,
  IconSparkles,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { api, formatApiError } from "../../services/api";
import {
  isProviderConfigured,
  type ApiKeyStatus,
  type CvDocument,
  type CvLabels,
  type OAuthAccountStatus,
  type ProviderConfig,
  type ProviderMetadata,
  type TranslationProgressEvent,
} from "../../types/domain";
import {
  applyLanguagePresetToDocument,
  CV_LANGUAGE_PRESETS,
  DEFAULT_CV_LABELS,
  findLanguagePreset,
  getLanguageCode,
} from "./cvLanguages";

export type CvLanguageModalMode = "add-version" | "translate-current";

interface CvLanguageModalProps {
  open: boolean;
  mode: CvLanguageModalMode;
  sourceDocument: CvDocument;
  existingLanguageCodes?: string[];
  activeProviderId?: string;
  providers?: ProviderMetadata[];
  providerConfigs?: Record<string, ProviderConfig>;
  keyStatuses?: ApiKeyStatus[];
  oauthStatuses?: OAuthAccountStatus[];
  onClose: () => void;
  onGoToSettings?: () => void;
  onComplete: (result: {
    document: CvDocument;
    languageCode: string;
    languageName: string;
    usedAi: boolean;
    providerUsed?: string;
  }) => Promise<void> | void;
}

const CUSTOM_LANGUAGE_VALUE = "__custom__";

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function CvLanguageModal({
  open,
  mode,
  sourceDocument,
  existingLanguageCodes = [],
  activeProviderId = "openai",
  providers = [],
  providerConfigs = {},
  keyStatuses = [],
  oauthStatuses = [],
  onClose,
  onGoToSettings,
  onComplete,
}: CvLanguageModalProps) {
  const existingSet = useMemo(
    () => new Set(existingLanguageCodes.map((c) => c.toLowerCase())),
    [existingLanguageCodes]
  );

  // Pick a sensible initial preset not already in use (or fallback to Portuguese/Spanish/English).
  const initialPresetCode = useMemo(() => {
    const currentCode = (sourceDocument.language ?? "en").toLowerCase();
    const candidate = CV_LANGUAGE_PRESETS.find(
      (p) => p.code !== currentCode && !existingSet.has(p.code)
    );
    return candidate?.code ?? "pt";
  }, [sourceDocument.language, existingSet]);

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

  // Sections present in this CV so the progress checklist reflects the user's real document.
  const trackedSections = useMemo(() => {
    const sections = ["Headers"];
    if (sourceDocument.summary.trim() || sourceDocument.targetRole.trim()) {
      sections.push("Summary");
    }
    if (sourceDocument.experiences.length > 0) sections.push("Experience");
    if (sourceDocument.education.length > 0) sections.push("Education");
    if (sourceDocument.skills.length > 0) sections.push("Skills");
    if (sourceDocument.languages.length > 0) sections.push("Languages");
    if ((sourceDocument.customSections ?? []).length > 0) {
      sections.push("Custom sections");
    }
    sections.push("Fact check");
    return sections;
  }, [sourceDocument]);

  const languageOptions = [
    ...CV_LANGUAGE_PRESETS.map((p) => ({
      value: p.code,
      label:
        p.nativeName === p.englishName
          ? p.nativeName
          : `${p.nativeName} (${p.englishName})`,
      description:
        mode === "add-version" && existingSet.has(p.code)
          ? "Already saved"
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
      description: ready
        ? cfg?.model || p.defaultModel
        : "Not configured yet",
    };
  });

  const handleManualApply = async () => {
    if (!targetLanguageName) {
      setError("Please enter a language name.");
      return;
    }
    setError(null);
    const localized = applyLanguagePresetToDocument(sourceDocument, targetLanguageCode);
    await onComplete({
      document: {
        ...localized,
        language: targetLanguageCode,
      },
      languageCode: targetLanguageCode,
      languageName: targetLanguageName,
      usedAi: false,
    });
    onClose();
  };

  const handleAiTranslate = async () => {
    if (!targetLanguageName) {
      setError("Please enter a language name.");
      return;
    }
    setError(null);
    setTranslating(true);
    setElapsedSeconds(0);
    setProgress({
      stage: "preparing",
      message: `Preparing CV sections for ${targetLanguageName}…`,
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

      const result = await api.translateCvDocument(
        sourceDocument,
        targetLanguagePromptName,
        targetLanguageCode,
        preset?.labels ?? null,
        providerId
      );
      await onComplete({
        document: result.document,
        languageCode: targetLanguageCode,
        languageName: targetLanguageName,
        usedAi: true,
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
    mode === "add-version"
      ? "Add CV language"
      : "Translate CV";
  const modalDescription =
    mode === "add-version"
      ? "Store another language version of your General CV. Translate with AI or localize the headers and edit manually offline."
      : "Translate this CV's headings, labels, and text into another language while keeping dates, companies, and facts intact.";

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
          <label htmlFor="cv-lang-modal-select">Target language</label>
          <Select
            id="cv-lang-modal-select"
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
            <label htmlFor="cv-lang-custom-input">Language name</label>
            <input
              id="cv-lang-custom-input"
              className="input"
              placeholder="e.g., Finnish, Greek, Ukrainian, Japanese"
              value={customLanguageName}
              onChange={(e) => setCustomLanguageName(e.target.value)}
              disabled={translating}
              autoFocus
            />
          </div>
        )}

        {preset && !translating && (
          <div className="cv-lang-preview-strip" aria-label="Section headers preview">
            <IconGlobe size={13} />
            <span>
              {suggestedLabels.profile} · {suggestedLabels.experience} ·{" "}
              {suggestedLabels.education} · {suggestedLabels.skills} ·{" "}
              {suggestedLabels.languages} · {suggestedLabels.present}
            </span>
          </div>
        )}

        {onlineProviders.length > 0 && !translating && (
          <div className="field">
            <div className="row-between">
              <label htmlFor="cv-lang-provider-select">AI provider (optional)</label>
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
              id="cv-lang-provider-select"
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
            aria-label="CV translation progress"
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

            <div className="cv-translate-sections" aria-label="CV sections progress">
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
                  Translating all sections carefully while keeping dates, companies, and facts grounded.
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

        {!translating && mode === "add-version" ? (
          <div className="cv-lang-action-grid">
            <button
              type="button"
              id="cv-lang-ai-create-btn"
              className="prefill-choice-btn"
              disabled={!aiReady || !targetLanguageName}
              onClick={handleAiTranslate}
            >
              <span className="prefill-choice-icon" aria-hidden="true">
                <IconSparkles size={16} />
              </span>
              <span>
                <span className="prefill-choice-title">Translate with AI</span>
                <span className="prefill-choice-sub">
                  {aiReady
                    ? `Uses ${selectedProvider?.name ?? "your AI provider"} · keeps facts grounded`
                    : "Add an API key or sign in with ChatGPT in Settings"}
                </span>
              </span>
            </button>

            <button
              type="button"
              id="cv-lang-manual-create-btn"
              className="prefill-choice-btn"
              disabled={!targetLanguageName}
              onClick={handleManualApply}
            >
              <span className="prefill-choice-icon" aria-hidden="true">
                <IconEdit size={15} />
              </span>
              <span>
                <span className="prefill-choice-title">Copy &amp; edit manually</span>
                <span className="prefill-choice-sub">
                  100% offline · updates section headers and lets you edit any field
                </span>
              </span>
            </button>
          </div>
        ) : !translating ? (
          <div className="modal-footer" style={{ padding: 0, borderTop: "none" }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!targetLanguageName}
              onClick={handleManualApply}
            >
              <IconEdit size={13} />
              Update headers only (offline)
            </button>
            <button
              type="button"
              id="cv-lang-ai-translate-btn"
              className="btn btn-primary btn-sm"
              disabled={!aiReady || !targetLanguageName}
              onClick={handleAiTranslate}
            >
              <IconSparkles size={13} />
              Translate with AI
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
