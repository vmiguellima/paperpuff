import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";
import type {
  ApiKeyStatus,
  ApplicationRecord,
  ApplicationStatus,
  ApplicationSummary,
  AppSettings,
  AppVersionInfo,
  CustomCvTemplate,
  CustomCvTemplateInput,
  CvDocument,
  CvLabels,
  CvLayoutMeta,
  CvTemplateStyle,
  ExtractedProfilePreview,
  GeneralCvInput,
  GeneralCvRecord,
  GeneratedTemplatePreview,
  JobPosting,
  OAuthAccountStatus,
  OAuthModelOption,
  OAuthSignInResult,
  OAuthSignOutResult,
  PageSize,
  ParsedCvFile,
  ProfileRecord,
  ProfileRecordInput,
  ProviderMetadata,
  ScrapedJobPage,
  SecurityStatus,
  TranslatedCvResult,
  TranslatedProfileResult,
  TranslationProgressEvent,
  UpdateCheckResult,
  UpdateDownloadEvent,
  UpdateOpenTarget,
  UserProfile,
} from "../types/domain";

export interface ApiErrorPayload {
  code: string;
  message: string;
}

export function formatApiError(err: unknown): string {
  if (typeof err === "string") {
    return err;
  }
  if (err && typeof err === "object") {
    const maybePayload = err as Partial<ApiErrorPayload>;
    if (typeof maybePayload.message === "string") {
      return maybePayload.message;
    }
    if ("message" in err && typeof (err as Error).message === "string") {
      return (err as Error).message;
    }
  }
  return "An unexpected error occurred. Please try again.";
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function callCommand<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (err) {
    throw new Error(formatApiError(err));
  }
}

/**
 * Typed IPC gateway separating UI components from Tauri command bindings.
 */
