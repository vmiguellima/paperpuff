import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  buildGeneralCvDocument,
  hasExportableProfileContent,
} from "../features/cv/cvDocumentBuilder";
import { GeneralCvView } from "../features/general-cv/GeneralCvView";
import { useGeneralCvSession } from "../features/general-cv/useGeneralCvSession";
import { ProfileView } from "../features/profile/ProfileView";
import { DEFAULT_LAYOUT_ID } from "../layouts/registry";
import {
  api,
  buildGeneralCvPdfFilename,
  buildSuggestedPdfFilename,
  slugifyFilenameSegment,
} from "../services/api";
import {
  createEmptyProfile,
  hasProfileEntries,
  type UserProfile,
} from "../types/domain";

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
      highlights: ["   ", ""],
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
      highlights: ["  "],
    },
  ],
  skills: [
    { id: "sk-1", name: "Rust", category: "Languages", proficiency: "Expert" },
    { id: "sk-2", name: "TypeScript", category: "Languages", proficiency: "Expert" },
  ],
  languages: [{ id: "lang-1", name: "English", proficiency: "Native" }],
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
          highlights: [""],
          technologies: ["Rust", "React"],
        },
      ],
    },
  ],
  updatedAt: "2026-12-09T10:00:00Z",
};

describe("General CV Builder & Filename Helpers", () => {
  it("builds a complete general-purpose CvDocument and falls back to summary when highlights are blank", () => {
    expect(hasProfileEntries(createEmptyProfile())).toBe(false);
    expect(hasExportableProfileContent(createEmptyProfile())).toBe(false);
    expect(hasExportableProfileContent(richProfile)).toBe(true);

    // Contact fields other than fullName alone are not exportable content
    const emailOnlyProfile: UserProfile = {
      ...createEmptyProfile(),
      contact: {
        ...createEmptyProfile().contact,
        email: "nadia@example.com",
        headline: "Engineer",
      },
    };
    expect(hasExportableProfileContent(emailOnlyProfile)).toBe(false);

    const doc = buildGeneralCvDocument(richProfile);
    expect(doc.contact.fullName).toBe("Nadia Al-Mansoor");
    expect(doc.contact.headline).toBe("");
    expect(doc.targetRole).toBe("Staff Systems Engineer");
    expect(doc.summary).toBe(richProfile.summary);
    expect(doc.experiences).toHaveLength(2);
    expect(doc.experiences.every((e) => e.included)).toBe(true);
    expect(doc.experiences[1].highlights).toEqual([
      "Maintained internal distributed services.",
    ]);
    expect(doc.education[0].highlights).toEqual([]);
    expect(doc.customSections?.[0].items[0].highlights).toEqual([
      "Local-first CV tool.",
    ]);
    expect(doc.skills.every((s) => s.included)).toBe(true);
    expect(doc.languages.every((l) => l.included)).toBe(true);
  });

  it("normalizes diacritics and avoids trailing double underscores in PDF filenames", () => {
    expect(buildGeneralCvPdfFilename("Nadia Al-Mansoor")).toBe(
      "Nadia_Al_Mansoor_CV.pdf"
    );
    expect(buildGeneralCvPdfFilename("José Gonçalves")).toBe(
      "Jose_Goncalves_CV.pdf"
    );
    expect(buildGeneralCvPdfFilename("  ")).toBe("Paperpuff_CV.pdf");

    // Name whose 48th character lands on an underscore after slugification
    const boundaryName = `${"A".repeat(47)} Bartholomew`;
    const fileName = buildGeneralCvPdfFilename(boundaryName);
    expect(fileName).toBe(`${"A".repeat(47)}_CV.pdf`);
    expect(fileName).not.toContain("__CV.pdf");

    expect(slugifyFilenameSegment("João Silva-Pereira", 10)).toBe("Joao_Silva");
    expect(buildSuggestedPdfFilename("José Lima", "Acme", "Staff Engineer")).toBe(
      "Jose_Lima_Acme_Staff_Engineer.pdf"
    );
  });
});

