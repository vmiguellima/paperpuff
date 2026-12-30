import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  IconCheckCircle,
  IconExternalLink,
  IconGlobe,
  IconPlus,
  IconShield,
  ProviderBrandIcon,
} from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { Select } from "../../components/Select";
import { api, formatApiError } from "../../services/api";
import {
  getEffectiveAuthMethod,
  hasProfileEntries,
  isProviderConfigured,
  type ApiKeyStatus,
  type ApplicationRecord,
  type GeneralCvRecord,
  type JobPosting,
  type JobSkillRequirement,
  type OAuthAccountStatus,
  type ProfileRecord,
  type ProviderConfig,
  type ProviderMetadata,
  type UserProfile,
} from "../../types/domain";
import {
  findLanguagePreset,
  getDisplayLanguageName,
  hasCustomLabels,
} from "../cv/cvLanguages";
import {
  analyzeJobSkills,
  mergeConfirmedSkillsIntoProfile,
  SKILL_PROFICIENCY_NONE,
} from "./skillCheckIn";
import {
  buildConfirmedSkillDrafts,
  SkillCheckInStep,
  type CheckInItemState,
} from "./SkillCheckInStep";

interface TailorModalProps {
  open: boolean;
  profile: UserProfile;
  profiles?: ProfileRecord[];
  savedGeneralCvs?: GeneralCvRecord[];
  activeProviderId: string;
  defaultLayoutId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  profileReady: boolean;
  onClose: () => void;
  onSaveProfile: (
    next: UserProfile,
    customMessage?: string,
    targetRecord?: ProfileRecord | null
  ) => Promise<void>;
  onGoToProfile: (languageCode?: string) => void;
  onAddProfileLanguage?: () => void;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onCreated: (record: ApplicationRecord) => void;
}

type TailorStep = "input" | "checkin" | "review";

