import type { ComponentType } from "react";
import type {
  CustomCvTemplate,
  CvDocument,
  CvTemplateStyle,
  PageSize,
} from "../types/domain";

export interface CvLayoutProps {
  document: CvDocument;
  pageSize: PageSize;
  customStyle?: CvTemplateStyle;
}

/**
 * Contract for pluggable CV layouts (both built-in and user/AI-created declarative templates).
 */
export interface CvLayoutDefinition {
  id: string;
  name: string;
  description: string;
  isCustom?: boolean;
  customTemplate?: CustomCvTemplate;
  Component: ComponentType<CvLayoutProps>;
}
