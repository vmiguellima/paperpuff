import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApplicationWorkspace } from "../features/applications/ApplicationWorkspace";
import { buildGeneralCvDocument } from "../features/cv/cvDocumentBuilder";
import { CvEditorPanel } from "../features/cv/CvEditorPanel";
import {
  applyLanguagePresetToDocument,
  CV_LANGUAGE_PRESETS,
  resolveCvLabels,
} from "../features/cv/cvLanguages";
import { GeneralCvView } from "../features/general-cv/GeneralCvView";
import { useGeneralCvSession } from "../features/general-cv/useGeneralCvSession";
import { ProfileView } from "../features/profile/ProfileView";
import { TailorModal } from "../features/tailor/TailorModal";
import { ClassicEditorialLayout } from "../layouts/classic-editorial/ClassicEditorialLayout";
import { ModernExecutiveLayout } from "../layouts/modern-executive/ModernExecutiveLayout";
import { DEFAULT_LAYOUT_ID } from "../layouts/registry";
import { api, buildGeneralCvPdfFilename } from "../services/api";
import type {
  ApplicationRecord,
  CvDocument,
  GeneralCvRecord,
  ProfileRecord,
  ProviderMetadata,
  TranslatedProfileResult,
  TranslationProgressEvent,
  UserProfile,
} from "../types/domain";

const sampleProfile: UserProfile = {
  contact: {
    fullName: "Inês Ferreira",
    headline: "Senior Product Engineer",
    email: "ines@example.com",
    phone: "+351 912 345 678",
    location: "Lisbon, Portugal",
    website: "ines.dev",
    linkedin: "linkedin.com/in/ines",
    github: "github.com/ines",
  },
  summary: "Product-focused engineer building calm local-first software.",
  experiences: [
    {
      id: "exp-1",
      role: "Senior Software Engineer",
      company: "Atlantic Labs",
      location: "Lisbon",
      startDate: "2023-01",
      endDate: null,
      current: true,
      summary: "",
      highlights: ["Shipped encrypted desktop workflows in Rust and React."],
      technologies: ["Rust", "React"],
    },
  ],
  education: [
    {
      id: "edu-1",
      degree: "MSc",
      fieldOfStudy: "Computer Science",
      institution: "Instituto Superior Técnico",
      location: "Lisbon",
      startDate: "2017",
      endDate: "2022",
      honors: "With Distinction",
      highlights: [],
    },
  ],
  skills: [
    { id: "sk-1", name: "TypeScript", category: "Languages", proficiency: null },
    { id: "sk-2", name: "Leadership", category: "", proficiency: null },
  ],
  languages: [
    { id: "lang-1", name: "Portuguese", proficiency: "Native" },
    { id: "lang-2", name: "English", proficiency: "Fluent" },
  ],
  customSections: [
    {
      id: "sec-oss",
      title: "Open Source",
      items: [
        {
          id: "oss-1",
          title: "Paperpuff",
          subtitle: "Contributor",
          location: "",
          url: "github.com/vmiguellima/paperpuff",
          startDate: "2026-01",
          endDate: null,
          current: true,
          summary: "",
          highlights: ["Added multilingual CV support."],
          technologies: [],
        },
      ],
    },
  ],
  updatedAt: "2026-12-13T10:00:00Z",
};

const samplePtProfile: UserProfile = {
  ...sampleProfile,
  contact: {
    ...sampleProfile.contact,
    headline: "Engenheira de Produto Sénior",
    location: "Lisboa, Portugal",
  },
  summary: "Engenheira focada em produto a construir software local-first.",
  experiences: [
    {
      ...sampleProfile.experiences[0],
      role: "Engenheira de Software Sénior",
      location: "Lisboa",
      highlights: ["Desenvolveu fluxos desktop encriptados em Rust e React."],
    },
  ],
  updatedAt: "2026-12-14T10:00:00Z",
};

const sampleProfileRecords: ProfileRecord[] = [
  {
    id: "prof-en",
    languageCode: "en",
    languageName: "English",
    isPrimary: true,
    profile: sampleProfile,
    createdAt: "2026-12-13T10:00:00Z",
    updatedAt: "2026-12-13T10:00:00Z",
  },
  {
    id: "prof-pt",
    languageCode: "pt",
    languageName: "Português",
    isPrimary: false,
    profile: samplePtProfile,
    createdAt: "2026-12-14T10:00:00Z",
    updatedAt: "2026-12-14T10:00:00Z",
  },
];

