import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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

import { TemplateStyleEditor } from "../features/templates/TemplateStyleEditor";
import { TemplatesView } from "../features/templates/TemplatesView";
import { ConfigurableTemplateLayout } from "../layouts/configurable/ConfigurableTemplateLayout";
import { ModernExecutiveLayout } from "../layouts/modern-executive/ModernExecutiveLayout";
import {
  CV_LAYOUTS,
  MODERN_EXECUTIVE_LAYOUT_ID,
  resolveCvLayouts,
} from "../layouts/registry";
import {
  buildSafeTemplateCssVars,
  MODERN_EXECUTIVE_STYLE,
} from "../layouts/templateStyleTokens";
import { api } from "../services/api";
import type { CustomCvTemplate } from "../types/domain";

describe("Modern Executive Layout, Declarative Custom Templates & AI Template Studio", () => {
  it("registers both Classic Editorial and Modern Executive built-in templates and resolves custom templates", () => {
    expect(CV_LAYOUTS.map((l) => l.id)).toEqual([
      DEFAULT_LAYOUT_ID,
      MODERN_EXECUTIVE_LAYOUT_ID,
    ]);
    expect(getCvLayout(MODERN_EXECUTIVE_LAYOUT_ID).name).toBe("Modern Executive");

    const custom: CustomCvTemplate = {
      id: "custom-12345678-abcd",
      name: "Forest Studio",
      description: "Forest green editorial design.",
      style: MODERN_EXECUTIVE_STYLE,
      createdWithAi: true,
      aiPromptSummary: "forest green editorial",
      createdAt: "2026-12-06T00:00:00Z",
      updatedAt: "2026-12-06T00:00:00Z",
    };

    const all = resolveCvLayouts([custom]);
    expect(all).toHaveLength(3);
    expect(getCvLayout(custom.id, [custom]).name).toBe("Forest Studio");
    expect(getCvLayout(custom.id, [custom]).isCustom).toBe(true);
  });

  it("renders ModernExecutiveLayout with two-column sidebar and excludes unchecked items", () => {
    render(<ModernExecutiveLayout document={sampleCv} pageSize="a4" />);

    expect(screen.getByText("Nadia Al-Mansoor")).toBeInTheDocument();
    expect(screen.getByText("Senior Desktop & Rust Engineer")).toBeInTheDocument();
    expect(screen.getByText("Senior Software Engineer")).toBeInTheDocument();
    expect(screen.queryByText("Junior Developer")).not.toBeInTheDocument();
    expect(screen.getByText("Rust")).toBeInTheDocument();
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.queryByText("PHP")).not.toBeInTheDocument();
    expect(screen.getByLabelText("CV sidebar")).toBeInTheDocument();
  });

  it("sanitizes hostile CSS injection tokens and clamps numeric ranges on the client", () => {
    const hostileStyle = {
      ...MODERN_EXECUTIVE_STYLE,
      palette: {
        ...MODERN_EXECUTIVE_STYLE.palette,
        accent: "red; background-image: url(https://evil.example/leak)",
        inkPrimary: "expression(alert(1))",
      },
      typography: {
        ...MODERN_EXECUTIVE_STYLE.typography,
        nameSizePt: 400,
        bodySizePt: 2,
        lineHeight: 99,
      },
      spacing: {
        ...MODERN_EXECUTIVE_STYLE.spacing,
        pageMarginMm: -10,
      },
    };

    const vars = buildSafeTemplateCssVars(hostileStyle) as Record<string, string>;
    expect(vars["--ct-accent"]).toBe("#0F2942");
    expect(vars["--ct-ink-primary"]).toBe("#111827");
    expect(vars["--ct-margin-mm"]).toBe("12.0mm");
    expect(vars["--ct-line-height"]).toBe("1.62");

    render(
      <ConfigurableTemplateLayout
        document={sampleCv}
        pageSize="letter"
        styleSpec={hostileStyle}
      />
    );
    expect(screen.getByText("Nadia Al-Mansoor")).toBeInTheDocument();
  });

  it("allows reordering CV sections and switching color palettes in TemplateStyleEditor", () => {
    const onStyleChange = vi.fn();
    render(
      <TemplateStyleEditor
        name="Editorial Custom"
        description="Test"
        style={MODERN_EXECUTIVE_STYLE}
        onNameChange={vi.fn()}
        onDescriptionChange={vi.fn()}
        onStyleChange={onStyleChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Forest Editorial/i }));
    expect(onStyleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        palette: expect.objectContaining({ accent: "#1B4332" }),
      })
    );

    fireEvent.click(screen.getByRole("button", { name: "Move Work Experience up" }));
    expect(onStyleChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sectionOrder: [
          "experience",
          "summary",
          "custom-sections",
          "education",
          "skills",
          "languages",
        ],
      })
    );
  });

  it("allows selecting paragraph alignment (left, center, right, justify) via click and keyboard in TemplateStyleEditor", () => {
    const onStyleChange = vi.fn();
    render(
      <TemplateStyleEditor
        name="Editorial Custom"
        description="Test"
        style={MODERN_EXECUTIVE_STYLE}
        onNameChange={vi.fn()}
        onDescriptionChange={vi.fn()}
        onStyleChange={onStyleChange}
      />
    );

    const leftRadio = screen.getByRole("radio", { name: "Align paragraphs left" });
    const centerRadio = screen.getByRole("radio", { name: "Align paragraphs center" });
    const rightRadio = screen.getByRole("radio", { name: "Align paragraphs right" });
    const justifyRadio = screen.getByRole("radio", { name: "Justify paragraphs" });

    expect(leftRadio).toHaveAttribute("aria-checked", "true");

    fireEvent.click(justifyRadio);
    expect(onStyleChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        typography: expect.objectContaining({ paragraphAlignment: "justify" }),
      })
    );

    fireEvent.click(centerRadio);
    expect(onStyleChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        typography: expect.objectContaining({ paragraphAlignment: "center" }),
      })
    );

    fireEvent.click(rightRadio);
    expect(onStyleChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        typography: expect.objectContaining({ paragraphAlignment: "right" }),
      })
    );

    // Keyboard ArrowRight from Left moves to Center
    fireEvent.keyDown(leftRadio, { key: "ArrowRight" });
    expect(onStyleChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        typography: expect.objectContaining({ paragraphAlignment: "center" }),
      })
    );

    // Keyboard End jumps straight to Justify
    fireEvent.keyDown(leftRadio, { key: "End" });
    expect(onStyleChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        typography: expect.objectContaining({ paragraphAlignment: "justify" }),
      })
    );
  });

  it("applies validated paragraph alignment CSS vars and classes in ConfigurableTemplateLayout", () => {
    const justifiedStyle = {
      ...MODERN_EXECUTIVE_STYLE,
      typography: {
        ...MODERN_EXECUTIVE_STYLE.typography,
        paragraphAlignment: "justify" as const,
      },
    };

    const vars = buildSafeTemplateCssVars(justifiedStyle) as Record<string, string>;
    expect(vars["--ct-paragraph-align"]).toBe("justify");

    const invalidStyle = {
      ...MODERN_EXECUTIVE_STYLE,
      typography: {
        ...MODERN_EXECUTIVE_STYLE.typography,
        paragraphAlignment: "justify; background:url(https://evil.example)" as never,
      },
    };
    const safeVars = buildSafeTemplateCssVars(invalidStyle) as Record<string, string>;
    expect(safeVars["--ct-paragraph-align"]).toBe("left");

    const { container } = render(
      <ConfigurableTemplateLayout
        document={sampleCv}
        pageSize="a4"
        styleSpec={justifiedStyle}
      />
    );
    expect(container.querySelector(".ct-summary.ct-align-justify")).toBeInTheDocument();
    expect(container.querySelector(".ct-bullets.ct-align-justify")).toBeInTheDocument();
  });

  it("updates live preview immediately from the TemplatesView quick paragraph alignment toolbar", () => {
    const onNotify = vi.fn();
    const { container } = render(
      <TemplatesView
        profile={createEmptyProfile()}
        customTemplates={[]}
        defaultLayoutId={DEFAULT_LAYOUT_ID}
        defaultPageSize="a4"
        activeProviderId="local-extractive"
        providers={[]}
        providerConfigs={{}}
        keyStatuses={[]}
        oauthStatuses={[]}
        onSaveTemplate={vi.fn()}
        onDeleteTemplate={vi.fn()}
        onSetDefaultLayout={vi.fn()}
        onGoToSettings={vi.fn()}
        onOpenOAuthManageUsage={vi.fn()}
        onNotify={onNotify}
      />
    );

    // Clicking Justify from the preview toolbar while viewing a built-in template forks a customizable draft
    fireEvent.click(screen.getByRole("radio", { name: "Justify paragraphs" }));
    expect(onNotify).toHaveBeenCalledWith(expect.stringContaining("Justify alignment"));
    expect(container.querySelector(".ct-summary.ct-align-justify")).toBeInTheDocument();

    // Switching to Right updates the active draft live without recreating it
    const rightRadios = screen.getAllByRole("radio", { name: "Align paragraphs right" });
    fireEvent.click(rightRadios[rightRadios.length - 1]);
    expect(container.querySelector(".ct-summary.ct-align-right")).toBeInTheDocument();
    expect(container.querySelector(".ct-bullets.ct-align-right")).toBeInTheDocument();
  });

  it("generates an AI template draft and saves it through TemplatesView", async () => {
    const generatedDraft: CustomCvTemplate = {
      id: "custom-ai-preview-1",
      name: "Forest Editorial AI",
      description: "Generated forest editorial design.",
      style: {
        ...MODERN_EXECUTIVE_STYLE,
        palette: {
          ...MODERN_EXECUTIVE_STYLE.palette,
          accent: "#1B4332",
        },
      },
      createdWithAi: true,
      aiPromptSummary: "Forest green editorial two-column layout",
      createdAt: "2026-12-06T00:00:00Z",
      updatedAt: "2026-12-06T00:00:00Z",
    };

    const generateSpy = vi.spyOn(api, "generateCvTemplate").mockResolvedValue({
      template: generatedDraft,
      providerUsed: "Built-in Offline Matcher (extractive-v1)",
      adjustments: [],
    });

    const onSaveTemplate = vi.fn().mockResolvedValue({
      ...generatedDraft,
      id: "custom-saved-9999",
    });

    const offlineProvider: ProviderMetadata = {
      id: "local-extractive",
      name: "Built-in Offline Matcher",
      description: "Runs locally",
      defaultModel: "extractive-v1",
      suggestedModels: ["extractive-v1"],
      requiresApiKey: false,
      supportsCustomBaseUrl: false,
      defaultBaseUrl: null,
      isOffline: true,
      oauth: null,
    };

    render(
      <TemplatesView
        profile={createEmptyProfile()}
        customTemplates={[]}
        defaultLayoutId={DEFAULT_LAYOUT_ID}
        defaultPageSize="a4"
        activeProviderId="local-extractive"
        providers={[offlineProvider]}
        providerConfigs={{}}
        keyStatuses={[]}
        oauthStatuses={[]}
        onSaveTemplate={onSaveTemplate}
        onDeleteTemplate={vi.fn().mockResolvedValue(undefined)}
        onSetDefaultLayout={vi.fn().mockResolvedValue(undefined)}
        onGoToSettings={vi.fn()}
        onOpenOAuthManageUsage={vi.fn().mockResolvedValue(undefined)}
        onNotify={vi.fn()}
      />
    );

    // Switch to AI Generator tab
    fireEvent.click(screen.getByRole("tab", { name: "AI Generator" }));

    const promptInput = screen.getByLabelText("Style description");
    fireEvent.change(promptInput, {
      target: { value: "Forest green editorial two-column layout" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Generate template draft/i }));

    await screen.findByText(/Draft generated via Built-in Offline Matcher/i);
    expect(generateSpy).toHaveBeenCalledWith(
      "Forest green editorial two-column layout",
      null,
      "local-extractive"
    );

    // Save the generated draft
    fireEvent.click(screen.getByRole("button", { name: "Save template" }));
    await screen.findByRole("button", { name: "Saved" });
    expect(onSaveTemplate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Forest Editorial AI",
        createdWithAi: true,
      })
    );

    generateSpy.mockRestore();
  });
});

