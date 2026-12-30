export type ApplicationStatus =
  | "draft"
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected"
  | "withdrawn";

export type PageSize = "a4" | "letter";

export interface ContactInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | null;
  current: boolean;
  summary: string;
  highlights: string[];
  technologies: string[];
}

export interface EducationItem {
  id: string;
  degree: string;
  fieldOfStudy: string;
  institution: string;
  location: string;
  startDate: string;
  endDate: string | null;
  honors: string;
  highlights: string[];
}

export interface SkillItem {
  id: string;
  name: string;
  category: string;
  proficiency: string | null;
}

export interface LanguageItem {
  id: string;
  name: string;
  proficiency: string;
}

export interface CustomSectionItem {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  url: string;
  startDate: string;
  endDate: string | null;
  current: boolean;
  summary: string;
  highlights: string[];
  technologies: string[];
}

export interface CustomSection {
  id: string;
  title: string;
  items: CustomSectionItem[];
}

export interface UserProfile {
  contact: ContactInfo;
  summary: string;
  experiences: ExperienceItem[];
  education: EducationItem[];
  skills: SkillItem[];
  languages: LanguageItem[];
  customSections?: CustomSection[];
  updatedAt: string;
}

export interface ScrapedJobPage {
  url: string;
  finalUrl: string;
  pageTitle: string;
  extractedText: string;
  fetchedAt: string;
}

export type JobSkillPriority = "core" | "preferred";

export interface JobSkillRequirement {
  name: string;
  category: string;
  priority: JobSkillPriority;
  context: string;
}

export interface JobPosting {
  url: string;
  title: string;
  company: string;
  location: string;
  employmentType: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  requiredSkills?: JobSkillRequirement[];
  fetchedAt: string;
}

export interface TailoredExperience {
  sourceId: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string | null;
  current: boolean;
  highlights: string[];
  included: boolean;
}

export interface TailoredEducation {
  sourceId: string;
  degree: string;
  fieldOfStudy: string;
  institution: string;
  location: string;
  startDate: string;
  endDate: string | null;
  honors: string;
  highlights: string[];
  included: boolean;
}

export interface TailoredSkill {
  sourceId: string;
  name: string;
  category: string;
  included: boolean;
}

export interface TailoredLanguage {
  sourceId: string;
  name: string;
  proficiency: string;
  included: boolean;
}

export interface TailoredCustomSectionItem {
  sourceId: string;
  title: string;
  subtitle: string;
  location: string;
  url: string;
  startDate: string;
  endDate: string | null;
  current: boolean;
  highlights: string[];
  included: boolean;
}

export interface TailoredCustomSection {
  sourceId: string;
  title: string;
  items: TailoredCustomSectionItem[];
  included: boolean;
}

export interface GroundingReport {
  matchedStrengths: string[];
  missingRequirements: string[];
  integrityNotes: string[];
  verifiedSourceCount: number;
}

export interface CvLabels {
  profile: string;
  experience: string;
  education: string;
  skills: string;
  languages: string;
  contact: string;
  present: string;
  coreSkills: string;
}

export interface CvDocument {
  contact: ContactInfo;
  targetRole: string;
  summary: string;
  experiences: TailoredExperience[];
  education: TailoredEducation[];
  skills: TailoredSkill[];
  languages: TailoredLanguage[];
  customSections?: TailoredCustomSection[];
  language?: string | null;
  labels?: CvLabels | null;
}

