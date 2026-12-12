import { useState } from "react";
import { IconDownload, IconPalette } from "../../components/Icons";
import { Select } from "../../components/Select";
import { getCvLayout, resolveCvLayouts } from "../../layouts/registry";
import type { CustomCvTemplate, CvDocument, PageSize } from "../../types/domain";

interface CvPreviewPanelProps {
  document: CvDocument;
  layoutId: string;
  customTemplates?: CustomCvTemplate[];
  pageSize: PageSize;
  exporting: boolean;
  onLayoutChange: (layoutId: string) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onExportPdf: () => void;
  onOpenTemplates?: () => void;
}

const PAGE_SIZE_OPTIONS = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
];

const ZOOM_OPTIONS = [
  { value: "0.65", label: "65%" },
  { value: "0.8", label: "80%" },
  { value: "0.95", label: "95%" },
  { value: "1", label: "100%" },
];

export function CvPreviewPanel({
  document,
  layoutId,
  customTemplates = [],
  pageSize,
  exporting,
  onLayoutChange,
  onPageSizeChange,
  onExportPdf,
  onOpenTemplates,
}: CvPreviewPanelProps) {
  const [zoom, setZoom] = useState<number>(0.8);
  const allLayouts = resolveCvLayouts(customTemplates);
  const layout = getCvLayout(layoutId, customTemplates);
  const LayoutComponent = layout.Component;

  const layoutOptions = allLayouts.map((item) => ({
    value: item.id,
    label: item.name,
    description: item.isCustom
      ? item.customTemplate?.createdWithAi
        ? "Custom · AI Styled"
        : "Custom template"
      : "Built-in",
  }));

  return (
    <div className="workspace-right">
      <div className="preview-toolbar no-print">
        <div className="row-inline">
          <label htmlFor="cv-layout-select" className="text-muted">
            Layout
          </label>
          <Select
            id="cv-layout-select"
            size="sm"
            style={{ width: 176 }}
            value={layout.id}
            onValueChange={onLayoutChange}
            options={layoutOptions}
          />

          {onOpenTemplates && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onOpenTemplates}
              title="Customize styles or generate a new CV template with AI"
            >
              <IconPalette size={13} />
              Studio
            </button>
          )}

          <Select
            size="sm"
            ariaLabel="Page size"
            style={{ width: 88 }}
            value={pageSize}
            onValueChange={(v) => onPageSizeChange(v as PageSize)}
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
        </div>

        <div className="row-inline">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => window.print()}
          >
            Print
          </button>
          <button
            type="button"
            id="export-pdf-btn"
            className="btn btn-primary btn-sm"
            onClick={onExportPdf}
            disabled={exporting}
          >
            <IconDownload size={14} />
            {exporting ? "Exporting…" : "Export PDF"}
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
          <LayoutComponent
            document={document}
            pageSize={pageSize}
            customStyle={layout.customTemplate?.style}
          />
        </div>
      </div>
    </div>
  );
}
