import { ConfigurableTemplateLayout } from "../configurable/ConfigurableTemplateLayout";
import { MODERN_EXECUTIVE_STYLE } from "../templateStyleTokens";
import type { CvLayoutProps } from "../types";

/**
 * Paperpuff's second built-in CV template:
 * Refined two-column architectural layout with a structured left sidebar and editorial typography.
 */
export function ModernExecutiveLayout({ document, pageSize }: CvLayoutProps) {
  return (
    <ConfigurableTemplateLayout
      document={document}
      pageSize={pageSize}
      styleSpec={MODERN_EXECUTIVE_STYLE}
    />
  );
}
