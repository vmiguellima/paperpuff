import type { ComponentType } from "react";
import type { CvDocument, PageSize } from "../types/domain";

export interface CvLayoutProps {
  document: CvDocument;
  pageSize: PageSize;
}

/**
 * Contract for pluggable CV layouts.
 * Add a new layout by implementing a component matching `CvLayoutProps`
 * and registering it in `src/layouts/registry.ts` (and `src-tauri/src/pdf/registry.rs`).
 */
export interface CvLayoutDefinition {
  id: string;
  name: string;
  description: string;
  Component: ComponentType<CvLayoutProps>;
}
