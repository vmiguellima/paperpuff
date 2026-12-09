import { useMemo, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { IconDownload, IconPlus, IconSparkles } from "../../components/Icons";
import { Select } from "../../components/Select";
import { ConfigurableTemplateLayout } from "../../layouts/configurable/ConfigurableTemplateLayout";
import {
  DEFAULT_LAYOUT_ID,
  getCvLayout,
  MODERN_EXECUTIVE_LAYOUT_ID,
} from "../../layouts/registry";
import {
  CLASSIC_EDITORIAL_STYLE,
  cloneTemplateStyle,
  MODERN_EXECUTIVE_STYLE,
  sanitizeParagraphAlignment,
} from "../../layouts/templateStyleTokens";
import { api, formatApiError } from "../../services/api";
import type {
  ApiKeyStatus,
  CustomCvTemplate,
  CustomCvTemplateInput,
  CvTemplateStyle,
  GeneratedTemplatePreview,
  OAuthAccountStatus,
  PageSize,
  ParagraphAlignment,
  ProviderConfig,
  ProviderMetadata,
  UserProfile,
} from "../../types/domain";
import { AiTemplateGeneratorPanel } from "./AiTemplateGeneratorPanel";
import {
  PARAGRAPH_ALIGNMENT_OPTIONS,
  ParagraphAlignmentPicker,
} from "./ParagraphAlignmentPicker";
import { buildPreviewCvDocument } from "./previewDocument";
import { TemplateLibraryPanel } from "./TemplateLibraryPanel";
import { TemplateStyleEditor } from "./TemplateStyleEditor";

type StudioTab = "library" | "customize" | "ai";

interface TemplateDraftState {
  id: string | null;
  name: string;
  description: string;
  style: CvTemplateStyle;
  createdWithAi: boolean;
  aiPromptSummary: string | null;
}

interface TemplatesViewProps {
  profile: UserProfile;
  customTemplates: CustomCvTemplate[];
  defaultLayoutId: string;
  defaultPageSize: PageSize;
  activeProviderId: string;
  providers: ProviderMetadata[];
  providerConfigs: Record<string, ProviderConfig>;
  keyStatuses: ApiKeyStatus[];
  oauthStatuses: OAuthAccountStatus[];
  onSaveTemplate: (input: CustomCvTemplateInput) => Promise<CustomCvTemplate>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onSetDefaultLayout: (layoutId: string) => Promise<void>;
  onGoToSettings: () => void;
  onOpenOAuthManageUsage: (providerId: string) => Promise<void>;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

const PAGE_SIZE_OPTIONS = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
];

const ZOOM_OPTIONS = [
  { value: "0.6", label: "60%" },
  { value: "0.75", label: "75%" },
  { value: "0.9", label: "90%" },
  { value: "1", label: "100%" },
];

export function TemplatesView({
  profile,
  customTemplates,
  defaultLayoutId,
  defaultPageSize,
  activeProviderId,
  providers,
  providerConfigs,
  keyStatuses,
  oauthStatuses,
  onSaveTemplate,
  onDeleteTemplate,
  onSetDefaultLayout,
  onGoToSettings,
  onOpenOAuthManageUsage,
  onNotify,
}: TemplatesViewProps) {
  const [tab, setTab] = useState<StudioTab>("library");
  const [selectedBuiltInId, setSelectedBuiltInId] = useState<string | null>(
    defaultLayoutId === MODERN_EXECUTIVE_LAYOUT_ID
      ? MODERN_EXECUTIVE_LAYOUT_ID
      : DEFAULT_LAYOUT_ID
  );
  const [draft, setDraft] = useState<TemplateDraftState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pageSize, setPageSize] = useState<PageSize>(defaultPageSize);
  const [zoom, setZoom] = useState<number>(0.75);
  const [deleteTarget, setDeleteTarget] = useState<CustomCvTemplate | null>(null);

  const previewDocument = useMemo(() => buildPreviewCvDocument(profile), [profile]);

  const currentStyleForAi: CvTemplateStyle = useMemo(() => {
    if (draft) return draft.style;
    if (selectedBuiltInId === MODERN_EXECUTIVE_LAYOUT_ID) {
      return MODERN_EXECUTIVE_STYLE;
    }
    return CLASSIC_EDITORIAL_STYLE;
  }, [draft, selectedBuiltInId]);

  const handleSelectBuiltIn = (layoutId: string) => {
    setSelectedBuiltInId(layoutId);
    setDraft(null);
    setDirty(false);
  };

  const handleSelectCustom = (template: CustomCvTemplate) => {
    setSelectedBuiltInId(null);
    setDraft({
      id: template.id,
      name: template.name,
      description: template.description,
      style: cloneTemplateStyle(template.style),
      createdWithAi: template.createdWithAi,
      aiPromptSummary: template.aiPromptSummary,
    });
    setDirty(false);
    setTab("customize");
  };

  const handleDuplicateStyle = (baseName: string, style: CvTemplateStyle) => {
    setSelectedBuiltInId(null);
    setDraft({
      id: null,
      name: baseName.slice(0, 60),
      description: "Custom styled CV template.",
      style: cloneTemplateStyle(style),
      createdWithAi: false,
      aiPromptSummary: null,
    });
    setDirty(true);
    setTab("customize");
  };

  const handleNewBlank = () => {
    handleDuplicateStyle("My Custom Template", MODERN_EXECUTIVE_STYLE);
  };

  const activeParagraphAlignment = sanitizeParagraphAlignment(
    currentStyleForAi.typography.paragraphAlignment
  );

  const handleQuickAlignmentChange = (alignment: ParagraphAlignment) => {
    if (draft) {
      if (sanitizeParagraphAlignment(draft.style.typography.paragraphAlignment) === alignment) {
        return;
      }
      setDraft({
        ...draft,
        style: {
          ...draft.style,
          typography: {
            ...draft.style.typography,
            paragraphAlignment: alignment,
          },
        },
      });
      setDirty(true);
      return;
    }

    if (alignment === activeParagraphAlignment) return;

    const baseId = selectedBuiltInId ?? DEFAULT_LAYOUT_ID;
    const baseStyle = cloneTemplateStyle(
      baseId === MODERN_EXECUTIVE_LAYOUT_ID
        ? MODERN_EXECUTIVE_STYLE
        : CLASSIC_EDITORIAL_STYLE
    );
    baseStyle.typography.paragraphAlignment = alignment;
    const baseName =
      baseId === MODERN_EXECUTIVE_LAYOUT_ID
        ? "Modern Executive Custom"
        : "Classic Editorial Custom";
    const alignLabel =
      PARAGRAPH_ALIGNMENT_OPTIONS.find((opt) => opt.value === alignment)?.label ??
      alignment;

    handleDuplicateStyle(baseName, baseStyle);
    onNotify(
      `Created custom draft with ${alignLabel} alignment. Click Save template to keep it.`
    );
  };

  const handleAiGenerated = (preview: GeneratedTemplatePreview) => {
    setSelectedBuiltInId(null);
    setDraft({
      id: null,
      name: preview.template.name,
      description: preview.template.description,
      style: cloneTemplateStyle(preview.template.style),
      createdWithAi: true,
      aiPromptSummary: preview.template.aiPromptSummary,
    });
    setDirty(true);
    onNotify("AI template draft ready. Preview, tweak, and click Save template.");
  };

  const handleSave = async () => {
    if (!draft) return;
    if (draft.name.trim().length < 2) {
      onNotify("Template name must be at least 2 characters.", "error");
      setTab("customize");
      return;
    }

    setSaving(true);
    try {
      const saved = await onSaveTemplate({
        id: draft.id,
        name: draft.name.trim(),
        description: draft.description.trim(),
        style: draft.style,
        createdWithAi: draft.createdWithAi,
        aiPromptSummary: draft.aiPromptSummary,
      });
      setDraft({
        id: saved.id,
        name: saved.name,
        description: saved.description,
        style: cloneTemplateStyle(saved.style),
        createdWithAi: saved.createdWithAi,
        aiPromptSummary: saved.aiPromptSummary,
      });
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    await onDeleteTemplate(targetId);
    if (draft?.id === targetId) {
      setDraft(null);
      setSelectedBuiltInId(DEFAULT_LAYOUT_ID);
      setDirty(false);
    }
  };

  const activeLayoutIdForExport = draft?.id ?? selectedBuiltInId;
  const canExportSaved = Boolean(activeLayoutIdForExport && !dirty);

  const handleExportSamplePdf = async () => {
    if (!activeLayoutIdForExport) return;
    setExporting(true);
    try {
      const slug = (draft?.name ?? activeLayoutIdForExport)
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 32);
      const savedPath = await api.exportCvPdf(
        previewDocument,
        activeLayoutIdForExport,
        pageSize,
        `Paperpuff_${slug || "Template"}_Sample.pdf`,
        "Export Sample CV as PDF"
      );
      if (savedPath) {
        onNotify(`Exported sample PDF to ${savedPath}`);
      }
    } catch (err) {
      onNotify(formatApiError(err), "error");
    } finally {
      setExporting(false);
    }
  };

  const activePreviewLabel = draft
    ? `${draft.name || "Untitled Template"}${dirty ? " (unsaved)" : ""}`
    : getCvLayout(selectedBuiltInId ?? DEFAULT_LAYOUT_ID, customTemplates).name;

  const BuiltInComponent = !draft
    ? getCvLayout(selectedBuiltInId ?? DEFAULT_LAYOUT_ID, customTemplates).Component
    : null;

  return (
    <>
      <header className="page-header no-print">
        <div className="page-header-text">
          <h1>CV Templates</h1>
          <p>
            Choose built-in layouts, craft custom styles, or generate new templates with AI - with exact PDF export parity.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setTab("ai")}
          >
            <IconSparkles size={14} />
            AI Generator
          </button>
          <button type="button" className="btn btn-sm" onClick={handleNewBlank}>
            <IconPlus size={14} />
            New template
          </button>
          <button
            type="button"
            id="save-template-btn"
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            disabled={!draft || saving || !dirty}
          >
            {saving ? "Saving…" : dirty ? "Save template" : draft ? "Saved" : "Save template"}
          </button>
        </div>
      </header>

      <div className="workspace-shell">
        <section className="workspace-left no-print" aria-label="Template studio controls">
          <div className="tabs-bar" role="tablist" aria-label="Template studio tabs">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "library"}
              className="tab-btn"
              onClick={() => setTab("library")}
            >
              Library ({customTemplates.length + 2})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "customize"}
              className="tab-btn"
              onClick={() => {
                if (!draft) {
                  const baseId = selectedBuiltInId ?? DEFAULT_LAYOUT_ID;
                  const baseStyle =
                    baseId === MODERN_EXECUTIVE_LAYOUT_ID
                      ? MODERN_EXECUTIVE_STYLE
                      : CLASSIC_EDITORIAL_STYLE;
                  const baseName =
                    baseId === MODERN_EXECUTIVE_LAYOUT_ID
                      ? "Modern Executive Custom"
                      : "Classic Editorial Custom";
                  handleDuplicateStyle(baseName, baseStyle);
                } else {
                  setTab("customize");
                }
              }}
            >
              Customize Style
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "ai"}
              className="tab-btn"
              onClick={() => setTab("ai")}
            >
              AI Generator
            </button>
          </div>

          <div className="workspace-left-scroll">
            {tab === "library" && (
              <TemplateLibraryPanel
                customTemplates={customTemplates}
                selectedLayoutId={draft?.id ?? selectedBuiltInId ?? DEFAULT_LAYOUT_ID}
                defaultLayoutId={defaultLayoutId}
                onSelectBuiltIn={handleSelectBuiltIn}
                onSelectCustom={handleSelectCustom}
                onDuplicateStyle={handleDuplicateStyle}
                onSetDefaultLayout={onSetDefaultLayout}
                onRequestDelete={setDeleteTarget}
              />
            )}

            {tab === "customize" && draft && (
              <TemplateStyleEditor
                name={draft.name}
                description={draft.description}
                style={draft.style}
                onNameChange={(name) => {
                  setDraft({ ...draft, name });
                  setDirty(true);
                }}
                onDescriptionChange={(description) => {
                  setDraft({ ...draft, description });
                  setDirty(true);
                }}
                onStyleChange={(style) => {
                  setDraft({ ...draft, style });
                  setDirty(true);
                }}
              />
            )}

            {tab === "ai" && (
              <AiTemplateGeneratorPanel
                activeProviderId={activeProviderId}
                providers={providers}
                providerConfigs={providerConfigs}
                keyStatuses={keyStatuses}
                oauthStatuses={oauthStatuses}
                currentStyle={currentStyleForAi}
                onGoToSettings={onGoToSettings}
                onOpenOAuthManageUsage={onOpenOAuthManageUsage}
                onGenerated={handleAiGenerated}
              />
            )}
          </div>
        </section>

        <div className="workspace-right">
          <div className="preview-toolbar no-print">
            <div className="row-inline" style={{ gap: 10, minWidth: 0, flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  maxWidth: 210,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={activePreviewLabel}
              >
                {activePreviewLabel}
              </span>
              <Select
                size="sm"
                ariaLabel="Preview page size"
                style={{ width: 88 }}
                value={pageSize}
                onValueChange={(v) => setPageSize(v as PageSize)}
                options={PAGE_SIZE_OPTIONS}
              />
              <Select
                size="sm"
                ariaLabel="Preview zoom"
                style={{ width: 80 }}
                value={String(zoom)}
                onValueChange={(v) => setZoom(Number(v))}
                options={ZOOM_OPTIONS}
              />
              <span className="template-toolbar-divider" aria-hidden="true" />
              <ParagraphAlignmentPicker
                id="preview-toolbar-paragraph-alignment"
                variant="toolbar"
                value={activeParagraphAlignment}
                onChange={handleQuickAlignmentChange}
              />
            </div>

            <div className="row-inline" style={{ flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleExportSamplePdf}
                disabled={exporting || !canExportSaved}
                title={
                  canExportSaved
                    ? "Export a sample PDF using this template"
                    : "Save your template draft first to export a sample PDF"
                }
              >
                <IconDownload size={14} />
                {exporting ? "Exporting…" : "Sample PDF"}
              </button>
            </div>
          </div>

          <div className="preview-canvas">
            <div
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "top center",
              }}
            >
              {draft ? (
                <ConfigurableTemplateLayout
                  document={previewDocument}
                  pageSize={pageSize}
                  styleSpec={draft.style}
                />
              ) : (
                BuiltInComponent && (
                  <BuiltInComponent
                    document={previewDocument}
                    pageSize={pageSize}
                  />
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete custom template?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from this device? Applications using it will safely fall back to Classic Editorial.`
            : ""
        }
        confirmLabel="Delete template"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
