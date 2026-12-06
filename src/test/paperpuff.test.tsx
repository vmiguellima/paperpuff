import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Select } from "../components/Select";
import { CvEditorPanel } from "../features/applications/CvEditorPanel";
import { GroundingPanel } from "../features/applications/GroundingPanel";
import { SettingsView } from "../features/settings/SettingsView";
import { ClassicEditorialLayout } from "../layouts/classic-editorial/ClassicEditorialLayout";
import { DEFAULT_LAYOUT_ID, getCvLayout } from "../layouts/registry";
import { buildSuggestedPdfFilename } from "../services/api";
import {
  isProviderConfigured,
  type AppSettings,
  type CvDocument,
  type GroundingReport,
  type OAuthAccountStatus,
  type ProviderMetadata,
} from "../types/domain";

const sampleCv: CvDocument = {
  contact: {
    fullName: "Nadia Al-Mansoor",
    headline: "Staff Systems Engineer",
    email: "nadia@example.com",
    phone: "+44 20 7946 0958",
    location: "London, UK",
    website: "nadia.dev",
    linkedin: "",
    github: "github.com/nadia",
  },
  targetRole: "Senior Desktop & Rust Engineer",
  summary: "Systems engineer focused on secure local-first desktop software.",
  experiences: [
    {
      sourceId: "exp-1",
      role: "Senior Software Engineer",
      company: "Keystone Labs",
      location: "London",
      startDate: "2022-04",
      endDate: null,
      current: true,
      highlights: [
        "Built encrypted SQLite persistence layer in Rust.",
        "Improved WCAG keyboard accessibility across core flows.",
      ],
      included: true,
    },
    {
      sourceId: "exp-2",
      role: "Junior Developer",
      company: "OldCo",
      location: "Bristol",
      startDate: "2019-06",
      endDate: "2022-03",
      current: false,
      highlights: ["Maintained internal reporting tools."],
      included: false,
    },
  ],
  education: [
    {
      sourceId: "edu-1",
      degree: "BEng",
      fieldOfStudy: "Software Engineering",
      institution: "University of Bristol",
      location: "Bristol",
      startDate: "2015",
      endDate: "2019",
      honors: "First Class Honours",
      highlights: [],
      included: true,
    },
  ],
  skills: [
    { sourceId: "sk-1", name: "Rust", category: "Languages", included: true },
    { sourceId: "sk-2", name: "TypeScript", category: "Languages", included: true },
    { sourceId: "sk-3", name: "PHP", category: "Languages", included: false },
  ],
  languages: [
    { sourceId: "l-1", name: "English", proficiency: "Native", included: true },
    { sourceId: "l-2", name: "Arabic", proficiency: "Fluent", included: true },
  ],
};

describe("Paperpuff CV Layouts, Radix Select & Editor", () => {
  it("resolves default and unknown layout IDs via the extensible layout registry", () => {
    expect(getCvLayout(DEFAULT_LAYOUT_ID).name).toBe("Classic Editorial");
    expect(getCvLayout("non-existent-layout").id).toBe(DEFAULT_LAYOUT_ID);
  });

  it("renders only included sections in ClassicEditorialLayout", () => {
    render(<ClassicEditorialLayout document={sampleCv} pageSize="a4" />);

    expect(screen.getByText("Nadia Al-Mansoor")).toBeInTheDocument();
    expect(screen.getByText("Senior Desktop & Rust Engineer")).toBeInTheDocument();
    expect(screen.getByText("Senior Software Engineer")).toBeInTheDocument();
    expect(screen.queryByText("Junior Developer")).not.toBeInTheDocument();
    expect(screen.getByText(/Rust, TypeScript/)).toBeInTheDocument();
    expect(screen.queryByText(/PHP/)).not.toBeInTheDocument();
    expect(screen.getByText(/English \(Native\)/)).toBeInTheDocument();
  });

  it("allows editing tailored summary and toggling skills in CvEditorPanel", () => {
    const onChange = vi.fn();
    render(<CvEditorPanel cv={sampleCv} onChange={onChange} />);

    const summaryInput = screen.getByLabelText("Tailored professional summary");
    fireEvent.change(summaryInput, {
      target: { value: "Updated factual summary." },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ summary: "Updated factual summary." })
    );

    const phpChip = screen.getByRole("button", { name: "PHP" });
    expect(phpChip).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(phpChip);
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        skills: expect.arrayContaining([
          expect.objectContaining({ sourceId: "sk-3", included: true }),
        ]),
      })
    );
  });

  it("opens and selects options using the accessible Radix UI Select dropdown", () => {
    const onValueChange = vi.fn();
    render(
      <Select
        ariaLabel="Application status"
        value="draft"
        onValueChange={onValueChange}
        options={[
          { value: "draft", label: "Draft", dotColor: "#8692ad" },
          { value: "interviewing", label: "Interviewing", dotColor: "#e0007a" },
        ]}
      />
    );

    const trigger = screen.getByRole("combobox", { name: "Application status" });
    expect(trigger).toHaveTextContent("Draft");

    fireEvent.keyDown(trigger, { key: "Enter" });
    const option = screen.getByRole("option", { name: "Interviewing" });
    fireEvent.click(option);
    expect(onValueChange).toHaveBeenCalledWith("interviewing");
  });

  it("displays factual grounding report and missing job gaps transparently", () => {
    const report: GroundingReport = {
      matchedStrengths: ["Verified Rust production experience"],
      missingRequirements: ["Kubernetes cluster operations"],
      integrityNotes: [
        "Blocked unverified skill 'Kubernetes' because it is not in your saved profile.",
      ],
      verifiedSourceCount: 5,
    };

    render(<GroundingPanel report={report} providerUsed="OpenAI (gpt-4o-mini)" />);
    expect(screen.getByText("Factual grounding verified")).toBeInTheDocument();
    expect(screen.getByText(/5 verified profile items/)).toBeInTheDocument();
    expect(screen.getByText("Kubernetes cluster operations")).toBeInTheDocument();
    expect(screen.getByText(/Blocked unverified skill/)).toBeInTheDocument();
  });

  it("builds clean sanitized PDF filenames", () => {
    expect(
      buildSuggestedPdfFilename("Nadia Al-Mansoor", "Acme Corp.", "Senior Rust/UI Engineer")
    ).toBe("Nadia_Al_Mansoor_Acme_Corp_Senior_Rust_UI_Engineer.pdf");
    expect(buildSuggestedPdfFilename("", "", "")).toBe("Paperpuff_CV.pdf");
  });
});