const openAiProvider: ProviderMetadata = {
  id: "openai",
  name: "OpenAI (ChatGPT)",
  description: "OpenAI API",
  defaultModel: "gpt-4o-mini",
  suggestedModels: ["gpt-4o-mini"],
  requiresApiKey: true,
  supportsCustomBaseUrl: true,
  defaultBaseUrl: "https://api.openai.com/v1",
  isOffline: false,
  oauth: null,
};

const offlineProvider: ProviderMetadata = {
  id: "local-extractive",
  name: "Built-in Offline Matcher",
  description: "Offline matcher",
  defaultModel: "extractive-v1",
  suggestedModels: ["extractive-v1"],
  requiresApiKey: false,
  supportsCustomBaseUrl: false,
  defaultBaseUrl: null,
  isOffline: true,
  oauth: null,
};

describe("Multilingual CV labels, filenames, and layouts", () => {
  it("resolves partial labels cleanly and appends language suffix only for non-English PDF filenames", () => {
    const resolved = resolveCvLabels({
      experience: "Experiência Profissional",
      present: "Atual",
    });
    expect(resolved.experience).toBe("Experiência Profissional");
    expect(resolved.present).toBe("Atual");
    expect(resolved.education).toBe("Education");
    expect(resolved.coreSkills).toBe("Core");

    expect(buildGeneralCvPdfFilename("Inês Ferreira", "en")).toBe("Ines_Ferreira_CV.pdf");
    expect(buildGeneralCvPdfFilename("Inês Ferreira", "pt")).toBe("Ines_Ferreira_CV_PT.pdf");
    expect(buildGeneralCvPdfFilename("Inês Ferreira", "de")).toBe("Ines_Ferreira_CV_DE.pdf");
  });

  it("renders localized headings, Present label, and default skill group in both ClassicEditorial and ModernExecutive layouts", () => {
    const base = buildGeneralCvDocument(sampleProfile);
    const ptDoc = applyLanguagePresetToDocument(base, "pt");

    const { unmount } = render(
      <ClassicEditorialLayout document={ptDoc} pageSize="a4" />
    );
    expect(screen.getByRole("heading", { name: "Perfil" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Experiência" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Formação" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Competências" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Idiomas" })).toBeInTheDocument();
    expect(screen.getAllByText(/2023-01 – Atual/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Principais:/)).toBeInTheDocument();
    unmount();

    render(<ModernExecutiveLayout document={ptDoc} pageSize="a4" />);
    expect(screen.getByRole("heading", { name: "Contacto" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Experiência" })).toBeInTheDocument();
    expect(screen.getByText("Principais")).toBeInTheDocument();
    expect(screen.getAllByText(/2023-01 – Atual/).length).toBeGreaterThan(0);
  });
});

describe("CvEditorPanel discreet manual editing", () => {
  it("keeps section header fields collapsed by default and allows editing headers, roles, education, skills, and languages inline", () => {
    let currentDoc: CvDocument = buildGeneralCvDocument(sampleProfile);
    const handleChange = vi.fn((next: CvDocument) => {
      currentDoc = next;
    });

    const { rerender } = render(
      <CvEditorPanel cv={currentDoc} mode="general" onChange={handleChange} />
    );

    // Collapsed by default — zero clutter
    expect(screen.queryByLabelText("Experience heading")).not.toBeInTheDocument();

    // Expand section headers & labels disclosure
    fireEvent.click(screen.getByRole("button", { name: /Section headers & labels/i }));
    const expHeadingInput = screen.getByLabelText("Experience heading");
    fireEvent.change(expHeadingInput, { target: { value: "Percurso Profissional" } });
    expect(currentDoc.labels?.experience).toBe("Percurso Profissional");

    rerender(<CvEditorPanel cv={currentDoc} mode="general" onChange={handleChange} />);

    // Edit experience role inline
    fireEvent.click(screen.getByRole("button", { name: /Edit Senior Software Engineer details/i }));
    fireEvent.change(screen.getByLabelText("Role title"), {
      target: { value: "Engenheira de Software Sénior" },
    });
    expect(currentDoc.experiences[0].role).toBe("Engenheira de Software Sénior");

    rerender(<CvEditorPanel cv={currentDoc} mode="general" onChange={handleChange} />);

    // Edit education degree inline
    fireEvent.click(screen.getByRole("button", { name: /Edit MSc details/i }));
    fireEvent.change(screen.getByLabelText("Degree"), {
      target: { value: "Mestrado" },
    });
    expect(currentDoc.education[0].degree).toBe("Mestrado");

    rerender(<CvEditorPanel cv={currentDoc} mode="general" onChange={handleChange} />);

    // Edit language proficiency inline
    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    fireEvent.click(editButtons[editButtons.length - 1]);
    fireEvent.change(screen.getByLabelText("Proficiency lang-1"), {
      target: { value: "Nativo" },
    });
    expect(currentDoc.languages[0].proficiency).toBe("Nativo");
  });
});

describe("ProfileView multilingual management & AI profile translation", () => {
  it("switches profile languages, adds an AI-translated language profile with live progress, and confirms deletion", async () => {
    let emitProgress: ((evt: TranslationProgressEvent) => void) | null = null;
    let resolveTranslation: ((res: TranslatedProfileResult) => void) | null = null;

    const progressSpy = vi
      .spyOn(api, "onCvTranslationProgress")
      .mockImplementation(async (handler) => {
        emitProgress = handler;
        return () => {
          emitProgress = null;
        };
      });
    const translateSpy = vi.spyOn(api, "translateProfile").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveTranslation = resolve;
        })
    );

    const onSelectProfile = vi.fn();
    const onCreateLanguageProfile = vi.fn();
    const onDeleteProfile = vi.fn();

    render(
      <ProfileView
        profile={sampleProfile}
        profiles={sampleProfileRecords}
        activeProfileId="prof-en"
        activeLanguageCode="en"
        activeLanguageName="English"
        saving={false}
        activeProviderId="openai"
        providers={[openAiProvider]}
        providerConfigs={{ openai: { model: "gpt-4o-mini", baseUrl: null } }}
        keyStatuses={[
          { providerId: "openai", configured: true, storageBackend: "OS Keyring" },
        ]}
        oauthStatuses={[]}
        onSave={vi.fn().mockResolvedValue(undefined)}
        onSelectProfile={onSelectProfile}
        onCreateLanguageProfile={onCreateLanguageProfile}
        onDeleteProfile={onDeleteProfile}
        onOpenImport={vi.fn()}
      />
    );

    // Switch to Portuguese saved profile
    fireEvent.click(screen.getByRole("button", { name: /Profile language: English/i }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Português" }));
    expect(onSelectProfile).toHaveBeenCalledWith("prof-pt");

    // Add a new language profile with AI translation (defaults to next unused preset, e.g. Español)
    fireEvent.click(screen.getByRole("button", { name: /Profile language: English/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Add profile language/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /Translate from English with AI/i })
    );

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    await waitFor(() => {
      expect(emitProgress).not.toBeNull();
    });

    act(() => {
      emitProgress?.({
        stage: "translating",
        message: "Translating work experience…",
        detail: "OpenAI (gpt-4o-mini) · 1.2k chars received",
        percent: 62,
        completedSections: ["Summary", "Experience"],
      });
    });

    expect(screen.getByText("Translating work experience…")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "62");
    expect(screen.getByText("✓ Summary")).toBeInTheDocument();

    act(() => {
      resolveTranslation?.({
        profile: samplePtProfile,
        suggestedLabels: CV_LANGUAGE_PRESETS.find((p) => p.code === "es")!.labels,
        providerUsed: "OpenAI (gpt-4o-mini)",
      });
    });

    await waitFor(() => {
      expect(translateSpy).toHaveBeenCalledTimes(1);
      expect(onCreateLanguageProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          languageCode: "es",
          action: "ai",
          providerUsed: "OpenAI (gpt-4o-mini)",
        })
      );
    });

    // Confirm deletion of Portuguese profile
    fireEvent.click(screen.getByRole("button", { name: /Profile language: English/i }));
    fireEvent.click(screen.getByRole("button", { name: /Delete Português profile/i }));
    expect(screen.getByText("Delete Português profile?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete profile" }));
    expect(onDeleteProfile).toHaveBeenCalledWith(sampleProfileRecords[1]);

    progressSpy.mockRestore();
    translateSpy.mockRestore();
  });
});

