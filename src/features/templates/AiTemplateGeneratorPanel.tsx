import { useEffect, useState, type FormEvent } from "react";
import {
  IconExternalLink,
  IconShield,
  IconSparkles,
  ProviderBrandIcon,
} from "../../components/Icons";
import { Select } from "../../components/Select";
import { api, formatApiError } from "../../services/api";
import {
  getEffectiveAuthMethod,
  isProviderConfigured,
  type ApiKeyStatus,
  type CvTemplateStyle,
  type GeneratedTemplatePreview,
  type OAuthAccountStatus,
  type ProviderConfig,
  type ProviderMetadata,
} from "../../types/domain";

const STYLE_INSPIRATION_PROMPTS = [
  "Two-column executive layout with forest green accents, editorial serif headings, and skill pills",
  "Compact Swiss monochrome single-column layout for a senior systems engineer with left accent bars",
  "Deep teal accent banner header with balanced spacing and stacked skills",
  "Warm terracotta classic serif template with centered academic header and education first",
];

interface AiTemplateGeneratorPanelProps {
  activeProviderId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  currentStyle: CvTemplateStyle;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onGenerated: (preview: GeneratedTemplatePreview) => void;
}

export function AiTemplateGeneratorPanel({
  activeProviderId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  currentStyle,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onGenerated,
}: AiTemplateGeneratorPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [providerId, setProviderId] = useState(activeProviderId);
  const [refineCurrent, setRefineCurrent] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAdjustments, setLastAdjustments] = useState<string[]>([]);
  const [lastProviderUsed, setLastProviderUsed] = useState<string | null>(null);

  useEffect(() => {
    setProviderId(activeProviderId);
  }, [activeProviderId]);

  const selectedProvider = providers.find((p) => p.id === providerId);
  const selectedConfig = providerConfigs[providerId];
  const selectedKeyStatus = keyStatuses.find((k) => k.providerId === providerId);
  const selectedOAuthStatus = oauthStatuses.find((o) => o.providerId === providerId);
  const selectedAuthMethod = getEffectiveAuthMethod(selectedProvider, selectedConfig);
  const providerReady = isProviderConfigured(
    selectedProvider,
    selectedConfig,
    selectedKeyStatus,
    selectedOAuthStatus
  );
  const needsSetup = !providerReady;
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
        ? "Zero network · local style synthesizer"
        : isOAuthActive && p.oauth
          ? `${p.oauth.connectedBadgeLabel} · ${pCfg?.model || p.defaultModel}`
          : pCfg?.model || p.defaultModel,
    };
  });

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < 5) {
      setError("Describe the visual aesthetic you want (at least 5 characters).");
      return;
    }

    setError(null);
    setGenerating(true);
    try {
      const preview = await api.generateCvTemplate(
        trimmed,
        refineCurrent ? currentStyle : null,
        providerId
      );
      setLastAdjustments(preview.adjustments);
      setLastProviderUsed(preview.providerUsed);
      onGenerated(preview);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <form className="section-stack" onSubmit={handleGenerate}>
      <div>
        <h2 style={{ fontSize: 14, fontWeight: 650 }}>Generate Template with AI</h2>
        <p className="text-muted" style={{ fontSize: 12.5 }}>
          Describe the layout, typography, colors, or mood you want. Paperpuff generates a
          validated, print-safe declarative design you can preview, fine-tune, and save.
        </p>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      <div className="field">
        <label htmlFor="ai-template-prompt">Style description</label>
        <textarea
          id="ai-template-prompt"
          className="textarea"
          rows={4}
          maxLength={1000}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g., Refined two-column layout with forest green accents, editorial serif headings, subtle tinted sidebar, and compact spacing for a senior product engineer..."
        />
        <span className="field-hint">
          {prompt.length}/1000 characters · Try mentioning structure, accent color, font mood,
          paragraph alignment, density, or section order.
        </span>
      </div>

      <div className="field">
        <span
          style={{ fontSize: 12, fontWeight: 550, color: "var(--text-secondary)" }}
        >
          Quick inspiration
        </span>
        <div className="template-chip-grid">
          {STYLE_INSPIRATION_PROMPTS.map((idea) => (
            <button
              key={idea}
              type="button"
              className="template-idea-chip"
              onClick={() => setPrompt(idea)}
            >
              {idea}
            </button>
          ))}
        </div>
      </div>

      <label className="template-checkbox-row">
        <input
          type="checkbox"
          checked={refineCurrent}
          onChange={(e) => setRefineCurrent(e.target.checked)}
        />
        <span>Refine the currently previewed template style instead of starting fresh</span>
      </label>

      <div className="field">
        <label htmlFor="ai-template-provider-select">AI provider</label>
        <Select
          id="ai-template-provider-select"
          value={providerId}
          onValueChange={setProviderId}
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

        {needsSetup && (
          <div className="notice notice-warning" style={{ marginTop: 6 }}>
            <span>
              <strong>{selectedProvider?.name}</strong> is not configured yet. Connect it in
              Settings, or pick <strong>Built-in Offline Matcher</strong> to synthesize styles
              locally without an API key.
            </span>
            <div>
              <button
                type="button"
                className="btn btn-sm"
                style={{ marginTop: 6 }}
                onClick={onGoToSettings}
              >
                Configure in Settings
              </button>
            </div>
          </div>
        )}
      </div>

      <button
        type="submit"
        id="generate-template-btn"
        className="btn btn-primary"
        disabled={generating || needsSetup || prompt.trim().length < 5}
      >
        {generating ? (
          <>
            <span className="spinner" aria-hidden="true" />
            Generating template…
          </>
        ) : (
          <>
            <IconSparkles size={15} />
            Generate template draft
          </>
        )}
      </button>

      {lastProviderUsed && (
        <div className="notice" role="status">
          <strong>Draft generated via {lastProviderUsed}.</strong>
          <span>
            Review the live preview on the right, tweak any token in{" "}
            <strong>Customize Style</strong>, and click <strong>Save template</strong> when ready.
          </span>
          {lastAdjustments.length > 0 && (
            <ul style={{ margin: "6px 0 0 18px", fontSize: 12 }}>
              {lastAdjustments.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="notice">
        <div className="row-inline" style={{ gap: 6 }}>
          <IconShield size={14} />
          <strong>Privacy &amp; injection-free design</strong>
        </div>
        <span>
          Only your visual style description is sent to the selected AI provider - never your
          personal CV data. Outputs are strictly validated declarative tokens with WCAG contrast
          guardrails (zero raw HTML, CSS, or scripts).
        </span>
      </div>
    </form>
  );
}