export interface ProfileRecord {
  id: string;
  languageCode: string;
  languageName: string;
  isPrimary: boolean;
  profile: UserProfile;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileRecordInput {
  id: string | null;
  languageCode: string;
  languageName: string;
  isPrimary: boolean;
  profile: UserProfile;
}

export interface TranslatedProfileResult {
  profile: UserProfile;
  suggestedLabels?: CvLabels | null;
  providerUsed: string;
}

export interface GeneralCvRecord {
  id: string;
  languageCode: string;
  languageName: string;
  isPrimary: boolean;
  document: CvDocument;
  layoutId: string;
  pageSize: PageSize;
  contentCustomized?: boolean;
  profileUpdatedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GeneralCvInput {
  id: string | null;
  languageCode: string;
  languageName: string;
  isPrimary: boolean;
  document: CvDocument;
  layoutId: string;
  pageSize: PageSize;
  contentCustomized?: boolean;
  profileUpdatedAt?: string | null;
}

export interface TranslatedCvResult {
  document: CvDocument;
  providerUsed: string;
}

export interface TranslationProgressEvent {
  stage: string;
  message: string;
  detail?: string | null;
  percent: number;
  completedSections: string[];
}

export interface CvLayoutMeta {
  id: string;
  name: string;
  description: string;
  pageSize: string;
  isCustom?: boolean;
}

export type TemplateStructure = "single-column" | "two-column-sidebar";
export type SidebarPosition = "left" | "right";
export type HeaderStyle = "left-aligned" | "centered" | "accent-banner" | "split";
export type SectionHeadingStyle =
  | "uppercase-rule"
  | "left-accent-bar"
  | "subtle-fill"
  | "minimal-underline";
export type FontFamilyChoice = "sans" | "serif" | "editorial";
export type DensityPreset = "compact" | "balanced" | "spacious";
export type SkillsDisplayStyle = "grouped-inline" | "pills" | "stacked";
export type BulletMarkerStyle = "disc" | "dash" | "square";
export type ParagraphAlignment = "left" | "center" | "right" | "justify";
export type CvSectionKey =
  | "summary"
  | "experience"
  | "custom-sections"
  | "education"
  | "skills"
  | "languages";

export interface TemplatePalette {
  accent: string;
  inkPrimary: string;
  inkBody: string;
  inkMuted: string;
  ruleColor: string;
  surfaceTint: string;
  bannerText: string;
}

export interface TemplateTypography {
  fontFamily: FontFamilyChoice;
  nameSizePt: number;
  bodySizePt: number;
  lineHeight: number;
  paragraphAlignment?: ParagraphAlignment;
}

export interface TemplateSpacing {
  density: DensityPreset;
  pageMarginMm: number;
  sectionGapMm: number;
}

export interface CvTemplateStyle {
  structure: TemplateStructure;
  sidebarPosition: SidebarPosition;
  headerStyle: HeaderStyle;
  sectionHeadingStyle: SectionHeadingStyle;
  skillsStyle: SkillsDisplayStyle;
  bulletStyle: BulletMarkerStyle;
  palette: TemplatePalette;
  typography: TemplateTypography;
  spacing: TemplateSpacing;
  sectionOrder: CvSectionKey[];
}

export interface CustomCvTemplate {
  id: string;
  name: string;
  description: string;
  style: CvTemplateStyle;
  createdWithAi: boolean;
  aiPromptSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomCvTemplateInput {
  id: string | null;
  name: string;
  description: string;
  style: CvTemplateStyle;
  createdWithAi: boolean;
  aiPromptSummary: string | null;
}

export interface GeneratedTemplatePreview {
  template: CustomCvTemplate;
  providerUsed: string;
  adjustments: string[];
}

export interface ApplicationRecord {
  id: string;
  job: JobPosting;
  tailoredCv: CvDocument;
  layoutId: string;
  groundingReport: GroundingReport;
  status: ApplicationStatus;
  appliedDate: string;
  notes: string;
  providerUsed: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationSummary {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  jobUrl: string;
  status: ApplicationStatus;
  appliedDate: string;
  layoutId: string;
  language?: string | null;
  updatedAt: string;
}

export type ProviderAuthMethod = "apiKey" | "oauth";

export interface ProviderConfig {
  model: string;
  baseUrl: string | null;
  authMethod?: ProviderAuthMethod;
}

export interface AppSettings {
  activeProviderId: string;
  defaultLayoutId: string;
  pageSize: PageSize;
  providerConfigs: Record<string, ProviderConfig>;
  autoCheckUpdates?: boolean;
  skippedUpdateVersion?: string | null;
}

export interface AppVersionInfo {
  currentVersion: string;
  platform: string;
  arch: string;
  nativeUpdaterConfigured: boolean;
}

export type UpdateSource = "tauriUpdater" | "githubReleases";

export type UpdateCheckStatus = "updateAvailable" | "upToDate" | "error";

export interface UpdateAssetInfo {
  fileName: string;
  downloadUrl: string;
  sizeBytes: number | null;
}

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  currentVersion: string;
  latestVersion: string | null;
  releaseName: string | null;
  releaseNotes: string | null;
  publishedAt: string | null;
  releasePageUrl: string;
  source: UpdateSource | null;
  canAutoInstall: boolean;
  matchedAsset: UpdateAssetInfo | null;
  checkedAt: string;
  message: string | null;
}

export type UpdateDownloadEvent =
  | {
      event: "started";
      data: {
        contentLength: number | null;
      };
    }
  | {
      event: "progress";
      data: {
        chunkLength: number;
        downloadedBytes: number;
        contentLength: number | null;
      };
    }
  | {
      event: "installing";
    }
  | {
      event: "finished";
      data: {
        restartRequired: boolean;
      };
    };

export type UpdateOpenTarget = "installer" | "releasePage";

export interface OAuthProviderDescriptor {
  brandId: string;
  authMethodLabel: string;
  signInButtonLabel: string;
  connectedBadgeLabel: string;
  description: string;
  manageUsageUrl: string | null;
}

export interface ProviderMetadata {
  id: string;
  name: string;
  description: string;
  defaultModel: string;
  suggestedModels: string[];
  requiresApiKey: boolean;
  supportsCustomBaseUrl: boolean;
  defaultBaseUrl: string | null;
  isOffline: boolean;
  oauth: OAuthProviderDescriptor | null;
}

export interface ApiKeyStatus {
  providerId: string;
  configured: boolean;
  storageBackend: string;
}

export interface OAuthAccountStatus {
  providerId: string;
  supported: boolean;
  connected: boolean;
  accountLabel: string | null;
  planUsageEnabled: boolean;
  needsReauth: boolean;
  manageUsageUrl: string | null;
  storageBackend: string;
}

export interface OAuthModelOption {
  id: string;
  displayName: string;
}

export interface OAuthSignInResult {
  status: OAuthAccountStatus;
  models: OAuthModelOption[];
  settings: AppSettings;
}

export interface OAuthSignOutResult {
  status: OAuthAccountStatus;
  remoteRevocationConfirmed: boolean;
  message: string;
}

export interface SecurityStatus {
  credentialStoreName: string;
  credentialStoreAvailable: boolean;
  dataEncryptedAtRest: boolean;
  storagePath: string;
  note: string;
}

/**
 * Returns the effective authentication method for a provider based on saved settings and provider capabilities.
 */
export function getEffectiveAuthMethod(
  provider: ProviderMetadata | undefined,
  config: ProviderConfig | undefined
): ProviderAuthMethod {
  if (provider?.oauth && config?.authMethod === "oauth") {
    return "oauth";
  }
  return "apiKey";
}

/**
 * Returns true if the given provider has valid credentials (OAuth session or API key) or does not require credentials.
 */
export function isProviderConfigured(
  provider: ProviderMetadata | undefined,
  config: ProviderConfig | undefined,
  keyStatus: ApiKeyStatus | undefined,
  oauthStatus: OAuthAccountStatus | undefined
): boolean {
  if (!provider || provider.isOffline) {
    return true;
  }
  const authMethod = getEffectiveAuthMethod(provider, config);
  if (authMethod === "oauth") {
    return Boolean(
      oauthStatus?.connected &&
        oauthStatus.planUsageEnabled &&
        !oauthStatus.needsReauth
    );
  }
  if (!provider.requiresApiKey) {
    return true;
  }
  return Boolean(keyStatus?.configured);
}

export interface ParsedCvFile {
  fileName: string;
  format: string;
  byteSize: number;
  characterCount: number;
  extractedText: string;
}

export interface ExtractedProfilePreview {
  profile: UserProfile;
  providerUsed: string;
  warnings: string[];
}

export const APPLICATION_STATUS_OPTIONS: {
  value: ApplicationStatus;
  label: string;
  dotColor: string;
}[] = [
  { value: "draft", label: "Draft", dotColor: "var(--status-draft-dot)" },
  { value: "applied", label: "Applied", dotColor: "var(--status-applied-dot)" },
  { value: "interviewing", label: "Interviewing", dotColor: "var(--status-interviewing-dot)" },
  { value: "offer", label: "Offer", dotColor: "var(--status-offer-dot)" },
  { value: "rejected", label: "Rejected", dotColor: "var(--status-rejected-dot)" },
  { value: "withdrawn", label: "Withdrawn", dotColor: "var(--status-withdrawn-dot)" },
];

export function createEmptyProfile(): UserProfile {
  return {
    contact: {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      location: "",
      website: "",
      linkedin: "",
      github: "",
    },
    summary: "",
    experiences: [],
    education: [],
    skills: [],
    languages: [],
    customSections: [],
    updatedAt: "",
  };
}

/**
 * Returns true when the user's profile contains at least one career entry
 * (experience, education, skill, language, or non-empty custom section).
 */
export function hasProfileEntries(profile: UserProfile): boolean {
  return (
    profile.experiences.length > 0 ||
    profile.education.length > 0 ||
    profile.skills.length > 0 ||
    profile.languages.length > 0 ||
    (profile.customSections ?? []).some((s) => s.items.length > 0)
  );
}
