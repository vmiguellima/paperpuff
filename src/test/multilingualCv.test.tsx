import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
import { ClassicEditorialLayout } from "../layouts/classic-editorial/ClassicEditorialLayout";
import { ModernExecutiveLayout } from "../layouts/modern-executive/ModernExecutiveLayout";
import { DEFAULT_LAYOUT_ID } from "../layouts/registry";
import { api, buildGeneralCvPdfFilename } from "../services/api";
import type {
  ApplicationRecord,
  CvDocument,
  GeneralCvRecord,
  ProviderMetadata,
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

describe("GeneralCvView & ApplicationWorkspace language menu and AI translation", () => {
  it("switches headers offline, opens Add language modal, and creates manual or AI-translated General CVs", async () => {
    const enDoc = buildGeneralCvDocument(sampleProfile);
    const ptPreset = CV_LANGUAGE_PRESETS.find((p) => p.code === "pt")!;
    const savedVersions: GeneralCvRecord[] = [
      {
        id: "gen-en",
        languageCode: "en",
        languageName: "English",
        isPrimary: true,
        document: { ...enDoc, language: "en" },
        layoutId: DEFAULT_LAYOUT_ID,
        pageSize: "a4",
        createdAt: "2026-12-13T10:00:00Z",
        updatedAt: "2026-12-13T10:00:00Z",
      },
      {
        id: "gen-pt",
        languageCode: "pt",
        languageName: "Português",
        isPrimary: false,
        document: { ...enDoc, language: "pt", labels: ptPreset.labels },
        layoutId: DEFAULT_LAYOUT_ID,
        pageSize: "a4",
        createdAt: "2026-12-13T10:05:00Z",
        updatedAt: "2026-12-13T10:05:00Z",
      },
    ];

    const onSelectVersion = vi.fn();
    const onCreateLanguageVersion = vi.fn();
    const onSwitchHeadersLanguage = vi.fn();
    const onNotify = vi.fn();

    const translateSpy = vi.spyOn(api, "translateCvDocument").mockResolvedValue({
      document: {
        ...enDoc,
        targetRole: "Engenheira de Produto Sénior",
        language: "de",
        labels: CV_LANGUAGE_PRESETS.find((p) => p.code === "de")!.labels,
      },
      providerUsed: "OpenAI (gpt-4o-mini)",
    });

    render(
      <GeneralCvView
        profile={sampleProfile}
        document={enDoc}
        isCustomized={true}
        profileOutOfSync={false}
        layoutId={DEFAULT_LAYOUT_ID}
        pageSize="a4"
        savedVersions={savedVersions}
        activeVersionId="gen-en"
        activeLanguageCode="en"
        activeLanguageName="English"
        activeProviderId="openai"
        providers={[openAiProvider]}
        providerConfigs={{ openai: { model: "gpt-4o-mini", baseUrl: null } }}
        keyStatuses={[
          { providerId: "openai", configured: true, storageBackend: "OS Keyring" },
        ]}
        oauthStatuses={[]}
        onDocumentChange={vi.fn()}
        onSwitchHeadersLanguage={onSwitchHeadersLanguage}
        onCreateLanguageVersion={onCreateLanguageVersion}
        onSelectVersion={onSelectVersion}
        onDeleteVersion={vi.fn()}
        onResetToProfile={vi.fn()}
        onLayoutChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onOpenProfile={vi.fn()}
        onImportCv={vi.fn()}
        onNotify={onNotify}
      />
    );

    // Open discreet language menu and switch to saved Portuguese version
    fireEvent.click(screen.getByRole("button", { name: /CV language: English/i }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Português" }));
    expect(onSelectVersion).toHaveBeenCalledWith("gen-pt");

    // Re-open menu and trigger "+ Add another language CV…" -> Translate with AI
    fireEvent.click(screen.getByRole("button", { name: /CV language: English/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Add another language CV/i }));

    fireEvent.click(screen.getByRole("button", { name: /Translate with AI/i }));
    await waitFor(() => {
      expect(translateSpy).toHaveBeenCalledTimes(1);
      expect(onCreateLanguageVersion).toHaveBeenCalledWith(
        expect.objectContaining({
          usedAi: true,
          providerUsed: "OpenAI (gpt-4o-mini)",
        })
      );
    });

    translateSpy.mockRestore();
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

  it("displays live translation progress, section pills, and streamed details while translating", async () => {
    const enDoc = buildGeneralCvDocument(sampleProfile);
    let emitProgress: ((evt: import("../types/domain").TranslationProgressEvent) => void) | null =
      null;
    let resolveTranslation: ((res: import("../types/domain").TranslatedCvResult) => void) | null =
      null;

    const progressSpy = vi
      .spyOn(api, "onCvTranslationProgress")
      .mockImplementation(async (handler) => {
        emitProgress = handler;
        return () => {
          emitProgress = null;
        };
      });
    const translateSpy = vi.spyOn(api, "translateCvDocument").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveTranslation = resolve;
        })
    );

    const onCreate = vi.fn();
    render(
      <GeneralCvView
        profile={sampleProfile}
        document={enDoc}
        isCustomized={false}
        profileOutOfSync={false}
        layoutId={DEFAULT_LAYOUT_ID}
        pageSize="a4"
        activeProviderId="openai"
        providers={[openAiProvider]}
        providerConfigs={{ openai: { model: "gpt-4o-mini", baseUrl: null } }}
        keyStatuses={[
          { providerId: "openai", configured: true, storageBackend: "OS Keyring" },
        ]}
        oauthStatuses={[]}
        onDocumentChange={vi.fn()}
        onCreateLanguageVersion={onCreate}
        onResetToProfile={vi.fn()}
        onLayoutChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onOpenProfile={vi.fn()}
        onImportCv={vi.fn()}
        onNotify={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /CV language: English/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Add another language CV/i }));
    fireEvent.click(screen.getByRole("button", { name: /Translate with AI/i }));

    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByText(/Preparing CV sections/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(emitProgress).not.toBeNull();
    });

    const { act } = await import("@testing-library/react");
    act(() => {
      emitProgress?.({
        stage: "translating",
        message: "Translating work experience…",
        detail: "OpenAI (gpt-4o-mini) · 1.4k chars received",
        percent: 64,
        completedSections: ["Headers", "Summary"],
      });
    });

    expect(screen.getByText("Translating work experience…")).toBeInTheDocument();
    expect(
      screen.getByText("OpenAI (gpt-4o-mini) · 1.4k chars received")
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "64");
    expect(screen.getByText("✓ Headers")).toBeInTheDocument();
    expect(screen.getByText("✓ Summary")).toBeInTheDocument();

    act(() => {
      resolveTranslation?.({
        document: { ...enDoc, language: "pt" },
        providerUsed: "OpenAI (gpt-4o-mini)",
      });
    });

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledTimes(1);
    });

    progressSpy.mockRestore();
    translateSpy.mockRestore();
  });
});