export function TailorModal({
  open,
  profile,
  profiles = [],
  savedGeneralCvs = [],
  activeProviderId,
  defaultLayoutId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  profileReady,
  onClose,
  onSaveProfile,
  onGoToProfile,
  onAddProfileLanguage,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onCreated,
}: TailorModalProps) {
  const [step, setStep] = useState<TailorStep>("input");
  const [jobUrl, setJobUrl] = useState("");
  const [pageTitle, setPageTitle] = useState("");
  const [rawText, setRawText] = useState("");
  const [showManualText, setShowManualText] = useState(false);
  const [providerId, setProviderId] = useState(activeProviderId);
  const [selectedLanguageCode, setSelectedLanguageCode] = useState("en");
  const [jobDraft, setJobDraft] = useState<JobPosting | null>(null);

  // Skill Check-In state
  const [matchedJobSkills, setMatchedJobSkills] = useState<JobSkillRequirement[]>([]);
  const [checkInItems, setCheckInItems] = useState<CheckInItemState[]>([]);
  const [checkInIndex, setCheckInIndex] = useState(0);
  const [checkInViewMode, setCheckInViewMode] = useState<"deck" | "summary">("deck");
  const [savedSkillsInSession, setSavedSkillsInSession] = useState<string[]>([]);

  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const primaryProfileRecord = useMemo(
    () => profiles.find((p) => p.isPrimary) ?? profiles[0] ?? null,
    [profiles]
  );

  useEffect(() => {
    if (open) {
      setProviderId(activeProviderId);
      setSelectedLanguageCode(
        primaryProfileRecord?.languageCode?.toLowerCase() ?? "en"
      );
    }
  }, [open, activeProviderId, primaryProfileRecord]);

  const selectedProfileRecord = useMemo(
    () =>
      profiles.find(
        (p) => p.languageCode.toLowerCase() === selectedLanguageCode.toLowerCase()
      ) ?? primaryProfileRecord,
    [profiles, selectedLanguageCode, primaryProfileRecord]
  );

  const activeProfile = selectedProfileRecord?.profile ?? profile;
  const activeProfileReady =
    profiles.length > 0 ? hasProfileEntries(activeProfile) : profileReady;

  const activeLanguageName =
    selectedProfileRecord?.languageName ??
    getDisplayLanguageName(selectedLanguageCode);

  const matchedGeneralCv = useMemo(
    () =>
      savedGeneralCvs.find(
        (g) => g.languageCode.toLowerCase() === selectedLanguageCode.toLowerCase()
      ) ?? null,
    [savedGeneralCvs, selectedLanguageCode]
  );

  const resolvedHeaderLabels = useMemo(() => {
    if (matchedGeneralCv?.document.labels) {
      return matchedGeneralCv.document.labels;
    }
    return findLanguagePreset(selectedLanguageCode)?.labels ?? null;
  }, [matchedGeneralCv, selectedLanguageCode]);

  const hasSavedGeneralHeaders = Boolean(
    matchedGeneralCv?.document.labels &&
      hasCustomLabels(matchedGeneralCv.document.labels, selectedLanguageCode)
  );

  const languageOptions = useMemo(() => {
    if (profiles.length === 0) {
      return [
        {
          value: "en",
          label: "English",
          description: "Primary profile",
        },
      ];
    }
    return profiles.map((rec) => {
      const code = rec.languageCode.toLowerCase();
      const gen = savedGeneralCvs.find(
        (g) => g.languageCode.toLowerCase() === code
      );
      const customHeaders = Boolean(
        gen?.document.labels && hasCustomLabels(gen.document.labels, code)
      );
      const emptyTag = !hasProfileEntries(rec.profile) ? " · Empty" : "";
      const roleTag = rec.isPrimary ? "Primary profile" : "Saved profile";
      const headerTag = customHeaders
        ? " · Custom General CV headers"
        : gen?.document.labels
          ? " · Saved General CV headers"
          : "";
      return {
        value: code,
        label: rec.languageName,
        description: `${roleTag}${headerTag}${emptyTag}`,
      };
    });
  }, [profiles, savedGeneralCvs]);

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

  const confirmedCount = useMemo(
    () => checkInItems.filter((item) => item.decision === "yes").length,
    [checkInItems]
  );
  const hasCheckInStep = checkInItems.length > 0;

  const resetAndClose = () => {
    setStep("input");
    setJobUrl("");
    setPageTitle("");
    setRawText("");
    setShowManualText(false);
    setJobDraft(null);
    setMatchedJobSkills([]);
    setCheckInItems([]);
    setCheckInIndex(0);
    setCheckInViewMode("deck");
    setSavedSkillsInSession([]);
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
      setSavedSkillsInSession([]);

      const gapAnalysis = analyzeJobSkills(extracted, activeProfile);
      setMatchedJobSkills(gapAnalysis.matchedSkills);

      if (gapAnalysis.missingSkills.length > 0) {
        setCheckInItems(
          gapAnalysis.missingSkills.map((candidate) => ({
            candidate,
            decision: "pending",
            category: candidate.skill.category,
            proficiency: SKILL_PROFICIENCY_NONE,
          }))
        );
        setCheckInIndex(0);
        setCheckInViewMode("deck");
        setStep("checkin");
      } else {
        setCheckInItems([]);
        setStep("review");
      }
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

  const handleUpdateCheckInItem = useCallback(
    (id: string, patch: Partial<Omit<CheckInItemState, "candidate">>) => {
      setCheckInItems((prev) =>
        prev.map((item) => (item.candidate.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleCheckInDecide = useCallback(
    (id: string, decision: "yes" | "no") => {
      setCheckInItems((prev) => {
        const next = prev.map((item) =>
          item.candidate.id === id ? { ...item, decision } : item
        );

        const decidedIdx = next.findIndex((item) => item.candidate.id === id);
        if (checkInViewMode === "deck") {
          const nextAfter = next.findIndex(
            (item, idx) => idx > decidedIdx && item.decision === "pending"
          );
          if (nextAfter !== -1) {
            setCheckInIndex(nextAfter);
          } else {
            const anyPending = next.findIndex((item) => item.decision === "pending");
            if (anyPending !== -1) {
              setCheckInIndex(anyPending);
            } else {
              setCheckInViewMode("summary");
            }
          }
        }
        return next;
      });
    },
    [checkInViewMode]
  );

  const handleContinueFromCheckIn = async () => {
    setError(null);
    const confirmedDrafts = buildConfirmedSkillDrafts(checkInItems);
    const { nextProfile, addedSkills } = mergeConfirmedSkillsIntoProfile(
      activeProfile,
      confirmedDrafts
    );

    if (addedSkills.length > 0) {
      const targetLabel =
        profiles.length > 1 ? `${activeLanguageName} Profile` : "Profile";
      setBusyLabel(
        `Saving ${addedSkills.length} ${addedSkills.length === 1 ? "skill" : "skills"} to ${targetLabel}…`
      );
      try {
        const toastMsg =
          addedSkills.length === 1
            ? `Added "${addedSkills[0].name}" to your ${targetLabel}.`
            : `Added ${addedSkills.length} skills to your ${targetLabel}.`;
        await onSaveProfile(nextProfile, toastMsg, selectedProfileRecord);
        setSavedSkillsInSession((prev) => [
          ...prev,
          ...addedSkills
            .map((s) => s.name)
            .filter((name) => !prev.includes(name)),
        ]);
      } catch (err) {
        setError(formatApiError(err));
        setBusyLabel(null);
        return;
      } finally {
        setBusyLabel(null);
      }
    }

    setStep("review");
  };

  const handleTailor = async () => {
    if (!jobDraft) return;
    setError(null);
    setBusyLabel(
      profiles.length > 1
        ? `Tailoring ${activeLanguageName} CV from your saved profile…`
        : "Tailoring CV from your saved profile…"
    );
    try {
      const created = await api.createTailoredApplication(
        jobDraft,
        defaultLayoutId,
        providerId,
        selectedLanguageCode,
        resolvedHeaderLabels
      );
      resetAndClose();
      onCreated(created);
    } catch (err) {
      setError(formatApiError(err));
    } finally {
      setBusyLabel(null);
    }
  };

  const modalTitle =
    step === "input"
      ? "New Tailored Application"
      : step === "checkin"
        ? "Quick Skill Check-In"
        : "Review Vacancy & Tailor CV";

  const renderFooter = () => {
    if (step === "input") {
      return (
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
            disabled={Boolean(busyLabel) || !activeProfileReady || needsKey}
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
      );
    }

    if (step === "checkin") {
      return (
        <div className="skill-checkin-footer-bar">
          <span className="skill-checkin-footer-note">
            <IconShield size={14} />
            <span>
              Only skills you explicitly confirm are saved to your{" "}
              {profiles.length > 1 ? `${activeLanguageName} ` : ""}Profile.
            </span>
          </span>
          <div className="row-inline" style={{ gap: 8 }}>
            {checkInViewMode === "deck" ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (checkInIndex > 0) {
                      setCheckInIndex((idx) => idx - 1);
                    } else {
                      setStep("input");
                    }
                  }}
                  disabled={Boolean(busyLabel)}
                >
                  {checkInIndex > 0 ? "← Previous" : "Back"}
                </button>
                {confirmedCount > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setCheckInViewMode("summary")}
                    disabled={Boolean(busyLabel)}
                  >
                    Review {confirmedCount} confirmed →
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setStep("review")}
                    disabled={Boolean(busyLabel)}
                  >
                    Skip check-in →
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setCheckInIndex(0);
                    setCheckInViewMode("deck");
                  }}
                  disabled={Boolean(busyLabel)}
                >
                  Review skills
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleContinueFromCheckIn}
                  disabled={Boolean(busyLabel)}
                >
                  {busyLabel ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      {busyLabel}
                    </>
                  ) : confirmedCount > 0 ? (
                    `Save ${confirmedCount} ${confirmedCount === 1 ? "skill" : "skills"} & Continue →`
                  ) : (
                    "Continue to Review →"
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      );
    }

    return (
      <>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (hasCheckInStep) {
              setCheckInViewMode("summary");
              setStep("checkin");
            } else {
              setStep("input");
            }
          }}
          disabled={Boolean(busyLabel)}
        >
          Back
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleTailor}
          disabled={
            Boolean(busyLabel) || !jobDraft?.title.trim() || !activeProfileReady
          }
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
    );
  };

  return (
    <Modal
      open={open}
      title={modalTitle}
      size={step === "input" ? "default" : "lg"}
      onClose={resetAndClose}
      footer={renderFooter()}
    >
      {hasCheckInStep && step !== "input" && (
        <div className="import-stepper" aria-label="Application tailoring steps">
          <div className="import-step done">
            <span className="import-step-num" aria-hidden="true">✓</span>
            <span>Scan Vacancy</span>
          </div>
          <div className="import-step-line" aria-hidden="true" />
          <div className={`import-step ${step === "checkin" ? "active" : "done"}`}>
            <span className="import-step-num" aria-hidden="true">
              {step === "review" ? "✓" : "2"}
            </span>
            <span>Skill Check-In</span>
          </div>
          <div className="import-step-line" aria-hidden="true" />
          <div className={`import-step ${step === "review" ? "active" : ""}`}>
            <span className="import-step-num" aria-hidden="true">3</span>
            <span>Review &amp; Tailor</span>
          </div>
        </div>
      )}

      {!activeProfileReady && (
        <div className="notice notice-warning" role="alert">
          <strong>
            {profiles.length > 1
              ? `Your ${activeLanguageName} profile is still empty.`
              : "Your profile is still empty."}
          </strong>
          <span>
            {profiles.length > 1
              ? `Add your experience, education, skills, or languages in your ${activeLanguageName} Profile first, or choose another language below.`
              : "Add your experience, education, skills, or languages first so Paperpuff has verified facts to build your CV."}
          </span>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginTop: 6 }}
              onClick={() => {
                resetAndClose();
                onGoToProfile(selectedLanguageCode);
              }}
            >
              Open {profiles.length > 1 ? `${activeLanguageName} ` : ""}Profile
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
            <div className="row-between">
              <label htmlFor="tailor-language-select">CV language</label>
              {onAddProfileLanguage && (
                <button
                  type="button"
                  id="tailor-add-language-btn"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    resetAndClose();
                    onAddProfileLanguage();
                  }}
                >
                  <IconPlus size={12} />
                  Add language in Profile
                </button>
              )}
            </div>
            <Select
              id="tailor-language-select"
              value={selectedLanguageCode}
              onValueChange={setSelectedLanguageCode}
              options={languageOptions}
            />
            <span className="field-hint">
              {hasSavedGeneralHeaders
                ? `Loads your ${activeLanguageName} profile and applies your saved General CV headers.`
                : `Loads your ${activeLanguageName} profile with ${activeLanguageName} section headers.`}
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
      ) : step === "checkin" && jobDraft ? (
        <SkillCheckInStep
          company={jobDraft.company}
          matchedSkills={matchedJobSkills}
          items={checkInItems}
          activeIndex={checkInIndex}
          viewMode={checkInViewMode}
          onActiveIndexChange={setCheckInIndex}
          onViewModeChange={setCheckInViewMode}
          onUpdateItem={handleUpdateCheckInItem}
          onDecide={handleCheckInDecide}
        />
      ) : (
        jobDraft && (
          <div className="section-stack">
            {savedSkillsInSession.length > 0 && (
              <div className="notice notice-success">
                <div className="row-inline" style={{ gap: 7 }}>
                  <IconCheckCircle size={15} />
                  <strong>
                    Saved {savedSkillsInSession.length}{" "}
                    {savedSkillsInSession.length === 1 ? "skill" : "skills"} to your{" "}
                    {profiles.length > 1 ? `${activeLanguageName} ` : ""}Profile
                  </strong>
                </div>
                <span>
                  {savedSkillsInSession.join(", ")} - now verified in your Profile and ready to be grounded in this tailored CV.
                </span>
              </div>
            )}

            <div className="tailor-lang-summary-bar">
              <div className="tailor-lang-summary-lead">
                <IconGlobe size={14} />
                <span>
                  <strong>CV language:</strong> {activeLanguageName}
                  {hasSavedGeneralHeaders ? " · Saved General CV headers" : ""}
                </span>
              </div>
              {languageOptions.length > 1 && (
                <div style={{ minWidth: 190 }}>
                  <Select
                    id="review-tailor-language-select"
                    size="sm"
                    ariaLabel="Target CV language"
                    value={selectedLanguageCode}
                    onValueChange={setSelectedLanguageCode}
                    options={languageOptions}
                  />
                </div>
              )}
            </div>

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
