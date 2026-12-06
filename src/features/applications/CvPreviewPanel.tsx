import { useState } from "react";
import { IconDownload } from "../../components/Icons";
import { Select } from "../../components/Select";
import { CV_LAYOUTS, getCvLayout } from "../../layouts/registry";
import type { CvDocument, PageSize } from "../../types/domain";

interface CvPreviewPanelProps {
  document: CvDocument;
  layoutId: string;
  pageSize: PageSize;
  exporting: boolean;
  onLayoutChange: (layoutId: string) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
  onExportPdf: () => void;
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
  pageSize,
  exporting,
  onLayoutChange,
  onPageSizeChange,
  onExportPdf,
}: CvPreviewPanelProps) {
  const [zoom, setZoom] = useState<number>(0.8);
  const layout = getCvLayout(layoutId);
  const LayoutComponent = layout.Component;

  const layoutOptions = CV_LAYOUTS.map((item) => ({
    value: item.id,
    label: item.name,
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
            style={{ width: 168 }}
            value={layout.id}
            onValueChange={onLayoutChange}
            options={layoutOptions}
          />

          <Select
            size="sm"
            ariaLabel="Page size"
            style={{ width: 92 }}
            value={pageSize}
            onValueChange={(v) => onPageSizeChange(v as PageSize)}
            options={PAGE_SIZE_OPTIONS}
          />

          <Select
            size="sm"
            ariaLabel="Preview zoom"
            style={{ width: 84 }}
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
          <LayoutComponent document={document} pageSize={pageSize} />
        </div>
      </div>
    </div>
  );
}