describe("GeneralCvView", () => {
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
    fireEvent.click(
      screen.getByRole("button", { name: /Prefill from existing CV/i })
    );
    expect(onImportCv).toHaveBeenCalledTimes(1);
  });

  it("renders live preview, supports curation, confirms reset/sync before discarding edits, and exports PDF", async () => {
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

    expect(screen.getByLabelText("Professional headline")).toHaveValue(
      "Staff Systems Engineer"
    );
    expect(screen.getByLabelText("Professional summary")).toHaveValue(
      richProfile.summary
    );
    expect(screen.getByText("Nadia Al-Mansoor")).toBeInTheDocument();
    expect(screen.getByText("Your master Profile was updated.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Professional headline"), {
      target: { value: "Principal Engineer" },
    });
    expect(onDocumentChange).toHaveBeenCalledWith(
      expect.objectContaining({ targetRole: "Principal Engineer" })
    );

    // Cancelling the confirmation dialog must NOT discard local tweaks
    fireEvent.click(screen.getByRole("button", { name: /Sync from Profile/i }));
    expect(screen.getByText("Sync General CV from Profile?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(onResetToProfile).not.toHaveBeenCalled();

    // Confirming the dialog triggers reset/sync
    fireEvent.click(screen.getByRole("button", { name: /Sync from Profile/i }));
    const syncButtons = screen.getAllByRole("button", {
      name: /Sync from Profile/i,
    });
    fireEvent.click(syncButtons[syncButtons.length - 1]);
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

  it("handles cancelled and failed PDF exports cleanly", async () => {
    const onNotify = vi.fn();
    const doc = buildGeneralCvDocument(richProfile);
    const exportSpy = vi
      .spyOn(api, "exportCvPdf")
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error("Disk full"));

    render(
      <GeneralCvView
        profile={richProfile}
        document={doc}
        isCustomized={false}
        profileOutOfSync={false}
        layoutId={DEFAULT_LAYOUT_ID}
        pageSize="a4"
        onDocumentChange={vi.fn()}
        onResetToProfile={vi.fn()}
        onLayoutChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        onOpenProfile={vi.fn()}
        onImportCv={vi.fn()}
        onNotify={onNotify}
      />
    );

    // Cancelled save dialog -> no toast
    fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
    await waitFor(() => {
      expect(exportSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("button", { name: /Export PDF/i })).toBeEnabled();
    });
    expect(onNotify).not.toHaveBeenCalled();

    // Failed export -> error toast and button re-enabled
    fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
    await waitFor(() => {
      expect(onNotify).toHaveBeenCalledWith("Disk full", "error");
      expect(screen.getByRole("button", { name: /Export PDF/i })).toBeEnabled();
    });

    exportSpy.mockRestore();
  });
});

describe("ProfileView Export CV integration", () => {
  it("disables Export CV when profile only has non-exportable contact fields like email", () => {
    const emailOnlyProfile: UserProfile = {
      ...createEmptyProfile(),
      contact: {
        ...createEmptyProfile().contact,
        email: "nadia@example.com",
      },
    };

    render(
      <ProfileView
        profile={emailOnlyProfile}
        saving={false}
        onSave={vi.fn()}
        onOpenImport={vi.fn()}
        onOpenGeneralCv={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: /Export CV/i })).toBeDisabled();
  });

  it("opens General CV directly without calling onSave when profile is clean", async () => {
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

    fireEvent.click(screen.getByRole("button", { name: /Export CV/i }));
    await waitFor(() => {
      expect(onOpenGeneralCv).toHaveBeenCalledTimes(1);
    });
    expect(onSave).not.toHaveBeenCalled();
  });

  it("saves unsaved profile edits before opening General CV, and aborts navigation if save fails", async () => {
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new Error("Validation failed"))
      .mockResolvedValueOnce(undefined);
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

    // First attempt fails -> must not navigate and must keep dirty indicator
    fireEvent.click(screen.getByRole("button", { name: /Export CV/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(1);
    });
    expect(onOpenGeneralCv).not.toHaveBeenCalled();
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

    // Second attempt succeeds -> navigates to General CV
    fireEvent.click(screen.getByRole("button", { name: /Export CV/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledTimes(2);
      expect(onSave).toHaveBeenLastCalledWith(
        expect.objectContaining({ summary: "Updated general career summary." })
      );
      expect(onOpenGeneralCv).toHaveBeenCalledTimes(1);
    });
  });
});

describe("useGeneralCvSession", () => {
  it("tracks profile sync revisions, resets cleanly, clears stale drafts on empty profile, and falls back on deleted templates", () => {
    const onNotify = vi.fn();
    const { result, rerender } = renderHook(
      ({ profile, defaultLayoutId }) =>
        useGeneralCvSession({
          profile,
          defaultLayoutId,
          defaultPageSize: "a4",
          onNotify,
        }),
      {
        initialProps: {
          profile: richProfile,
          defaultLayoutId: DEFAULT_LAYOUT_ID,
        },
      }
    );

    expect(result.current.isCustomized).toBe(false);
    expect(result.current.profileOutOfSync).toBe(false);
    expect(result.current.layoutId).toBe(DEFAULT_LAYOUT_ID);

    // Local curation marks draft customized but in sync
    act(() => {
      result.current.handleDocumentChange({
        ...result.current.document,
        targetRole: "Principal Systems Engineer",
      });
    });
    expect(result.current.isCustomized).toBe(true);
    expect(result.current.profileOutOfSync).toBe(false);
    expect(result.current.document.targetRole).toBe("Principal Systems Engineer");

    // Updating the saved profile marks the customized draft out of sync
    const updatedProfile: UserProfile = {
      ...richProfile,
      summary: "Updated master summary.",
    };
    act(() => {
      result.current.handleProfileSaved(updatedProfile);
    });
    rerender({ profile: updatedProfile, defaultLayoutId: DEFAULT_LAYOUT_ID });
    expect(result.current.profileOutOfSync).toBe(true);

    // Further local edits keep profileOutOfSync true until explicitly synced
    act(() => {
      result.current.handleDocumentChange({
        ...result.current.document,
        targetRole: "Distinguished Engineer",
      });
    });
    expect(result.current.profileOutOfSync).toBe(true);

    // Resetting clears draft and pulls latest profile
    act(() => {
      result.current.handleResetToProfile();
    });
    expect(result.current.isCustomized).toBe(false);
    expect(result.current.profileOutOfSync).toBe(false);
    expect(result.current.document.summary).toBe("Updated master summary.");
    expect(onNotify).toHaveBeenCalledWith(
      "General CV synced with your latest Profile."
    );

    // Customizing again, then wiping the profile clears stale draft automatically
    act(() => {
      result.current.handleDocumentChange({
        ...result.current.document,
        targetRole: "Temporary tweak",
      });
    });
    expect(result.current.isCustomized).toBe(true);

    const wipedProfile = createEmptyProfile();
    act(() => {
      result.current.handleProfileSaved(wipedProfile);
    });
    rerender({ profile: wipedProfile, defaultLayoutId: DEFAULT_LAYOUT_ID });
    expect(result.current.isCustomized).toBe(false);
    expect(result.current.profileOutOfSync).toBe(false);

    // Selecting a custom template and then deleting it falls back to defaultLayoutId
    act(() => {
      result.current.setLayoutId("custom-tpl-1");
    });
    expect(result.current.layoutId).toBe("custom-tpl-1");

    act(() => {
      result.current.handleTemplateDeleted("custom-tpl-1");
    });
    expect(result.current.layoutId).toBe(DEFAULT_LAYOUT_ID);
  });
});
