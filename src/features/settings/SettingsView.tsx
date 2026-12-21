import { useEffect, useState } from "react";
import {
  IconArrowUpCircle,
  IconCheckCircle,
  IconDownload,
  IconExternalLink,
  IconKey,
  IconLogOut,
  IconRefresh,
  IconShield,
  ProviderBrandIcon,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { resolveCvLayouts } from "../../layouts/registry";
import { api, formatApiError } from "../../services/api";
import {
  getEffectiveAuthMethod,
  type ApiKeyStatus,
  type AppSettings,
  type CustomCvTemplate,
  type OAuthAccountStatus,
  type OAuthModelOption,
  type OAuthSignInResult,
  type PageSize,
  type ProviderAuthMethod,
  type ProviderMetadata,
  type SecurityStatus,
} from "../../types/domain";
import {
  formatCheckedTime,
  type AppUpdaterController,
} from "../updates/useAppUpdater";

interface SettingsViewProps {
  settings: AppSettings;
  customTemplates?: CustomCvTemplate[];
  providers: ProviderMetadata[];
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  securityStatus: SecurityStatus | null;
  saving: boolean;
  updater?: AppUpdaterController;
  onSaveSettings: (settings: AppSettings) => Promise<void>;
  onSaveApiKey: (providerId: string, apiKey: string) => Promise<void>;
  onDeleteApiKey: (providerId: string) => Promise<void>;
  onOAuthSignIn: (
    providerId: string,
    forceConsent?: boolean
  ) => Promise<OAuthSignInResult | null>;
  onCancelOAuthSignIn: (providerId: string) => Promise<void>;
  onOAuthSignOut: (providerId: string) => Promise<void>;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
}

const DEFAULT_PAGE_SIZE_OPTIONS = [
  { value: "a4", label: "A4 (210 × 297 mm)" },
  { value: "letter", label: "US Letter (8.5 × 11 in)" },
];

function getWelcomeStorageKey(providerId: string): string {
  return `paperpuff:oauth_welcome_seen:${providerId}`;
}

export function SettingsView({
  settings,
  customTemplates = [],
  providers,
  keyStatuses,
  oauthStatuses,
  securityStatus,
  saving,
  updater,
  onSaveSettings,
  onSaveApiKey,
  onDeleteApiKey,
  onOAuthSignIn,
  onCancelOAuthSignIn,
  onOAuthSignOut,
  onOpenOAuthManageUsage,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [dirty, setDirty] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);

  const [oauthSigningIn, setOauthSigningIn] = useState(false);
  const [oauthSigningOut, setOauthSigningOut] = useState(false);
  const [oauthModelsByProvider, setOauthModelsByProvider] = useState<
    Record<string, OAuthModelOption[]>
  >({});
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [welcomeProvider, setWelcomeProvider] = useState<ProviderMetadata | null>(null);

  useEffect(() => {
    setDraft(settings);
    setDirty(false);
  }, [settings]);

  const activeMeta = providers.find((p) => p.id === draft.activeProviderId) ?? providers[0];
  const activeKeyStatus = keyStatuses.find((k) => k.providerId === draft.activeProviderId);
  const activeOAuthStatus = oauthStatuses.find((o) => o.providerId === draft.activeProviderId);
  const activeConfig = draft.providerConfigs[draft.activeProviderId] ?? {
    model: activeMeta?.defaultModel ?? "",
    baseUrl: activeMeta?.defaultBaseUrl ?? null,
    authMethod: "apiKey" as ProviderAuthMethod,
  };
  const activeAuthMethod = getEffectiveAuthMethod(activeMeta, activeConfig);
  const activeOAuthModels = oauthModelsByProvider[draft.activeProviderId] ?? [];

  // Auto-load live account models when viewing a connected OAuth provider.
  useEffect(() => {
    if (
      !activeMeta?.oauth ||
      activeAuthMethod !== "oauth" ||
      !activeOAuthStatus?.connected ||
      !activeOAuthStatus.planUsageEnabled ||
      activeOAuthModels.length > 0
    ) {
      return;
    }

    let cancelled = false;
    setLoadingModels(true);
    setModelsError(null);
    api
      .listOAuthModels(activeMeta.id)
      .then((models) => {
        if (cancelled) return;
        if (models.length > 0) {
          setOauthModelsByProvider((prev) => ({ ...prev, [activeMeta.id]: models }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setModelsError(formatApiError(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingModels(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeMeta?.id,
    activeMeta?.oauth,
    activeAuthMethod,
    activeOAuthStatus?.connected,
    activeOAuthStatus?.planUsageEnabled,
    activeOAuthModels.length,
  ]);

  const providerOptions = providers.map((p) => {
    const pOAuth = oauthStatuses.find((o) => o.providerId === p.id);
    const pConfig = draft.providerConfigs[p.id];
    const pKey = keyStatuses.find((k) => k.providerId === p.id);
    const usingOAuth =
      Boolean(p.oauth) &&
      pConfig?.authMethod === "oauth" &&
      Boolean(pOAuth?.connected && pOAuth.planUsageEnabled);

    let description = p.isOffline ? "Zero network · runs locally" : p.defaultModel;
    if (usingOAuth && p.oauth) {
      description = `${p.oauth.connectedBadgeLabel}${pOAuth?.accountLabel ? ` · ${pOAuth.accountLabel}` : ""}`;
    } else if (!p.isOffline && pKey?.configured) {
      description = `API key saved · ${pConfig?.model || p.defaultModel}`;
    }

    return {
      value: p.id,
      label: p.name,
      description,
    };
  });

  const layoutOptions = resolveCvLayouts(customTemplates).map((layout) => ({
    value: layout.id,
    label: layout.name,
    description: layout.description,
  }));

  const updateProviderConfig = (patch: {
    model?: string;
    baseUrl?: string | null;
    authMethod?: ProviderAuthMethod;
  }) => {
    setDraft((prev) => ({
      ...prev,
      providerConfigs: {
        ...prev.providerConfigs,
        [prev.activeProviderId]: {
          ...activeConfig,
          ...patch,
        },
      },
    }));
    setDirty(true);
  };

  const handleSaveSettings = async () => {
    await onSaveSettings(draft);
    setDirty(false);
  };

  const handleSaveKey = async () => {
    if (!apiKeyInput.trim()) return;
    setKeyBusy(true);
    try {
      await onSaveApiKey(draft.activeProviderId, apiKeyInput.trim());
      setApiKeyInput("");
    } finally {
      setKeyBusy(false);
    }
  };

  const handleDeleteKey = async () => {
    setKeyBusy(true);
    try {
      await onDeleteApiKey(draft.activeProviderId);
    } finally {
      setKeyBusy(false);
    }
  };

  const handleStartOAuth = async (forceConsent = false) => {
    if (!activeMeta?.oauth) return;
    setOauthSigningIn(true);
    setModelsError(null);
    try {
      const result = await onOAuthSignIn(activeMeta.id, forceConsent);
      if (result) {
        if (result.models.length > 0) {
          setOauthModelsByProvider((prev) => ({
            ...prev,
            [activeMeta.id]: result.models,
          }));
        }
        if (result.status.planUsageEnabled) {
          const seenKey = getWelcomeStorageKey(activeMeta.id);
          const alreadySeen =
            typeof window !== "undefined" &&
            window.localStorage.getItem(seenKey) === "true";
          if (!alreadySeen) {
            if (typeof window !== "undefined") {
              window.localStorage.setItem(seenKey, "true");
            }
            setWelcomeProvider(activeMeta);
          }
        }
      }
    } finally {
      setOauthSigningIn(false);
    }
  };

  const handleCancelOAuth = async () => {
    if (!activeMeta?.oauth) return;
    await onCancelOAuthSignIn(activeMeta.id);
  };

  const handleSignOutOAuth = async () => {
    if (!activeMeta?.oauth) return;
    setOauthSigningOut(true);
    try {
      await onOAuthSignOut(activeMeta.id);
      setOauthModelsByProvider((prev) => {
        const next = { ...prev };
        delete next[activeMeta.id];
        return next;
      });
    } finally {
      setOauthSigningOut(false);
    }
  };

  const handleRefreshModels = async () => {
    if (!activeMeta?.oauth) return;
    setLoadingModels(true);
    setModelsError(null);
    try {
      const models = await api.listOAuthModels(activeMeta.id);
      setOauthModelsByProvider((prev) => ({ ...prev, [activeMeta.id]: models }));
      if (models.length > 0 && !models.some((m) => m.id === activeConfig.model)) {
        updateProviderConfig({ model: models[0].id });
      }
    } catch (err) {
      setModelsError(formatApiError(err));
    } finally {
      setLoadingModels(false);
    }
  };

  const oauthModelSelectOptions = activeOAuthModels.map((m) => ({
    value: m.id,
    label: m.displayName,
    description: m.displayName !== m.id ? m.id : undefined,
  }));
  if (
    oauthModelSelectOptions.length > 0 &&
    activeConfig.model &&
    !activeOAuthModels.some((m) => m.id === activeConfig.model)
  ) {
    oauthModelSelectOptions.unshift({
      value: activeConfig.model,
      label: activeConfig.model,
      description: "Saved model",
    });
  }

  return (
    <>
      <header className="page-header">
        <div className="page-header-text">
          <h1>Settings</h1>
          <p>
            Configure AI providers, browser sign-in or OS-protected API keys, default CV layout, and local security.
          </p>
        </div>
        <div className="page-header-actions">
          {dirty && <span className="text-muted">Unsaved changes</span>}
          <button
            type="button"
            id="save-settings-btn"
            className="btn btn-primary"
            onClick={handleSaveSettings}
            disabled={saving || !dirty}
          >
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </header>

      <div className="page-scroll">
        <div className="content-narrow section-stack">
          {/* AI Provider Configuration */}
          <section className="surface-card section-stack" aria-labelledby="ai-provider-heading">
            <div>
              <h2 id="ai-provider-heading">AI Provider</h2>
              <p className="text-muted">
                Switch providers at any time. Every provider runs through Paperpuff&apos;s strict factual grounding layer.
              </p>
            </div>

            <div className="field">
              <label htmlFor="settings-provider-select">Active provider</label>
              <Select
                id="settings-provider-select"
                value={draft.activeProviderId}
                onValueChange={(value) => {
                  setDraft((prev) => ({ ...prev, activeProviderId: value }));
                  setApiKeyInput("");
                  setModelsError(null);
                  setDirty(true);
                }}
                options={providerOptions}
              />
              {activeMeta && (
                <span className="field-hint">{activeMeta.description}</span>
              )}
            </div>

            {activeMeta && !activeMeta.isOffline && (
              <>
                {/* Provider-agnostic Connection Method Switcher (shown whenever an OAuthProvider is registered) */}
                {activeMeta.oauth && (
                  <div className="field">
                    <label>Connection method</label>
                    <div
                      className="auth-method-grid"
                      role="radiogroup"
                      aria-label={`${activeMeta.name} connection method`}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={activeAuthMethod === "oauth"}
                        className={`auth-method-card ${
                          activeAuthMethod === "oauth" ? "active" : ""
                        }`}
                        onClick={() => updateProviderConfig({ authMethod: "oauth" })}
                      >
                        <div className="auth-method-card-top">
                          <span className="auth-method-card-title">
                            <ProviderBrandIcon brandId={activeMeta.oauth.brandId} size={15} />
                            {activeMeta.oauth.authMethodLabel}
                          </span>
                          {activeOAuthStatus?.connected && activeOAuthStatus.planUsageEnabled ? (
                            <span className="auth-method-pill connected">
                              <span className="auth-status-dot" />
                              Connected
                            </span>
                          ) : activeOAuthStatus?.connected || activeOAuthStatus?.needsReauth ? (
                            <span className="auth-method-pill warning">
                              <span className="auth-status-dot warning" />
                              Action needed
                            </span>
                          ) : (
                            <span className="auth-method-pill">No API key</span>
                          )}
                        </div>
                        <span className="auth-method-card-sub">
                          Sign in in your browser and use your existing plan.
                        </span>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={activeAuthMethod === "apiKey"}
                        className={`auth-method-card ${
                          activeAuthMethod === "apiKey" ? "active" : ""
                        }`}
                        onClick={() => updateProviderConfig({ authMethod: "apiKey" })}
                      >
                        <div className="auth-method-card-top">
                          <span className="auth-method-card-title">
                            <IconKey size={15} />
                            API Key
                          </span>
                          {activeKeyStatus?.configured && (
                            <span className="auth-method-pill connected">
                              <span className="auth-status-dot" />
                              Saved
                            </span>
                          )}
                        </div>
                        <span className="auth-method-card-sub">
                          Bring your own token or custom API base URL.
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* OAuth Account Panel (generic across ChatGPT today, Claude/Gemini later) */}
                {activeMeta.oauth && activeAuthMethod === "oauth" ? (
                  <>
                    <div
                      className={`oauth-panel ${
                        activeOAuthStatus?.connected && activeOAuthStatus.planUsageEnabled
                          ? "connected"
                          : activeOAuthStatus?.connected || activeOAuthStatus?.needsReauth
                            ? "warning"
                            : ""
                      }`}
                    >
                      {activeOAuthStatus?.connected ? (
                        <>
                          <div className="oauth-header-row">
                            <div className="oauth-identity">
                              <div className="oauth-brand-avatar" aria-hidden="true">
                                <ProviderBrandIcon
                                  brandId={activeMeta.oauth.brandId}
                                  size={20}
                                />
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div className="oauth-account-title">
                                  <span>
                                    {activeOAuthStatus.accountLabel ??
                                      activeMeta.oauth.authMethodLabel}
                                  </span>
                                  {activeOAuthStatus.planUsageEnabled ? (
                                    <span className="auth-method-pill connected">
                                      <span className="auth-status-dot" />
                                      {activeMeta.oauth.connectedBadgeLabel}
                                    </span>
                                  ) : (
                                    <span className="auth-method-pill warning">
                                      <span className="auth-status-dot warning" />
                                      Plan usage not enabled
                                    </span>
                                  )}
                                </div>
                                <div className="oauth-account-sub">
                                  OAuth tokens protected in{" "}
                                  {activeOAuthStatus.storageBackend}
                                </div>
                              </div>
                            </div>

                            <div className="oauth-actions-row">
                              {activeOAuthStatus.manageUsageUrl && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => onOpenOAuthManageUsage(activeMeta.id)}
                                >
                                  <IconExternalLink size={13} />
                                  Manage usage
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={oauthSigningOut || oauthSigningIn}
                                onClick={handleSignOutOAuth}
                              >
                                <IconLogOut size={13} />
                                {oauthSigningOut ? "Signing out…" : "Sign out"}
                              </button>
                            </div>
                          </div>

                          {!activeOAuthStatus.planUsageEnabled && (
                            <div className="notice notice-warning" role="alert">
                              <span>
                                You signed in, but plan usage permission wasn&apos;t granted.
                                Enable plan usage to run AI requests with your subscription, or
                                switch to <strong>API Key</strong> mode.
                              </span>
                              <div className="oauth-actions-row" style={{ marginTop: 6 }}>
                                <button
                                  type="button"
                                  className="btn-oauth-brand"
                                  disabled={oauthSigningIn}
                                  onClick={() => handleStartOAuth(true)}
                                >
                                  <ProviderBrandIcon
                                    brandId={activeMeta.oauth.brandId}
                                    size={16}
                                  />
                                  Enable ChatGPT plan usage
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <div className="oauth-identity">
                            <div className="oauth-brand-avatar" aria-hidden="true">
                              <ProviderBrandIcon
                                brandId={activeMeta.oauth.brandId}
                                size={20}
                              />
                            </div>
                            <div>
                              <div className="oauth-account-title">
                                Use your {activeMeta.oauth.authMethodLabel.replace(" Account", "")} plan
                              </div>
                              <div className="oauth-account-sub">
                                {activeMeta.oauth.description}
                              </div>
                            </div>
                          </div>

                          {activeOAuthStatus?.needsReauth && (
                            <div className="notice notice-warning" role="alert">
                              Your previous session expired or was disconnected. Sign in again to
                              reconnect.
                            </div>
                          )}

                          {oauthSigningIn ? (
                            <div className="oauth-waiting-row" role="status">
                              <div className="row-inline">
                                <span className="spinner" aria-hidden="true" />
                                <span style={{ fontSize: 13.5, fontWeight: 500 }}>
                                  Waiting for sign-in in your browser…
                                </span>
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={handleCancelOAuth}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="oauth-actions-row">
                              <button
                                type="button"
                                id="oauth-sign-in-btn"
                                className="btn-oauth-brand"
                                onClick={() => handleStartOAuth(false)}
                              >
                                <ProviderBrandIcon
                                  brandId={activeMeta.oauth.brandId}
                                  size={16}
                                />
                                {activeMeta.oauth.signInButtonLabel}
                              </button>
                            </div>
                          )}

                          <span className="field-hint">
                            Tokens are exchanged locally over a temporary 127.0.0.1 callback and
                            saved exclusively in{" "}
                            {securityStatus?.credentialStoreName ??
                              "your OS secure credential store"}
                            .
                          </span>
                        </>
                      )}
                    </div>

                    {/* Live Model Selector when connected via OAuth */}
                    {activeOAuthStatus?.connected && activeOAuthStatus.planUsageEnabled && (
                      <div className="field">
                        <div className="row-between">
                          <label htmlFor="settings-oauth-model">Model</label>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={loadingModels}
                            onClick={handleRefreshModels}
                          >
                            <IconRefresh size={13} />
                            {loadingModels ? "Refreshing…" : "Refresh models"}
                          </button>
                        </div>

                        {oauthModelSelectOptions.length > 0 ? (
                          <Select
                            id="settings-oauth-model"
                            value={activeConfig.model}
                            onValueChange={(value) => updateProviderConfig({ model: value })}
                            options={oauthModelSelectOptions}
                          />
                        ) : (
                          <input
                            id="settings-oauth-model"
                            className="input"
                            list="provider-model-suggestions"
                            value={activeConfig.model}
                            onChange={(e) => updateProviderConfig({ model: e.target.value })}
                            placeholder={activeMeta.defaultModel}
                          />
                        )}
                        <datalist id="provider-model-suggestions">
                          {activeMeta.suggestedModels.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                        {modelsError ? (
                          <span className="field-hint" style={{ color: "var(--danger)" }}>
                            Could not refresh account models: {modelsError}
                          </span>
                        ) : (
                          <span className="field-hint">
                            Models shown are eligible for your signed-in account. Requests use
                            OpenAI&apos;s Responses API with <code>store: false</code>.
                          </span>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  /* Classic API Key Configuration (preserved untouched for all providers) */
                  <>
                    <div className="form-grid-2">
                      <div className="field">
                        <label htmlFor="settings-model-input">Model</label>
                        <input
                          id="settings-model-input"
                          className="input"
                          list="provider-model-suggestions"
                          value={activeConfig.model}
                          onChange={(e) => updateProviderConfig({ model: e.target.value })}
                          placeholder={activeMeta.defaultModel}
                        />
                        <datalist id="provider-model-suggestions">
                          {activeMeta.suggestedModels.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                      </div>

                      {activeMeta.supportsCustomBaseUrl && (
                        <div className="field">
                          <label htmlFor="settings-base-url">API Base URL</label>
                          <input
                            id="settings-base-url"
                            className="input"
                            type="url"
                            value={activeConfig.baseUrl ?? ""}
                            onChange={(e) =>
                              updateProviderConfig({ baseUrl: e.target.value || null })
                            }
                            placeholder={activeMeta.defaultBaseUrl ?? "https://..."}
                          />
                        </div>
                      )}
                    </div>

                    <hr className="divider" />

                    <div className="field">
                      <div className="row-between">
                        <label htmlFor="settings-api-key">
                          API Key ({activeMeta.name})
                        </label>
                        <span className="text-muted">
                          {activeKeyStatus?.configured
                            ? `Saved in ${activeKeyStatus.storageBackend}`
                            : activeMeta.requiresApiKey
                              ? "Not configured"
                              : "Optional for local endpoints"}
                        </span>
                      </div>

                      <div className="api-key-input-row">
                        <input
                          id="settings-api-key"
                          className="input"
                          type="password"
                          autoComplete="off"
                          value={apiKeyInput}
                          onChange={(e) => setApiKeyInput(e.target.value)}
                          placeholder={
                            activeKeyStatus?.configured
                              ? "Enter a new key to replace the stored key…"
                              : "Paste API key to store securely in OS keyring…"
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={keyBusy || !apiKeyInput.trim()}
                          onClick={handleSaveKey}
                        >
                          {keyBusy ? "Saving…" : "Store key"}
                        </button>
                        {activeKeyStatus?.configured && (
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={keyBusy}
                            onClick={handleDeleteKey}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <span className="field-hint">
                        API keys are stored exclusively in{" "}
                        {securityStatus?.credentialStoreName ??
                          "your OS secure credential store"}{" "}
                        and are never written to app databases or exposed back to the interface.
                      </span>
                    </div>
                  </>
                )}
              </>
            )}
          </section>

          {/* CV Layout & Export Preferences */}
          <section className="surface-card section-stack" aria-labelledby="cv-defaults-heading">
            <div>
              <h2 id="cv-defaults-heading">CV Layout & Export Defaults</h2>
              <p className="text-muted">
                Choose the default layout and page format used for new tailored CVs and PDF exports.
              </p>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="settings-default-layout">Default CV layout</label>
                <Select
                  id="settings-default-layout"
                  value={draft.defaultLayoutId}
                  onValueChange={(value) => {
                    setDraft((prev) => ({ ...prev, defaultLayoutId: value }));
                    setDirty(true);
                  }}
                  options={layoutOptions}
                />
              </div>

              <div className="field">
                <label htmlFor="settings-page-size">Default PDF page size</label>
                <Select
                  id="settings-page-size"
                  value={draft.pageSize}
                  onValueChange={(value) => {
                    setDraft((prev) => ({
                      ...prev,
                      pageSize: value as PageSize,
                    }));
                    setDirty(true);
                  }}
                  options={DEFAULT_PAGE_SIZE_OPTIONS}
                />
              </div>
            </div>
          </section>

          {/* App Updates */}
          <section className="surface-card section-stack" aria-labelledby="app-updates-heading">
            <div className="row-between" style={{ alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
              <div>
                <div className="row-inline" style={{ flexWrap: "wrap" }}>
                  <IconArrowUpCircle size={16} />
                  <h2 id="app-updates-heading">App Updates</h2>
                  {updater?.versionInfo?.currentVersion && (
                    <span className="auth-method-pill">
                      v{updater.versionInfo.currentVersion}
                    </span>
                  )}
                  {updater?.versionInfo && (
                    <span
                      className={`auth-method-pill ${
                        updater.versionInfo.nativeUpdaterConfigured ? "connected" : ""
                      }`}
                    >
                      {updater.versionInfo.nativeUpdaterConfigured && (
                        <span className="auth-status-dot" />
                      )}
                      {updater.versionInfo.nativeUpdaterConfigured
                        ? "Signed auto-updates"
                        : "GitHub Releases"}
                    </span>
                  )}
                </div>
                <p className="text-muted" style={{ marginTop: 4 }}>
                  Stay current with the latest Paperpuff improvements and bug fixes.
                </p>
              </div>

              {updater && (
                <button
                  type="button"
                  id="settings-check-updates-btn"
                  className="btn btn-sm"
                  disabled={updater.checking || updater.installing}
                  onClick={() => {
                    void updater.checkForUpdates({ manual: true });
                  }}
                >
                  <IconRefresh size={13} />
                  {updater.checking ? "Checking…" : "Check for updates"}
                </button>
              )}
            </div>

            {updater?.restartReady && (
              <div className="notice notice-success" role="status">
                <div className="row-between" style={{ gap: 10, flexWrap: "wrap" }}>
                  <div className="row-inline">
                    <IconCheckCircle size={15} />
                    <strong>
                      Paperpuff{" "}
                      {updater.checkResult?.latestVersion
                        ? `v${updater.checkResult.latestVersion}`
                        : "update"}{" "}
                      installed and ready.
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      void updater.restartNow();
                    }}
                  >
                    <IconRefresh size={13} />
                    Restart now
                  </button>
                </div>
              </div>
            )}

            {updater && !updater.restartReady && updater.updateAvailable && updater.checkResult && (
              <div className="notice update-settings-notice" role="status">
                <div className="row-between" style={{ gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <strong>
                      Paperpuff v{updater.checkResult.latestVersion} is available
                    </strong>
                    <div className="field-hint">
                      {updater.checkResult.canAutoInstall
                        ? "Signed in-app update ready to download and install."
                        : updater.checkResult.matchedAsset
                          ? `Official installer ready (${updater.checkResult.matchedAsset.fileName}).`
                          : "Available on GitHub Releases."}
                    </div>
                  </div>
                  <div className="row-inline">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={updater.openModal}
                    >
                      What&apos;s new
                    </button>
                    {updater.checkResult.canAutoInstall ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={updater.installing}
                        onClick={() => {
                          void updater.installUpdate();
                        }}
                      >
                        <IconDownload size={13} />
                        {updater.installing ? "Updating…" : "Install & update"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          void updater.openUpdateLink("installer");
                        }}
                      >
                        <IconExternalLink size={13} />
                        Download update
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {updater &&
              !updater.restartReady &&
              updater.checkResult?.status === "upToDate" && (
                <div className="notice notice-success" role="status">
                  <div className="row-between" style={{ gap: 10, flexWrap: "wrap" }}>
                    <div className="row-inline">
                      <IconCheckCircle size={15} />
                      <span>
                        You are running the latest version (v{updater.checkResult.currentVersion}).
                        {formatCheckedTime(updater.checkResult.checkedAt) && (
                          <> Last checked at {formatCheckedTime(updater.checkResult.checkedAt)}.</>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        void updater.openUpdateLink("releasePage");
                      }}
                    >
                      <IconExternalLink size={13} />
                      Release notes
                    </button>
                  </div>
                </div>
              )}

            {updater && updater.checkResult?.status === "error" && (
              <div className="notice notice-warning" role="status">
                <span>
                  {updater.checkResult.message ??
                    "Could not check for updates right now."}
                </span>
                <div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      void updater.openUpdateLink("releasePage");
                    }}
                  >
                    <IconExternalLink size={13} />
                    Open GitHub Releases
                  </button>
                </div>
              </div>
            )}

            <div className="field">
              <label className="checkbox-row" htmlFor="settings-auto-check-updates">
                <input
                  id="settings-auto-check-updates"
                  type="checkbox"
                  checked={draft.autoCheckUpdates !== false}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      autoCheckUpdates: e.target.checked,
                    }));
                    setDirty(true);
                  }}
                />
                <span>Automatically check for updates on startup</span>
              </label>
              <span className="field-hint">
                {updater?.versionInfo?.nativeUpdaterConfigured
                  ? "Checks GitHub Releases for signed in-app updates when Paperpuff launches. Turn off for strictly zero-network startup."
                  : "Checks the public GitHub Releases API once when Paperpuff launches. Turn off for strictly zero-network startup."}
              </span>
            </div>

            {settings.skippedUpdateVersion && updater && (
              <div className="row-between" style={{ gap: 10, flexWrap: "wrap" }}>
                <span className="field-hint">
                  Startup notifications are paused for skipped version{" "}
                  <strong>v{settings.skippedUpdateVersion}</strong>.
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    void updater.clearSkippedVersion();
                  }}
                >
                  Clear skipped version
                </button>
              </div>
            )}
          </section>

          {/* Local Storage & Security Status */}
          <section className="surface-card-subtle section-stack" aria-labelledby="security-heading">
            <div className="row-inline">
              <IconShield size={16} />
              <h2 id="security-heading">Device Privacy & Security</h2>
            </div>

            {securityStatus ? (
              <>
                <p style={{ color: "var(--text-secondary)" }}>{securityStatus.note}</p>
                <div className="form-grid-2">
                  <div>
                    <div className="text-muted">Credential Store</div>
                    <div style={{ fontWeight: 550 }}>
                      {securityStatus.credentialStoreName}{" "}
                      ({securityStatus.credentialStoreAvailable ? "Available" : "Unavailable"})
                    </div>
                  </div>
                  <div>
                    <div className="text-muted">At-Rest Encryption</div>
                    <div style={{ fontWeight: 550 }}>
                      {securityStatus.dataEncryptedAtRest
                        ? "AES-256-GCM Active"
                        : "Owner-only file permissions (0600)"}
                    </div>
                  </div>
                </div>
                <div>
                  <div className="text-muted">Local Database Path</div>
                  <div className="mono" style={{ wordBreak: "break-all" }}>
                    {securityStatus.storagePath}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-muted">Checking local security status…</p>
            )}
          </section>
        </div>
      </div>

      {/* First-time Plan Usage Confirmation Modal (follows OpenAI SIWC UI/UX guidelines) */}
      <Modal
        open={Boolean(welcomeProvider?.oauth)}
        title={`You're using your ${
          welcomeProvider?.oauth?.authMethodLabel.replace(" Account", "") ?? "ChatGPT"
        } plan`}
        onClose={() => setWelcomeProvider(null)}
        footer={
          <>
            {welcomeProvider?.oauth?.manageUsageUrl && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (welcomeProvider) {
                    onOpenOAuthManageUsage(welcomeProvider.id);
                  }
                }}
              >
                <IconExternalLink size={14} />
                Manage usage
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setWelcomeProvider(null)}
            >
              Got it
            </button>
          </>
        }
      >
        <div className="section-stack">
          <p style={{ color: "var(--text-secondary)", lineHeight: 1.6 }}>
            Eligible AI requests in Paperpuff now use your{" "}
            <strong>
              {welcomeProvider?.oauth?.authMethodLabel.replace(" Account", "") ?? "ChatGPT"} plan
            </strong>
            . Paperpuff never sees your conversations or memories, and your tokens stay encrypted in{" "}
            {securityStatus?.credentialStoreName ?? "your OS credential store"}.
          </p>
          <p className="field-hint">
            You can review usage, adjust limits, or disconnect Paperpuff anytime in ChatGPT
            settings, or switch back to API Key mode in Settings.
          </p>
        </div>
      </Modal>
    </>
  );
}
