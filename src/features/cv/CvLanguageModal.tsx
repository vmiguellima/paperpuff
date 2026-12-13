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
    }
  }, [open, initialPresetCode, firstConfiguredOnlineProviderId]);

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
    try {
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
      setTranslating(false);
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

        {preset && (
          <div className="cv-lang-preview-strip" aria-label="Section headers preview">
            <IconGlobe size={13} />
            <span>
              {suggestedLabels.profile} · {suggestedLabels.experience} ·{" "}
              {suggestedLabels.education} · {suggestedLabels.skills} ·{" "}
              {suggestedLabels.languages} · {suggestedLabels.present}
            </span>
          </div>
        )}

        {onlineProviders.length > 0 && (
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

        {error && (
          <div className="notice notice-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        {mode === "add-version" ? (
          <div className="cv-lang-action-grid">
            <button
              type="button"
              id="cv-lang-ai-create-btn"
              className="prefill-choice-btn"
              disabled={translating || !aiReady || !targetLanguageName}
              onClick={handleAiTranslate}
            >
              <span className="prefill-choice-icon" aria-hidden="true">
                {translating ? (
                  <span className="spinner" />
                ) : (
                  <IconSparkles size={16} />
                )}
              </span>
              <span>
                <span className="prefill-choice-title">
                  {translating ? "Translating CV…" : "Translate with AI"}
                </span>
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
              disabled={translating || !targetLanguageName}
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
        ) : (
          <div className="modal-footer" style={{ padding: 0, borderTop: "none" }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={translating || !targetLanguageName}
              onClick={handleManualApply}
            >
              <IconEdit size={13} />
              Update headers only (offline)
            </button>
            <button
              type="button"
              id="cv-lang-ai-translate-btn"
              className="btn btn-primary btn-sm"
              disabled={translating || !aiReady || !targetLanguageName}
              onClick={handleAiTranslate}
            >
              {translating ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Translating…
                </>
              ) : (
                <>
                  <IconSparkles size={13} />
                  Translate with AI
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