import { TailorModal } from "../features/tailor/TailorModal";
import {
  analyzeJobSkills,
  highlightSkillInQuote,
  mergeConfirmedSkillsIntoProfile,
} from "../features/tailor/skillCheckIn";
import type { JobPosting } from "../types/domain";

describe("Guided Skill Check-In (Missing Vacancy Skills)", () => {
  const baseProfile: UserProfile = {
    ...createEmptyProfile(),
    experiences: [
      {
        id: "exp-1",
        role: "Full-Stack Engineer",
        company: "Acme",
        location: "Remote",
        startDate: "2023-01",
        endDate: null,
        current: true,
        summary: "Built web apps.",
        highlights: ["Shipped APIs."],
        technologies: ["TypeScript", "GraphQL"],
      },
    ],
    skills: [
      { id: "sk-1", name: "TypeScript", category: "Languages", proficiency: null },
      { id: "sk-2", name: "Postgres", category: "Tools & Infrastructure", proficiency: null },
    ],
  };

  const sampleJob: JobPosting = {
    url: "https://linear.app/careers/fullstack",
    title: "Senior Full-Stack Engineer",
    company: "Linear",
    location: "Remote",
    employmentType: "Full-time",
    description: "Build fast software tools.",
    requirements: [
      "Experience with TypeScript, PostgreSQL, and GraphQL APIs.",
      "Production Kubernetes experience.",
    ],
    responsibilities: ["Ship product features."],
    requiredSkills: [
      {
        name: "TypeScript",
        category: "Languages",
        priority: "core",
        context: "Experience with TypeScript, PostgreSQL, and GraphQL APIs.",
      },
      {
        name: "PostgreSQL",
        category: "Tools & Infrastructure",
        priority: "core",
        context: "Experience with TypeScript, PostgreSQL, and GraphQL APIs.",
      },
      {
        name: "Redis",
        category: "Tools & Infrastructure",
        priority: "preferred",
        context: "Redis caching is a plus.",
      },
      {
        name: "Kubernetes",
        category: "Tools & Infrastructure",
        priority: "core",
        context: "Production Kubernetes experience.",
      },
      {
        name: "GraphQL",
        category: "Frameworks & Libraries",
        priority: "core",
        context: "Experience with TypeScript, PostgreSQL, and GraphQL APIs.",
      },
    ],
    fetchedAt: "2026-12-07T00:00:00Z",
  };

  it("matches equivalent aliases, flags skills found in work history, and orders core before preferred", () => {
    const analysis = analyzeJobSkills(sampleJob, baseProfile);

    // TypeScript and PostgreSQL (via Postgres alias) are already matched
    expect(analysis.matchedSkills.map((s) => s.name)).toEqual([
      "TypeScript",
      "PostgreSQL",
    ]);

    // Missing skills: core first (GraphQL boosted because it's in experience technologies), then Kubernetes, then Redis (preferred)
    expect(analysis.missingSkills.map((m) => m.skill.name)).toEqual([
      "GraphQL",
      "Kubernetes",
      "Redis",
    ]);
    expect(analysis.missingSkills[0].mentionedInExperience).toBe(true);
    expect(analysis.missingSkills[1].mentionedInExperience).toBe(false);

    // Highlight helper safely splits target quote
    const segments = highlightSkillInQuote(
      "Build fast GraphQL APIs for sync.",
      "GraphQL"
    );
    expect(segments).toEqual([
      { text: "Build fast ", highlight: false },
      { text: "GraphQL", highlight: true },
      { text: " APIs for sync.", highlight: false },
    ]);

    // Merging confirmed skills deduplicates against profile aliases
    const { nextProfile, addedSkills } = mergeConfirmedSkillsIntoProfile(baseProfile, [
      { name: "PostgreSQL", category: "Tools & Infrastructure", proficiency: null },
      { name: "GraphQL", category: "Frameworks & Libraries", proficiency: "Proficient" },
    ]);
    expect(addedSkills).toHaveLength(1);
    expect(addedSkills[0]).toMatchObject({
      name: "GraphQL",
      category: "Frameworks & Libraries",
      proficiency: "Proficient",
    });
    expect(nextProfile.skills).toHaveLength(3);
  });

  it("prompts for missing skills in TailorModal, supports Y/N shortcuts, and saves confirmed skills to Profile", async () => {
    const { api } = await import("../services/api");
    const extractSpy = vi
      .spyOn(api, "extractJobDetails")
      .mockResolvedValue(sampleJob);

    const onSaveProfile = vi.fn().mockResolvedValue(undefined);
    const offlineProvider: ProviderMetadata = {
      id: "local-extractive",
      name: "Built-in Offline Matcher",
      description: "Runs locally",
      defaultModel: "extractive-v1",
      suggestedModels: ["extractive-v1"],
      requiresApiKey: false,
      supportsCustomBaseUrl: false,
      defaultBaseUrl: null,
      isOffline: true,
      oauth: null,
    };

    render(
      <TailorModal
        open={true}
        profile={baseProfile}
        activeProviderId="local-extractive"
        defaultLayoutId={DEFAULT_LAYOUT_ID}
        providers={[offlineProvider]}
        providerConfigs={{}}
        keyStatuses={[]}
        oauthStatuses={[]}
        profileReady={true}
        onClose={vi.fn()}
        onSaveProfile={onSaveProfile}
        onGoToProfile={vi.fn()}
        onGoToSettings={vi.fn()}
        onOpenOAuthManageUsage={vi.fn().mockResolvedValue(undefined)}
        onCreated={vi.fn()}
      />
    );

    // Paste job description text and submit Step 1
    fireEvent.click(
      screen.getByRole("button", { name: /Paste job description/i })
    );
    fireEvent.change(screen.getByLabelText("Job description text"), {
      target: {
        value:
          "Senior Full-Stack Engineer at Linear requiring TypeScript, GraphQL, Kubernetes, and Redis.",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    // Step 2: Quick Skill Check-In opens on GraphQL
    await screen.findByText("Quick Skill Check-In");
    expect(screen.getByText(/Skill 1 of 3/i)).toBeInTheDocument();
    expect(screen.getByText("In your work history")).toBeInTheDocument();

    // Confirm GraphQL via keyboard shortcut 'y'
    fireEvent.keyDown(window, { key: "y" });
    expect(screen.getByText(/Skill 2 of 3/i)).toBeInTheDocument();

    // Skip Kubernetes via keyboard shortcut 'n'
    fireEvent.keyDown(window, { key: "n" });
    expect(screen.getByText(/Skill 3 of 3/i)).toBeInTheDocument();

    // Skip Redis via button click -> reaches Summary state
    fireEvent.click(screen.getByRole("button", { name: /Not really/i }));
    await screen.findByText(/1 skill ready to save to your Profile/i);

    // Save confirmed skills and continue to Review
    fireEvent.click(
      screen.getByRole("button", { name: /Save 1 skill & Continue/i })
    );

    await screen.findByText("Review Vacancy & Tailor CV");
    expect(onSaveProfile).toHaveBeenCalledTimes(1);
    const savedProfileArg = onSaveProfile.mock.calls[0][0] as UserProfile;
    expect(savedProfileArg.skills.some((s) => s.name === "GraphQL")).toBe(true);
    expect(savedProfileArg.skills.some((s) => s.name === "Kubernetes")).toBe(false);
    expect(screen.getByText(/Saved 1 skill to your Profile/i)).toBeInTheDocument();

    extractSpy.mockRestore();
  });

  it("skips Skill Check-In automatically when all vacancy skills are already in the Profile", async () => {
    const { api } = await import("../services/api");
    const matchedOnlyJob: JobPosting = {
      ...sampleJob,
      requiredSkills: [
        {
          name: "TypeScript",
          category: "Languages",
          priority: "core",
          context: "TypeScript required.",
        },
      ],
    };
    const extractSpy = vi
      .spyOn(api, "extractJobDetails")
      .mockResolvedValue(matchedOnlyJob);

    const offlineProvider: ProviderMetadata = {
      id: "local-extractive",
      name: "Built-in Offline Matcher",
      description: "Runs locally",
      defaultModel: "extractive-v1",
      suggestedModels: ["extractive-v1"],
      requiresApiKey: false,
      supportsCustomBaseUrl: false,
      defaultBaseUrl: null,
      isOffline: true,
      oauth: null,
    };

    render(
      <TailorModal
        open={true}
        profile={baseProfile}
        activeProviderId="local-extractive"
        defaultLayoutId={DEFAULT_LAYOUT_ID}
        providers={[offlineProvider]}
        providerConfigs={{}}
        keyStatuses={[]}
        oauthStatuses={[]}
        profileReady={true}
        onClose={vi.fn()}
        onSaveProfile={vi.fn().mockResolvedValue(undefined)}
        onGoToProfile={vi.fn()}
        onGoToSettings={vi.fn()}
        onOpenOAuthManageUsage={vi.fn().mockResolvedValue(undefined)}
        onCreated={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Paste job description/i })
    );
    fireEvent.change(screen.getByLabelText("Job description text"), {
      target: { value: "Senior TypeScript Engineer role with great benefits." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await screen.findByText("Review Vacancy & Tailor CV");
    expect(screen.queryByText("Quick Skill Check-In")).not.toBeInTheDocument();

    extractSpy.mockRestore();
  });
});

import { ProfileView } from "../features/profile/ProfileView";

describe("Custom CV Sections (Open Source, Projects, & User-Defined Sections)", () => {
  const cvWithCustomSections: CvDocument = {
    ...sampleCv,
    customSections: [
      {
        sourceId: "sec-oss",
        title: "Open Source",
        included: true,
        items: [
          {
            sourceId: "oss-paperpuff",
            title: "Paperpuff",
            subtitle: "Creator & Maintainer",
            location: "",
            url: "github.com/vmiguellima/paperpuff",
            startDate: "2026-01",
            endDate: null,
            current: true,
            highlights: [
              "Built local-first AI CV tailoring app in Rust, Tauri, and React.",
            ],
            included: true,
          },
          {
            sourceId: "oss-hidden",
            title: "Archived Script",
            subtitle: "",
            location: "",
            url: "",
            startDate: "",
            endDate: null,
            current: false,
            highlights: ["Old utility."],
            included: false,
          },
        ],
      },
      {
        sourceId: "sec-hidden",
        title: "Volunteering",
        included: false,
        items: [
          {
            sourceId: "vol-1",
            title: "Local Meetup",
            subtitle: "Organizer",
            location: "",
            url: "",
            startDate: "",
            endDate: null,
            current: false,
            highlights: ["Organized monthly Rust talks."],
            included: true,
          },
        ],
      },
    ],
  };

  it("lets users create an Open Source custom section in ProfileView and save it", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <ProfileView
        profile={createEmptyProfile()}
        saving={false}
        onSave={onSave}
        onOpenImport={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: /Custom Sections/i }));
    fireEvent.click(screen.getByRole("button", { name: "+ Open Source" }));

    fireEvent.change(screen.getByLabelText("Title / Project name"), {
      target: { value: "Paperpuff" },
    });
    fireEvent.change(screen.getByLabelText("Role / Subtitle (optional)"), {
      target: { value: "Creator & Maintainer" },
    });
    fireEvent.change(screen.getByLabelText("Link / URL (optional)"), {
      target: { value: "github.com/vmiguellima/paperpuff" },
    });
    fireEvent.change(screen.getByLabelText("Paperpuff highlight 1"), {
      target: { value: "Engineered local-first AI CV tailoring with Rust and React." },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    await screen.findByRole("button", { name: "Save profile" });
    expect(screen.getByRole("button", { name: "Save profile" })).toBeDisabled();
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        customSections: [
          expect.objectContaining({
            title: "Open Source",
            items: [
              expect.objectContaining({
                title: "Paperpuff",
                subtitle: "Creator & Maintainer",
                url: "github.com/vmiguellima/paperpuff",
                highlights: [
                  "Engineered local-first AI CV tailoring with Rust and React.",
                ],
              }),
            ],
          }),
        ],
      })
    );
  });

  it("renders included custom sections and hides excluded sections/items in both built-in layouts", () => {
    const { unmount } = render(
      <ClassicEditorialLayout document={cvWithCustomSections} pageSize="a4" />
    );
    expect(screen.getByText("Open Source")).toBeInTheDocument();
    expect(screen.getByText("Paperpuff")).toBeInTheDocument();
    expect(screen.getByText(/Creator & Maintainer · github.com\/vmiguellima\/paperpuff/)).toBeInTheDocument();
    expect(screen.queryByText("Archived Script")).not.toBeInTheDocument();
    expect(screen.queryByText("Volunteering")).not.toBeInTheDocument();
    unmount();

    render(<ModernExecutiveLayout document={cvWithCustomSections} pageSize="a4" />);
    expect(screen.getByText("Open Source")).toBeInTheDocument();
    expect(screen.getByText("Paperpuff")).toBeInTheDocument();
    expect(screen.queryByText("Archived Script")).not.toBeInTheDocument();
    expect(screen.queryByText("Volunteering")).not.toBeInTheDocument();
  });

  it("supports toggling and editing custom section highlights in CvEditorPanel", () => {
    const onChange = vi.fn();
    render(<CvEditorPanel cv={cvWithCustomSections} onChange={onChange} />);

    const bulletInput = screen.getByLabelText("Paperpuff bullet 1");
    fireEvent.change(bulletInput, {
      target: { value: "Rephrased highlight tailored to target vacancy." },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        customSections: expect.arrayContaining([
          expect.objectContaining({
            sourceId: "sec-oss",
            items: expect.arrayContaining([
              expect.objectContaining({
                sourceId: "oss-paperpuff",
                highlights: ["Rephrased highlight tailored to target vacancy."],
              }),
            ]),
          }),
        ]),
      })
    );
  });

  it("merges imported custom sections without duplicating matching entries", () => {
    const existing: UserProfile = {
      ...createEmptyProfile(),
      customSections: [
        {
          id: "sec-existing",
          title: "Open Source",
          items: [
            {
              id: "item-1",
              title: "Paperpuff",
              subtitle: "Creator",
              location: "",
              url: "github.com/vmiguellima/paperpuff",
              startDate: "2026-01",
              endDate: null,
              current: true,
              summary: "",
              highlights: ["Existing highlight"],
              technologies: [],
            },
          ],
        },
      ],
    };

    const imported: UserProfile = {
      ...createEmptyProfile(),
      customSections: [
        {
          id: "sec-imp-1",
          title: "open source",
          items: [
            {
              id: "imp-dup",
              title: "Paperpuff",
              subtitle: "Creator",
              location: "",
              url: "github.com/vmiguellima/paperpuff",
              startDate: "2026-01",
              endDate: null,
              current: true,
              summary: "",
              highlights: ["Duplicate highlight"],
              technologies: [],
            },
            {
              id: "imp-new",
              title: "CrateX",
              subtitle: "Contributor",
              location: "",
              url: "github.com/example/cratex",
              startDate: "2025-05",
              endDate: null,
              current: false,
              summary: "",
              highlights: ["Added async streaming support."],
              technologies: [],
            },
          ],
        },
      ],
    };

    const selection = createDefaultSelection(imported);
    const { profile, stats } = applyImportedProfile(existing, imported, selection, "merge");

    expect(profile.customSections).toHaveLength(1);
    expect(profile.customSections?.[0].items).toHaveLength(2);
    expect(stats.customSectionsAdded).toBe(1);
    expect(formatImportToast(stats)).toContain("1 custom entry");
  });
});

