import { useCallback, useState } from "react";
import { api, formatApiError } from "../../services/api";
import type { CvDocument, PageSize } from "../../types/domain";

export interface PdfExportRequest {
  document: CvDocument;
  layoutId: string;
  pageSize: PageSize;
  suggestedFileName: string;
  dialogTitle?: string;
  successMessage: (savedPath: string) => string;
}

/**
 * Shared hook that coordinates exporting a `CvDocument` to PDF with loading state
 * and standardized toast notifications.
 */
export function usePdfExport(
  onNotify: (message: string, tone?: "info" | "error") => void
) {
  const [exporting, setExporting] = useState(false);

  const exportPdf = useCallback(
    async ({
      document,
      layoutId,
      pageSize,
      suggestedFileName,
      dialogTitle,
      successMessage,
    }: PdfExportRequest): Promise<string | null> => {
      setExporting(true);
      try {
        const savedPath = await api.exportCvPdf(
          document,
          layoutId,
          pageSize,
          suggestedFileName,
          dialogTitle
        );
        if (savedPath) {
          onNotify(successMessage(savedPath));
        }
        return savedPath;
      } catch (err) {
        onNotify(formatApiError(err), "error");
        return null;
      } finally {
        setExporting(false);
      }
    },
    [onNotify]
  );

  return { exporting, exportPdf };
}
