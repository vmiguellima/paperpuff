import { useEffect, useState, type FormEvent } from "react";
import { IconExternalLink, ProviderBrandIcon } from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { api, formatApiError } from "../../services/api";
import {
  getEffectiveAuthMethod,
  isProviderConfigured,
  type ApiKeyStatus,
  type ApplicationRecord,
  type JobPosting,
  type OAuthAccountStatus,
  type ProviderConfig,
  type ProviderMetadata,
} from "../../types/domain";

interface TailorModalProps {
  open: boolean;
  activeProviderId: string;
  defaultLayoutId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  profileReady: boolean;
  onClose: () => void;
  onGoToProfile: () => void;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onCreated: (record: ApplicationRecord) => void;
}

export function TailorModal({
  open,
  activeProviderId,
  defaultLayoutId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  profileReady,
  onClose,
  onGoToProfile,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onCreated,
}: TailorModalProps) {
  const [step, setStep] = useState<"input" | "review">("input");
  const [jobUrl, setJobUrl] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [showManualText, setShowManualText] = useState(false);
  const [providerId, setProviderId] = useState(activeProviderId);
  const [jobDraft, setJobDraft] = useState<JobPosting | null>(null);

  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setProviderId(activeProviderId);
    }
  }, [open, activeProviderId]);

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
  const needsKey = !providerReady;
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
        ? "Zero network · runs locally"
        : isOAuthActive && p.oauth
          ? `${p.oauth.connectedBadgeLabel} · ${pCfg?.model || p.defaultModel}`
          : pCfg?.model || p.defaultModel,
    };
  });

  const resetAndClose = () => {
    setStep("input");
    setJobUrl("");
    setPageTitle("");
    setRawText("");
    setShowManualText(false);
    setJobDraft(null);
    setError(null);
    setBusyLabel(null);
    onClose();
  };

  const handleFetchAndExtract = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUrl = jobUrl.trim();
    let effectiveText = rawText.trim();
    let effectiveTitle = pageTitle.trim();
    let effectiveUrl = trimmedUrl;

    if (!trimmedUrl && effectiveText.length < 20) {
      setError("Enter a job vacancy URL or paste the job description.");
      return;
    }

    try {
      if (trimmedUrl && effectiveText.length < 20) {
        setBusyLabel("Fetching job posting…");
        const scraped = await api.scrapeJobUrl(trimmedUrl);
        effectiveUrl = scraped.finalUrl || scraped.url;
        effectiveTitle = scraped.pageTitle;
        effectiveText = scraped.extractedText;
        setPageTitle(effectiveTitle);
        setRawText(effectiveText);
      }

      setBusyLabel("Analyzing vacancy details…");
      const extracted = await api.extractJobDetails(
        effectiveUrl,
        effectiveTitle,
        effectiveText,
        providerId
      );
      setJobDraft(extracted);
      setStep("review");
    } catch (err) {
      const msg = formatApiError(err);
      setError(msg);
      if (trimmedUrl && !rawText.trim()) {
        setShowManualText(true);
      }
    } finally {
      setBusyLabel(null);
    }
  };

  const handleTailor = async () => {
    if (!jobDraft) return;
    setError(null);
    setBusyLabel("Tailoring CV from your saved profile…");
    try {
      const created = await api.createTailoredApplication(
        jobDraft,
        defaultLayoutId,
        providerId
      );
      resetAndClose();
      onCreated(created);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusyLabel(null);
    }
  };

  return (
    <Modal
      open={open}
      title={step === "input" ? "New Tailored Application" : "Review Vacancy & Tailor CV"}
      onClose={resetAndClose}
      footer={
        step === "input" ? (
          <>
            <button
              type="button"
              className="btn"
              onClick={resetAndClose}
              disabled={Boolean(busyLabel)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="tailor-step-1-form"
              className="btn btn-primary"
              disabled={Boolean(busyLabel) || !profileReady || needsKey}
            >
              {busyLabel ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  {busyLabel}
                </>
              ) : (
                "Continue"
              )}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setStep("input")}
              disabled={Boolean(busyLabel)}
            >
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleTailor}
              disabled={Boolean(busyLabel) || !jobDraft?.title.trim()}
            >
              {busyLabel ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  {busyLabel}
                </>
              ) : (
                "Generate tailored CV"
              )}
            </button>
          </>
        )
      }
    >
      {!profileReady && (
        <div className="notice notice-warning" role="alert">
          <strong>Your profile is still empty.</strong>
          <span>
            Add your experience, education, skills, or languages first so Paperpuff has verified facts to build your CV.
          </span>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginTop: 6 }}
              onClick={() => {
                resetAndClose();
                onGoToProfile();
              }}
            >
              Open Profile
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {step === "input" ? (
        <form
          id="tailor-step-1-form"
          className="section-stack"
          onSubmit={handleFetchAndExtract}
        >
          <div className="field">
            <label htmlFor="job-url-input">Job vacancy URL</label>
            <input
              id="job-url-input"
              className="input"
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://company.com/careers/senior-engineer"
              autoFocus
            />
            <span className="field-hint">
              Paperpuff fetches the public job page directly from this device.
            </span>
          </div>

          <div className="field">
            <label htmlFor="tailor-provider-select">AI provider</label>
            <Select
              id="tailor-provider-select"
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
            {needsKey && (
              <div className="notice notice-warning" style={{ marginTop: 6 }}>
                <span>
                  {selectedProvider?.oauth ? (
                    <>
                      <strong>{selectedProvider.name}</strong> isn&apos;t connected yet. Sign in
                      with your {selectedProvider.oauth.authMethodLabel} or add an API key in
                      Settings, or switch to the Built-in Offline Matcher.
                    </>
                  ) : (
                    <>
                      No API key is saved in your OS credential store for{" "}
                      <strong>{selectedProvider?.name}</strong>. Add one in Settings, or switch to
                      the Built-in Offline Matcher.
                    </>
                  )}
                </span>
                <div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ marginTop: 6 }}
                    onClick={() => {
                      resetAndClose();
                      onGoToSettings();
                    }}
                  >
                    Configure in Settings
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowManualText((v) => !v)}
              style={{ paddingLeft: 0 }}
            >
              {showManualText
                ? "Hide pasted description"
                : "Site requires login or blocks fetching? Paste job description"}
            </button>
            {showManualText && (
              <div className="field" style={{ marginTop: 8 }}>
                <label htmlFor="manual-job-text">Job description text</label>
                <textarea
                  id="manual-job-text"
                  className="textarea"
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste the job title, responsibilities, and requirements here..."
                />
              </div>
            )}
          </div>

          <div className="notice">
            <strong>Strict factual grounding:</strong> Paperpuff never invents qualifications, employers, skills, or dates. Unmatched job requirements are flagged separately for your review.
          </div>
        </form>
      ) : (
        jobDraft && (
          <div className="section-stack">
            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="review-job-title">Job title</label>
                <input
                  id="review-job-title"
                  className="input"
                  value={jobDraft.title}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, title: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="review-job-company">Company</label>
                <input
                  id="review-job-company"
                  className="input"
                  value={jobDraft.company}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, company: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="review-job-location">Location</label>
                <input
                  id="review-job-location"
                  className="input"
                  value={jobDraft.location}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, location: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="review-job-type">Employment type</label>
                <input
                  id="review-job-type"
                  className="input"
                  value={jobDraft.employmentType}
                  onChange={(e) =>
                    setJobDraft({ ...jobDraft, employmentType: e.target.value })
                  }
                  placeholder="Full-time, Contract, etc."
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="review-job-desc">Role summary</label>
              <textarea
                id="review-job-desc"
                className="textarea"
                rows={3}
                value={jobDraft.description}
                onChange={(e) =>
                  setJobDraft({ ...jobDraft, description: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="review-job-reqs">
                Key requirements (one per line)
              </label>
              <textarea
                id="review-job-reqs"
                className="textarea"
                rows={4}
                value={jobDraft.requirements.join("\n")}
                onChange={(e) =>
                  setJobDraft({
                    ...jobDraft,
                    requirements: e.target.value
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>
          </div>
        )
      )}
    </Modal>
  );
}