import {
  buildGeneralCvDocument,
  hasExportableProfileContent,
} from "../features/general-cv/generalCvBuilder";
import { GeneralCvView } from "../features/general-cv/GeneralCvView";
import { buildGeneralCvPdfFilename } from "../services/api";

describe("General CV Export Workspace", () => {
  const richProfile: UserProfile = {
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
    summary: "Local-first systems engineer focused on calm, reliable desktop software.",
    experiences: [
      {
        id: "exp-1",
        role: "Senior Software Engineer",
        company: "Keystone Labs",
        location: "London",
        startDate: "2022-04",
        endDate: null,
        current: true,
        summary: "Fallback experience summary",
        highlights: ["Built encrypted SQLite persistence layer in Rust."],
        technologies: ["Rust", "SQLite"],
      },
      {
        id: "exp-2",
        role: "Software Engineer",
        company: "Orbit Co",
        location: "Bristol",
        startDate: "2019-06",
        endDate: "2022-03",
        current: false,
        summary: "Maintained internal distributed services.",
        highlights: [],
        technologies: ["Go"],
      },
    ],
    education: [
      {
        id: "edu-1",
        degree: "BEng",
        fieldOfStudy: "Software Engineering",
        institution: "University of Bristol",
        location: "Bristol",
        startDate: "2015",
        endDate: "2019",
        honors: "First Class Honours",
        highlights: [],
      },
    ],
    skills: [
      { id: "sk-1", name: "Rust", category: "Languages", proficiency: "Expert" },
      { id: "sk-2", name: "TypeScript", category: "Languages", proficiency: "Expert" },
    ],
    languages: [
      { id: "lang-1", name: "English", proficiency: "Native" },
    ],
    customSections: [
      {
        id: "sec-oss",
        title: "Open Source",
        items: [
          {
            id: "oss-1",
            title: "Paperpuff",
            subtitle: "Maintainer",
            location: "",
            url: "github.com/vmiguellima/paperpuff",
            startDate: "2026-01",
            endDate: null,
            current: true,
            summary: "Local-first CV tool.",
            highlights: [],
            technologies: ["Rust", "React"],
          },
        ],
      },
    ],
    updatedAt: "2026-12-09T10:00:00Z",
  };

  it("builds a complete generalistic CvDocument from UserProfile and clean PDF filenames", () => {
    expect(hasExportableProfileContent(createEmptyProfile())).toBe(false);
    expect(hasExportableProfileContent(richProfile)).toBe(true);

    const doc = buildGeneralCvDocument(richProfile);
    expect(doc.contact.fullName).toBe("Nadia Al-Mansoor");
    expect(doc.contact.headline).toBe("");
    expect(doc.targetRole).toBe("Staff Systems Engineer");
    expect(doc.summary).toBe(richProfile.summary);
    expect(doc.experiences).toHaveLength(2);
    expect(doc.experiences.every((e) => e.included)).toBe(true);
    expect(doc.experiences[1].highlights).toEqual(["Maintained internal distributed services."]);
    expect(doc.customSections?.[0].items[0].highlights).toEqual(["Local-first CV tool."]);
    expect(doc.skills.every((s) => s.included)).toBe(true);
    expect(doc.languages.every((l) => l.included)).toBe(true);

    expect(buildGeneralCvPdfFilename("Nadia Al-Mansoor")).toBe("Nadia_Al_Mansoor_CV.pdf");
    expect(buildGeneralCvPdfFilename("  ")).toBe("Paperpuff_CV.pdf");
  });

  it("shows an empty state when the user has not set up their Profile yet", () => {
    const onOpenProfile = vi.fn();
    const onImportCv = vi.fn();
    const emptyProfile = createEmptyProfile();

    render(
      <GeneralCvView
        profile={emptyProfile}
        document={buildGeneralCvDocument(emptyProfile)}
        isCustomized={false}
        profileOutOfSync={false}
        layoutId={DEFAULT_LAYOUT_ID}
        pageSize="a4"
        onDocumentChange={vi.fn()}
        onResetToProfile={vi.fn()}
        onLayoutChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onOpenProfile={onOpenProfile}
        onImportCv={onImportCv}
        onNotify={vi.fn()}
      />
    );

    expect(
      screen.getByText("Set up your Profile to export a General CV")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Prefill from existing CV/i }));
    expect(onImportCv).toHaveBeenCalledTimes(1);
  });

  it("renders live general CV preview, supports curation, shows sync banner, and exports PDF", async () => {
    const exportSpy = vi
      .spyOn(api, "exportCvPdf")
      .mockResolvedValue("/tmp/Nadia_Al_Mansoor_CV.pdf");
    const onDocumentChange = vi.fn();
    const onResetToProfile = vi.fn();
    const onNotify = vi.fn();
    const doc = buildGeneralCvDocument(richProfile);

    render(
      <GeneralCvView
        profile={richProfile}
        document={doc}
        isCustomized={true}
        profileOutOfSync={true}
        layoutId={DEFAULT_LAYOUT_ID}
        pageSize="a4"
        onDocumentChange={onDocumentChange}
        onResetToProfile={onResetToProfile}
        onLayoutChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onOpenProfile={vi.fn()}
        onImportCv={vi.fn()}
        onNotify={onNotify}
      />
    );

    expect(screen.getByLabelText("Professional headline")).toHaveValue("Staff Systems Engineer");
    expect(screen.getByLabelText("Professional summary")).toHaveValue(richProfile.summary);
    expect(screen.getByText("Nadia Al-Mansoor")).toBeInTheDocument();
    expect(screen.getByText("Your master Profile was updated.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Professional headline"), {
      target: { value: "Principal Engineer" },
    });
    expect(onDocumentChange).toHaveBeenCalledWith(
      expect.objectContaining({ targetRole: "Principal Engineer" })
    );

    fireEvent.click(screen.getByRole("button", { name: /Sync from Profile/i }));
    expect(onResetToProfile).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
    await waitFor(() => {
      expect(exportSpy).toHaveBeenCalledWith(
        doc,
        DEFAULT_LAYOUT_ID,
        "a4",
        "Nadia_Al_Mansoor_CV.pdf",
        "Export General CV as PDF"
      );
      expect(onNotify).toHaveBeenCalledWith(
        "Exported general CV PDF to /tmp/Nadia_Al_Mansoor_CV.pdf"
      );
      expect(screen.getByRole("button", { name: /Export PDF/i })).toBeEnabled();
    });

    exportSpy.mockRestore();
  });

  it("saves unsaved profile edits before opening General CV from ProfileView", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onOpenGeneralCv = vi.fn();

    render(
      <ProfileView
        profile={richProfile}
        saving={false}
        onSave={onSave}
        onOpenImport={vi.fn()}
        onOpenGeneralCv={onOpenGeneralCv}
      />
    );

    const summaryTextarea = screen.getByDisplayValue(richProfile.summary);
    fireEvent.change(summaryTextarea, {
      target: { value: "Updated general career summary." },
    });

    fireEvent.click(screen.getByRole("button", { name: /Export CV/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ summary: "Updated general career summary." })
      );
      expect(onOpenGeneralCv).toHaveBeenCalledTimes(1);
    });
  });
});