import {
  applyImportedProfile,
  createDefaultSelection,
  formatImportToast,
} from "../features/profile/profileMerge";
import { createEmptyProfile, type UserProfile } from "../types/domain";

describe("Paperpuff Profile CV Prefill Merge", () => {
  it("merges imported CV data without duplicating existing entries or overwriting saved contact fields", () => {
    const existing: UserProfile = {
      ...createEmptyProfile(),
      contact: {
        ...createEmptyProfile().contact,
        fullName: "Nadia Al-Mansoor",
        email: "nadia@custom.dev",
      },
      experiences: [
        {
          id: "old-1",
          role: "Senior Software Engineer",
          company: "Keystone Labs",
          location: "London",
          startDate: "2022-04",
          endDate: null,
          current: true,
          summary: "",
          highlights: ["Existing highlight"],
          technologies: [],
        },
      ],
      skills: [{ id: "s1", name: "Rust", category: "Languages", proficiency: null }],
    };

    const imported: UserProfile = {
      ...createEmptyProfile(),
      contact: {
        ...createEmptyProfile().contact,
        fullName: "Nadia Al-Mansoor",
        email: "old@example.com",
        location: "London, UK",
        github: "github.com/nadia",
      },
      summary: "Systems engineer building desktop apps.",
      experiences: [
        // Duplicate of existing
        {
          id: "imp-dup",
          role: "Senior Software Engineer",
          company: "Keystone Labs",
          location: "London",
          startDate: "2022-04",
          endDate: null,
          current: true,
          summary: "",
          highlights: ["Duplicate highlight"],
          technologies: [],
        },
        // New experience
        {
          id: "imp-new",
          role: "Backend Engineer",
          company: "Orbit Co",
          location: "Bristol",
          startDate: "2019-06",
          endDate: "2022-03",
          current: false,
          summary: "",
          highlights: ["Built APIs."],
          technologies: [],
        },
      ],
      skills: [
        { id: "is1", name: "rust", category: "Languages", proficiency: null },
        { id: "is2", name: "TypeScript", category: "Languages", proficiency: null },
      ],
      languages: [{ id: "il1", name: "English", proficiency: "Native" }],
    };

    const selection = createDefaultSelection(imported);
    const { profile, stats } = applyImportedProfile(existing, imported, selection, "merge");

    // Existing email preserved; missing location & github filled in
    expect(profile.contact.email).toBe("nadia@custom.dev");
    expect(profile.contact.location).toBe("London, UK");
    expect(profile.contact.github).toBe("github.com/nadia");

    // Duplicate experience skipped, new experience added
    expect(profile.experiences).toHaveLength(2);
    expect(stats.experiencesAdded).toBe(1);

    // Case-insensitive duplicate skill skipped, new skill added
    expect(profile.skills.map((s) => s.name)).toEqual(["Rust", "TypeScript"]);
    expect(stats.skillsAdded).toBe(1);

    expect(profile.languages).toHaveLength(1);
    expect(formatImportToast(stats)).toContain("1 experience");
    expect(formatImportToast(stats)).toContain("1 skill");
  });
});