export const api = {
  // Profile (single & multilingual)
  getProfile: () => callCommand<UserProfile>("get_profile"),
  saveProfile: (profile: UserProfile) =>
    callCommand<UserProfile>("save_profile", { profile }),
  listProfiles: () => callCommand<ProfileRecord[]>("list_profiles"),
  saveProfileVersion: (input: ProfileRecordInput) =>
    callCommand<ProfileRecord>("save_profile_version", { input }),
  deleteProfileVersion: (id: string) =>
    callCommand<void>("delete_profile_version", { id }),
  translateProfile: (
    profile: UserProfile,
    targetLanguage: string,
    targetLanguageCode?: string | null,
    suggestedLabels?: CvLabels | null,
    providerId?: string | null
  ) =>
    callCommand<TranslatedProfileResult>("translate_profile", {
      profile,
      targetLanguage,
      targetLanguageCode: targetLanguageCode ?? null,
      suggestedLabels: suggestedLabels ?? null,
      providerId: providerId ?? null,
    }),
  pickAndParseCvFile: async (): Promise<ParsedCvFile | null> => {
    const selected = await open({
      title: "Select an existing CV to prefill your profile",
      multiple: false,
      directory: false,
      filters: [
        {
          name: "CV Documents",
          extensions: ["pdf", "docx", "txt", "md"],
        },
      ],
    });
    if (!selected || Array.isArray(selected)) {
      return null;
    }
    return callCommand<ParsedCvFile>("parse_cv_file_path", { path: selected });
  },
  parseCvFileBytes: async (file: File): Promise<ParsedCvFile> => {
    const buffer = await file.arrayBuffer();
    const bytes = Array.from(new Uint8Array(buffer));
    return callCommand<ParsedCvFile>("parse_cv_file_bytes", {
      fileName: file.name,
      bytes,
    });
  },
  extractProfileFromCvText: (
    rawText: string,
    fileName?: string | null,
    providerId?: string | null
  ) =>
    callCommand<ExtractedProfilePreview>("extract_profile_from_cv_text", {
      rawText,
      fileName: fileName ?? null,
      providerId: providerId ?? null,
    }),

  // Applications
  listApplications: () => callCommand<ApplicationSummary[]>("list_applications"),
  getApplication: (id: string) =>
    callCommand<ApplicationRecord>("get_application", { id }),
  updateApplicationStatus: (
    id: string,
    status: ApplicationStatus,
    appliedDate?: string
  ) =>
    callCommand<ApplicationRecord>("update_application_status", {
      id,
      status,
      appliedDate: appliedDate ?? null,
    }),
  updateApplicationCv: (id: string, tailoredCv: CvDocument, layoutId?: string) =>
    callCommand<ApplicationRecord>("update_application_cv", {
      id,
      tailoredCv,
      layoutId: layoutId ?? null,
    }),
  updateApplicationDetails: (
    id: string,
    job: JobPosting,
    status: ApplicationStatus,
    appliedDate: string,
    notes: string
  ) =>
    callCommand<ApplicationRecord>("update_application_details", {
      id,
      job,
      status,
      appliedDate,
      notes,
    }),
  deleteApplication: (id: string) =>
    callCommand<void>("delete_application", { id }),

  // General CVs & Translation
  listGeneralCvs: () => callCommand<GeneralCvRecord[]>("list_general_cvs"),
  saveGeneralCv: (input: GeneralCvInput) =>
    callCommand<GeneralCvRecord>("save_general_cv", { input }),
  deleteGeneralCv: (id: string) =>
    callCommand<void>("delete_general_cv", { id }),
  translateCvDocument: (
    document: CvDocument,
    targetLanguage: string,
    targetLanguageCode?: string | null,
    suggestedLabels?: CvLabels | null,
    providerId?: string | null
  ) =>
    callCommand<TranslatedCvResult>("translate_cv_document", {
      document,
      targetLanguage,
      targetLanguageCode: targetLanguageCode ?? null,
      suggestedLabels: suggestedLabels ?? null,
      providerId: providerId ?? null,
    }),
  onCvTranslationProgress: async (
    handler: (event: TranslationProgressEvent) => void
  ): Promise<() => void> => {
    if (!isTauriRuntime()) {
      return () => {};
    }
    return listen<TranslationProgressEvent>("cv-translation-progress", (evt) => {
      handler(evt.payload);
    });
  },

  // Scraping & Tailoring
  scrapeJobUrl: (url: string) =>
    callCommand<ScrapedJobPage>("scrape_job_url", { url }),
  extractJobDetails: (
    url: string,
    pageTitle: string,
    rawText: string,
    providerId?: string
  ) =>
    callCommand<JobPosting>("extract_job_details", {
      url,
      pageTitle,
      rawText,
      providerId: providerId ?? null,
    }),
  createTailoredApplication: (
    job: JobPosting,
    layoutId?: string,
    providerId?: string,
    languageCode?: string | null,
    labels?: CvLabels | null
  ) =>
    callCommand<ApplicationRecord>("create_tailored_application", {
      job,
      layoutId: layoutId ?? null,
      providerId: providerId ?? null,
      languageCode: languageCode ?? null,
      labels: labels ?? null,
    }),
  retailorApplication: (id: string, providerId?: string) =>
    callCommand<ApplicationRecord>("retailor_application", {
      id,
      providerId: providerId ?? null,
    }),

  // Settings & Security
  getSettings: () => callCommand<AppSettings>("get_settings"),
  saveSettings: (settings: AppSettings) =>
    callCommand<AppSettings>("save_settings", { settings }),
  listProviders: () => callCommand<ProviderMetadata[]>("list_providers"),
  listApiKeyStatuses: () => callCommand<ApiKeyStatus[]>("list_api_key_statuses"),
  setProviderApiKey: (providerId: string, apiKey: string) =>
    callCommand<ApiKeyStatus>("set_provider_api_key", { providerId, apiKey }),
  deleteProviderApiKey: (providerId: string) =>
    callCommand<ApiKeyStatus>("delete_provider_api_key", { providerId }),
  listOAuthStatuses: () => callCommand<OAuthAccountStatus[]>("list_oauth_statuses"),
  startOAuthSignIn: (providerId: string, forceConsent?: boolean) =>
    callCommand<OAuthSignInResult>("start_oauth_sign_in", {
      providerId,
      forceConsent: forceConsent ?? false,
    }),
  cancelOAuthSignIn: (providerId: string) =>
    callCommand<void>("cancel_oauth_sign_in", { providerId }),
  signOutOAuth: (providerId: string) =>
    callCommand<OAuthSignOutResult>("sign_out_oauth", { providerId }),
  listOAuthModels: (providerId: string) =>
    callCommand<OAuthModelOption[]>("list_oauth_models", { providerId }),
  openOAuthManageUsage: (providerId: string) =>
    callCommand<void>("open_oauth_manage_usage", { providerId }),
  getSecurityStatus: () => callCommand<SecurityStatus>("get_security_status"),

  // PDF & Layouts
  listCvLayouts: () => callCommand<CvLayoutMeta[]>("list_cv_layouts"),
  listCustomTemplates: () => callCommand<CustomCvTemplate[]>("list_custom_templates"),
  saveCustomTemplate: (template: CustomCvTemplateInput) =>
    callCommand<CustomCvTemplate>("save_custom_template", { template }),
  deleteCustomTemplate: (id: string) =>
    callCommand<void>("delete_custom_template", { id }),
  generateCvTemplate: (
    prompt: string,
    baseStyle?: CvTemplateStyle | null,
    providerId?: string | null
  ) =>
    callCommand<GeneratedTemplatePreview>("generate_cv_template", {
      prompt,
      baseStyle: baseStyle ?? null,
      providerId: providerId ?? null,
    }),
  exportCvPdf: async (
    cv: CvDocument,
    layoutId: string,
    pageSize: PageSize,
    suggestedFileName: string,
    dialogTitle = "Export Tailored CV as PDF"
  ): Promise<string | null> => {
    const selectedPath = await save({
      title: dialogTitle,
      defaultPath: suggestedFileName,
      filters: [{ name: "PDF Document", extensions: ["pdf"] }],
    });
    if (!selectedPath) {
      return null;
    }
    return callCommand<string>("export_cv_pdf", {
      cv,
      layoutId,
      pageSize,
      outputPath: selectedPath,
    });
  },

  // App Updates
  getAppVersionInfo: () => callCommand<AppVersionInfo>("get_app_version_info"),
  checkForUpdates: () => callCommand<UpdateCheckResult>("check_for_updates"),
  installAvailableUpdate: async (
    onEvent?: (event: UpdateDownloadEvent) => void
  ): Promise<void> => {
    const channel = new Channel<UpdateDownloadEvent>();
    if (onEvent) {
      channel.onmessage = onEvent;
    }
    return callCommand<void>("install_available_update", { onEvent: channel });
  },
  restartToApplyUpdate: () => callCommand<void>("restart_to_apply_update"),
  openUpdateLink: (target: UpdateOpenTarget) =>
    callCommand<void>("open_update_link", { target }),
};

export function slugifyFilenameSegment(value: string, maxLength = 32): string {
  return value
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, maxLength)
    .replace(/^_+|_+$/g, "");
}

export function buildSuggestedPdfFilename(fullName: string, company: string, role: string): string {
  const parts = [
    slugifyFilenameSegment(fullName, 32),
    slugifyFilenameSegment(company, 32),
    slugifyFilenameSegment(role, 32),
  ].filter(Boolean);
  return `${parts.join("_") || "Paperpuff_CV"}.pdf`;
}

export function buildGeneralCvPdfFilename(
  fullName: string,
  languageCode?: string | null
): string {
  const slug = slugifyFilenameSegment(fullName, 48);
  const base = slug ? `${slug}_CV` : "Paperpuff_CV";
  const langSlug = languageCode
    ? slugifyFilenameSegment(languageCode, 12).toUpperCase()
    : "";
  if (langSlug && langSlug !== "EN") {
    return `${base}_${langSlug}.pdf`;
  }
  return `${base}.pdf`;
}
