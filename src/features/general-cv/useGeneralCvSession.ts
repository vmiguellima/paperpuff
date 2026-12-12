import { useCallback, useMemo, useState } from "react";
import type { CvDocument, PageSize, UserProfile } from "../../types/domain";
import {
  buildGeneralCvDocument,
  hasExportableProfileContent,
} from "../cv/cvDocumentBuilder";

interface UseGeneralCvSessionOptions {
  profile: UserProfile;
  defaultLayoutId: string;
  defaultPageSize: PageSize;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

/**
 * Manages the in-memory session state for the General CV workspace:
 * non-destructive local curation, profile sync revision tracking, and
 * layout/page-size overrides with automatic cleanup when profiles are cleared
 * or custom templates are deleted.
 */
export function useGeneralCvSession({
  profile,
  defaultLayoutId,
  defaultPageSize,
  onNotify,
}: UseGeneralCvSessionOptions) {
  const [profileRevision, setProfileRevision] = useState(0);
  const [draft, setDraft] = useState<CvDocument | null>(null);
  const [syncedRevision, setSyncedRevision] = useState(0);
  const [layoutId, setLayoutId] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState<PageSize | null>(null);

  const baseDocument = useMemo(() => buildGeneralCvDocument(profile), [profile]);
  const document = draft ?? baseDocument;
  const isCustomized = draft !== null;
  const profileOutOfSync = isCustomized && syncedRevision !== profileRevision;
  const effectiveLayoutId = layoutId ?? defaultLayoutId;
  const effectivePageSize = pageSize ?? defaultPageSize;

  const handleDocumentChange = useCallback(
    (next: CvDocument) => {
      if (draft === null) {
        setSyncedRevision(profileRevision);
      }
      setDraft(next);
    },
    [draft, profileRevision]
  );

  const handleResetToProfile = useCallback(() => {
    setDraft(null);
    setSyncedRevision(profileRevision);
    onNotify("General CV synced with your latest Profile.");
  }, [profileRevision, onNotify]);

  const handleProfileSaved = useCallback(
    (saved: UserProfile) => {
      const nextRevision = profileRevision + 1;
      setProfileRevision(nextRevision);
      if (!hasExportableProfileContent(saved)) {
        setDraft(null);
        setSyncedRevision(nextRevision);
      }
    },
    [profileRevision]
  );

  const handleTemplateDeleted = useCallback((deletedTemplateId: string) => {
    setLayoutId((prev) => (prev === deletedTemplateId ? null : prev));
  }, []);

  return {
    document,
    isCustomized,
    profileOutOfSync,
    layoutId: effectiveLayoutId,
    pageSize: effectivePageSize,
    setLayoutId,
    setPageSize,
    handleDocumentChange,
    handleResetToProfile,
    handleProfileSaved,
    handleTemplateDeleted,
  };
}