describe("Sign in with ChatGPT & Extensible OAuth Settings UI", () => {
  const openAiMeta: ProviderMetadata = {
    id: "openai",
    name: "OpenAI (ChatGPT)",
    description: "Sign in with your ChatGPT Plus/Pro plan or connect with an OpenAI API key.",
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "gpt-4o"],
    requiresApiKey: true,
    supportsCustomBaseUrl: true,
    defaultBaseUrl: "https://api.openai.com/v1",
    isOffline: false,
    oauth: {
      brandId: "chatgpt",
      authMethodLabel: "ChatGPT Account",
      signInButtonLabel: "Continue with ChatGPT",
      connectedBadgeLabel: "Using ChatGPT plan",
      description: "Complete eligible AI requests with your ChatGPT Plus or Pro plan.",
      manageUsageUrl: "https://chatgpt.com/#settings/Usage",
    },
  };

  it("evaluates provider readiness across OAuth plan usage and API key modes", () => {
    const connectedOAuth: OAuthAccountStatus = {
      providerId: "openai",
      supported: true,
      connected: true,
      accountLabel: "alex@example.com",
      planUsageEnabled: true,
      needsReauth: false,
      manageUsageUrl: "https://chatgpt.com/#settings/Usage",
      storageBackend: "macOS Keychain",
    };

    expect(
      isProviderConfigured(
        openAiMeta,
        { model: "gpt-6.1-sol", baseUrl: null, authMethod: "oauth" },
        { providerId: "openai", configured: false, storageBackend: "macOS Keychain" },
        connectedOAuth
      )
    ).toBe(true);

    expect(
      isProviderConfigured(
        openAiMeta,
        { model: "gpt-6.1-sol", baseUrl: null, authMethod: "oauth" },
        { providerId: "openai", configured: true, storageBackend: "macOS Keychain" },
        { ...connectedOAuth, planUsageEnabled: false }
      )
    ).toBe(false);

    expect(
      isProviderConfigured(
        openAiMeta,
        { model: "gpt-4o-mini", baseUrl: null, authMethod: "apiKey" },
        { providerId: "openai", configured: true, storageBackend: "macOS Keychain" },
        { ...connectedOAuth, connected: false, planUsageEnabled: false }
      )
    ).toBe(true);
  });

  it("lets users switch between Sign in with ChatGPT and API Key in SettingsView", async () => {
    const settings: AppSettings = {
      activeProviderId: "openai",
      defaultLayoutId: DEFAULT_LAYOUT_ID,
      pageSize: "a4",
      providerConfigs: {
        openai: {
          model: "gpt-4o-mini",
          baseUrl: "https://api.openai.com/v1",
          authMethod: "apiKey",
        },
      },
    };
    const onOAuthSignIn = vi.fn().mockResolvedValue(null);

    render(
      <SettingsView
        settings={settings}
        providers={[openAiMeta]}
        keyStatuses={[{ providerId: "openai", configured: false, storageBackend: "macOS Keychain" }]}
        oauthStatuses={[
          {
            providerId: "openai",
            supported: true,
            connected: false,
            accountLabel: null,
            planUsageEnabled: false,
            needsReauth: false,
            manageUsageUrl: "https://chatgpt.com/#settings/Usage",
            storageBackend: "macOS Keychain",
          },
        ]}
        securityStatus={null}
        saving={false}
        onSaveSettings={vi.fn().mockResolvedValue(undefined)}
        onSaveApiKey={vi.fn().mockResolvedValue(undefined)}
        onDeleteApiKey={vi.fn().mockResolvedValue(undefined)}
        onOAuthSignIn={onOAuthSignIn}
        onCancelOAuthSignIn={vi.fn().mockResolvedValue(undefined)}
        onOAuthSignOut={vi.fn().mockResolvedValue(undefined)}
        onOpenOAuthManageUsage={vi.fn().mockResolvedValue(undefined)}
      />
    );

    // Starts in API Key mode (existing API key option preserved)
    expect(screen.getByLabelText("API Key (OpenAI (ChatGPT))")).toBeInTheDocument();

    // Switch to ChatGPT Account mode
    fireEvent.click(screen.getByRole("radio", { name: /ChatGPT Account/i }));
    const signInBtn = screen.getByRole("button", { name: /Continue with ChatGPT/i });
    expect(signInBtn).toBeInTheDocument();

    fireEvent.click(signInBtn);
    await screen.findByRole("button", { name: /Continue with ChatGPT/i });
    expect(onOAuthSignIn).toHaveBeenCalledWith("openai", false);
  });
});