describe("GeneralCvView, useGeneralCvSession & ApplicationWorkspace multilingual flow", () => {
  it("switches General CV to a saved Profile language and keeps header customization", () => {
    const enDoc = buildGeneralCvDocument(sampleProfile);
    const onSelectProfileLanguage = vi.fn();
    const onSwitchHeadersLanguage = vi.fn();
    const onOpenAddProfileLanguage = vi.fn();

    render(
      <GeneralCvView
        profile={sampleProfile}
        profiles={sampleProfileRecords}
        document={enDoc}
        isCustomized={false}
        profileOutOfSync={false}
        layoutId={DEFAULT_LAYOUT_ID}
        pageSize="a4"
        activeLanguageCode="en"
        activeLanguageName="English"
        onDocumentChange={vi.fn()}
        onSelectProfileLanguage={onSelectProfileLanguage}
        onSwitchHeadersLanguage={onSwitchHeadersLanguage}
        onOpenAddProfileLanguage={onOpenAddProfileLanguage}
        onResetToProfile={vi.fn()}
        onLayoutChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onOpenProfile={vi.fn()}
        onImportCv={vi.fn()}
        onNotify={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /CV language: English/i }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Português" }));
    expect(onSelectProfileLanguage).toHaveBeenCalledWith("pt");

    fireEvent.click(screen.getByRole("button", { name: /CV language: English/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Add language in Profile/i }));
    expect(onOpenAddProfileLanguage).toHaveBeenCalledTimes(1);
  });

  it("auto-syncs uncustomized General CV from updated language Profile while preserving saved custom headers", async () => {
    const customPtLabels = {
      ...CV_LANGUAGE_PRESETS.find((p) => p.code === "pt")!.labels,
      experience: "Percurso Profissional",
    };
    const savedPtGeneralCv: GeneralCvRecord = {
      id: "gen-pt",
      languageCode: "pt",
      languageName: "Português",
      isPrimary: true,
      document: {
        ...buildGeneralCvDocument(samplePtProfile),
        language: "pt",
        labels: customPtLabels,
      },
      layoutId: DEFAULT_LAYOUT_ID,
      pageSize: "a4",
      contentCustomized: false,
      profileUpdatedAt: samplePtProfile.updatedAt,
      createdAt: "2026-12-14T10:00:00Z",
      updatedAt: "2026-12-14T10:00:00Z",
    };

    const { result, rerender } = renderHook(
      ({ profiles }) =>
        useGeneralCvSession({
          profile: sampleProfile,
          profiles,
          defaultLayoutId: DEFAULT_LAYOUT_ID,
          defaultPageSize: "a4",
          savedGeneralCvs: [savedPtGeneralCv],
          onNotify: vi.fn(),
        }),
      { initialProps: { profiles: sampleProfileRecords } }
    );

    expect(result.current.activeLanguageCode).toBe("pt");
    expect(result.current.document.summary).toBe(samplePtProfile.summary);
    expect(result.current.document.labels?.experience).toBe("Percurso Profissional");
    expect(result.current.isCustomized).toBe(false);

    // Edit Portuguese profile -> General CV updates automatically while preserving custom header!
    const updatedPtRecords: ProfileRecord[] = [
      sampleProfileRecords[0],
      {
        ...sampleProfileRecords[1],
        updatedAt: "2026-12-15T10:00:00Z",
        profile: {
          ...samplePtProfile,
          summary: "Novo resumo em português atualizado no Profile.",
          updatedAt: "2026-12-15T10:00:00Z",
        },
      },
    ];
    rerender({ profiles: updatedPtRecords });

    expect(result.current.document.summary).toBe(
      "Novo resumo em português atualizado no Profile."
    );
    expect(result.current.document.labels?.experience).toBe("Percurso Profissional");
    expect(result.current.profileOutOfSync).toBe(false);
  });

  it("lets users switch tailored application CV headers offline and marks Save CV changes dirty", () => {
    const app: ApplicationRecord = {
      id: "app-1",
      job: {
        url: "https://example.com/job",
        title: "Frontend Engineer",
        company: "LusoTech",
        location: "Lisboa",
        employmentType: "Full-time",
        description: "Build web apps.",
        requirements: [],
        responsibilities: [],
        fetchedAt: "2026-12-13T10:00:00Z",
      },
      tailoredCv: buildGeneralCvDocument(sampleProfile),
      layoutId: DEFAULT_LAYOUT_ID,
      groundingReport: {
        matchedStrengths: [],
        missingRequirements: [],
        integrityNotes: [],
        verifiedSourceCount: 1,
      },
      status: "draft",
      appliedDate: "2026-12-13",
      notes: "",
      providerUsed: "Offline",
      createdAt: "2026-12-13T10:00:00Z",
      updatedAt: "2026-12-13T10:00:00Z",
    };

    const onNotify = vi.fn();
    render(
      <ApplicationWorkspace
        application={app}
        defaultPageSize="a4"
        onBack={vi.fn()}
        onUpdated={vi.fn()}
        onNotify={onNotify}
      />
    );

    const saveBtn = screen.getByRole("button", { name: "Saved" });
    expect(saveBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /CV language: English/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Português" }));

    expect(
      screen.getAllByRole("heading", { name: "Experiência" }).length
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("button", { name: "Save CV changes" })).toBeEnabled();
  });
});

describe("TailorModal target CV language selection", () => {
  it("passes selected language profile code and saved General CV header translations when creating a tailored application", async () => {
    const customPtLabels = {
      ...CV_LANGUAGE_PRESETS.find((p) => p.code === "pt")!.labels,
      experience: "Percurso Profissional",
    };
    const savedPtGeneralCv: GeneralCvRecord = {
      id: "gen-pt",
      languageCode: "pt",
      languageName: "Português",
      isPrimary: false,
      document: {
        ...buildGeneralCvDocument(samplePtProfile),
        language: "pt",
        labels: customPtLabels,
      },
      layoutId: DEFAULT_LAYOUT_ID,
      pageSize: "a4",
      contentCustomized: false,
      createdAt: "2026-12-14T10:00:00Z",
      updatedAt: "2026-12-14T10:00:00Z",
    };

    const extractSpy = vi.spyOn(api, "extractJobDetails").mockResolvedValue({
      url: "",
      title: "Engenheira de Software",
      company: "LusoTech",
      location: "Lisboa",
      employmentType: "Tempo inteiro",
      description: "Desenvolvimento em TypeScript e React.",
      requirements: ["TypeScript"],
      responsibilities: ["Construir interfaces web"],
      requiredSkills: [],
      fetchedAt: "2026-12-30T00:00:00Z",
    });

    const createdRecord: ApplicationRecord = {
      id: "app-pt-1",
      job: {
        url: "",
        title: "Engenheira de Software",
        company: "LusoTech",
        location: "Lisboa",
        employmentType: "Tempo inteiro",
        description: "Desenvolvimento em TypeScript e React.",
        requirements: ["TypeScript"],
        responsibilities: ["Construir interfaces web"],
        fetchedAt: "2026-12-30T00:00:00Z",
      },
      tailoredCv: {
        ...buildGeneralCvDocument(samplePtProfile),
        language: "pt",
        labels: customPtLabels,
      },
      layoutId: DEFAULT_LAYOUT_ID,
      groundingReport: {
        matchedStrengths: [],
        missingRequirements: [],
        integrityNotes: [],
        verifiedSourceCount: 1,
      },
      status: "draft",
      appliedDate: "2026-12-30",
      notes: "",
      providerUsed: "Offline",
      createdAt: "2026-12-30T00:00:00Z",
      updatedAt: "2026-12-30T00:00:00Z",
    };

    const createSpy = vi
      .spyOn(api, "createTailoredApplication")
      .mockResolvedValue(createdRecord);
    const onCreated = vi.fn();

    render(
      <TailorModal
        open={true}
        profile={sampleProfile}
        profiles={sampleProfileRecords}
        savedGeneralCvs={[savedPtGeneralCv]}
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
        onAddProfileLanguage={vi.fn()}
        onGoToSettings={vi.fn()}
        onOpenOAuthManageUsage={vi.fn().mockResolvedValue(undefined)}
        onCreated={onCreated}
      />
    );

    // Select Português as CV language
    const langTrigger = document.getElementById("tailor-language-select")!;
    fireEvent.click(langTrigger);
    fireEvent.click(screen.getByRole("option", { name: /Português/i }));

    expect(
      screen.getByText(
        /Loads your Português profile and applies your saved General CV headers/i
      )
    ).toBeInTheDocument();

    // Paste job description and continue
    fireEvent.click(
      screen.getByRole("button", { name: /Paste job description/i })
    );
    fireEvent.change(screen.getByLabelText("Job description text"), {
      target: {
        value:
          "Vaga para Engenheira de Software em Lisboa com experiência em TypeScript e React.",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Generate tailored CV" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Generate tailored CV" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Engenheira de Software" }),
        DEFAULT_LAYOUT_ID,
        "local-extractive",
        "pt",
        customPtLabels
      );
      expect(onCreated).toHaveBeenCalledWith(createdRecord);
    });

    extractSpy.mockRestore();
    createSpy.mockRestore();
  });
});
