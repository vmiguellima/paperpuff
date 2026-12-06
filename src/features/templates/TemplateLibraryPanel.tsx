import {
  IconCopy,
  IconSparkles,
  IconTrash,
} from "../../components/Icons";
import {
  CV_LAYOUTS,
  DEFAULT_LAYOUT_ID,
  MODERN_EXECUTIVE_LAYOUT_ID,
} from "../../layouts/registry";
import {
  CLASSIC_EDITORIAL_STYLE,
  MODERN_EXECUTIVE_STYLE,
} from "../../layouts/templateStyleTokens";
import type { CustomCvTemplate, CvTemplateStyle } from "../../types/domain";

interface TemplateLibraryPanelProps {
  customTemplates: CustomCvTemplate[];
  selectedLayoutId: string;
  defaultLayoutId: string;
  onSelectBuiltIn: (layoutId: string) => void;
  onSelectCustom: (template: CustomCvTemplate) => void;
  onDuplicateStyle: (baseName: string, style: CvTemplateStyle) => void;
  onSetDefaultLayout: (layoutId: string) => Promise<void>;
  onRequestDelete: (template: CustomCvTemplate) => void;
}

function getBuiltInStyle(id: string): CvTemplateStyle {
  if (id === MODERN_EXECUTIVE_LAYOUT_ID) {
    return MODERN_EXECUTIVE_STYLE;
  }
  return CLASSIC_EDITORIAL_STYLE;
}

export function TemplateLibraryPanel({
  customTemplates,
  selectedLayoutId,
  defaultLayoutId,
  onSelectBuiltIn,
  onSelectCustom,
  onDuplicateStyle,
  onSetDefaultLayout,
  onRequestDelete,
}: TemplateLibraryPanelProps) {
  return (
    <div className="section-stack">
      <div className="section-stack" style={{ gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 14, fontWeight: 650 }}>Built-in Templates</h2>
          <p className="text-muted" style={{ fontSize: 12.5 }}>
            Curated, ATS-safe layouts with exact PDF export parity. Duplicate any built-in layout to customize it.
          </p>
        </div>

        <div className="template-card-list">
          {CV_LAYOUTS.map((layout) => {
            const isSelected = selectedLayoutId === layout.id;
            const isDefault = defaultLayoutId === layout.id;
            const stylePreset = getBuiltInStyle(layout.id);

            return (
              <div
                key={layout.id}
                className={`template-card ${isSelected ? "active" : ""}`}
              >
                <div
                  className="template-card-header"
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectBuiltIn(layout.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectBuiltIn(layout.id);
                    }
                  }}
                >
                  <div className="template-swatch-pair" aria-hidden="true">
                    <span
                      className="template-swatch-dot"
                      style={{ background: stylePreset.palette.accent }}
                    />
                    <span
                      className="template-swatch-dot"
                      style={{
                        background: stylePreset.palette.surfaceTint,
                        borderColor: stylePreset.palette.ruleColor,
                      }}
                    />
                  </div>
                  <div className="template-card-meta">
                    <div className="template-card-title-row">
                      <span className="template-card-title">{layout.name}</span>
                      <span className="template-badge">Built-in</span>
                      {isDefault && (
                        <span className="template-badge template-badge-default">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="template-card-desc">{layout.description}</p>
                  </div>
                </div>

                <div className="template-card-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onDuplicateStyle(`${layout.name} Custom`, stylePreset)
                    }
                  >
                    <IconCopy size={13} />
                    Customize copy
                  </button>
                  {!isDefault && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onSetDefaultLayout(layout.id)}
                    >
                      Set as default
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <hr className="divider" />

      <div className="section-stack" style={{ gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 14, fontWeight: 650 }}>
            Your Custom Templates ({customTemplates.length})
          </h2>
          <p className="text-muted" style={{ fontSize: 12.5 }}>
            Saved locally and encrypted at rest. Available across every application and PDF export.
          </p>
        </div>

        {customTemplates.length === 0 ? (
          <div className="notice">
            No custom templates saved yet. Use <strong>AI Generator</strong> or{" "}
            <strong>Customize copy</strong> above to design your first custom CV template.
          </div>
        ) : (
          <div className="template-card-list">
            {customTemplates.map((tpl) => {
              const isSelected = selectedLayoutId === tpl.id;
              const isDefault = defaultLayoutId === tpl.id;

              return (
                <div
                  key={tpl.id}
                  className={`template-card ${isSelected ? "active" : ""}`}
                >
                  <div
                    className="template-card-header"
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectCustom(tpl)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectCustom(tpl);
                      }
                    }}
                  >
                    <div className="template-swatch-pair" aria-hidden="true">
                      <span
                        className="template-swatch-dot"
                        style={{ background: tpl.style.palette.accent }}
                      />
                      <span
                        className="template-swatch-dot"
                        style={{
                          background: tpl.style.palette.surfaceTint,
                          borderColor: tpl.style.palette.ruleColor,
                        }}
                      />
                    </div>
                    <div className="template-card-meta">
                      <div className="template-card-title-row">
                        <span className="template-card-title">{tpl.name}</span>
                        {tpl.createdWithAi && (
                          <span className="template-badge template-badge-ai">
                            <IconSparkles size={11} />
                            AI Styled
                          </span>
                        )}
                        {isDefault && (
                          <span className="template-badge template-badge-default">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="template-card-desc">
                        {tpl.description || "Custom styled CV layout."}
                      </p>
                    </div>
                  </div>

                  <div className="template-card-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onSelectCustom(tpl)}
                    >
                      Edit style
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onDuplicateStyle(`${tpl.name} Copy`, tpl.style)}
                    >
                      <IconCopy size={13} />
                      Duplicate
                    </button>
                    {!isDefault && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onSetDefaultLayout(tpl.id)}
                      >
                        Set as default
                      </button>
                    )}
                    {tpl.id !== DEFAULT_LAYOUT_ID && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        aria-label={`Delete template ${tpl.name}`}
                        onClick={() => onRequestDelete(tpl)}
                      >
                        <IconTrash size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
