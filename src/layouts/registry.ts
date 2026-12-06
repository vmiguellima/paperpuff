import { ClassicEditorialLayout } from "./classic-editorial/ClassicEditorialLayout";
import type { CvLayoutDefinition } from "./types";

export const DEFAULT_LAYOUT_ID = "classic-editorial";

/**
 * Central CV layout registry.
 * Add future layouts by implementing `CvLayoutDefinition` and appending to this array.
 */
export const CV_LAYOUTS: CvLayoutDefinition[] = [
  {
    id: DEFAULT_LAYOUT_ID,
    name: "Classic Editorial",
    description:
      "Clean single-column Swiss editorial layout with clear hierarchy and ATS-friendly structure.",
    Component: ClassicEditorialLayout,
  },
];

export function getCvLayout(layoutId: string): CvLayoutDefinition {
  return CV_LAYOUTS.find((l) => l.id === layoutId) ?? CV_LAYOUTS[0];
}
