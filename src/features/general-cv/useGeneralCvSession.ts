import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CvDocument,
  GeneralCvInput,
  GeneralCvRecord,
  PageSize,
  UserProfile,
} from "../../types/domain";
import {
  buildGeneralCvDocument,
  hasExportableProfileContent,
} from "../cv/cvDocumentBuilder";
import {
  applyLanguagePresetToDocument,
  getDisplayLanguageName,
  getLanguageCode,
} from "../cv/cvLanguages";

interface UseGeneralCvSessionOptions {
  profile: UserProfile;
  defaultLayoutId: string;
  defaultPageSize: PageSize;
  savedGeneralCvs?: GeneralCvRecord[];
  onSaveGeneralCv?: (input: GeneralCvInput) => Promise<GeneralCvRecord>;
  onDeleteGeneralCv?: (id: string) => Promise<void>;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

/**
 * Manages the General CV workspace session:
 * - Multi-language stored General CVs persisted encrypted on device
 * - Seamless fallback to live Profile mirror when no General CV is stored yet
 * - Debounced auto-save on edits and immediate save on language creation/translation
 * - Non-destructive local curation, profile sync tracking, and layout/page-size overrides
 */
export function useGeneralCvSession({
  profile,
  defaultLayoutId,
  defaultPageSize,
  savedGeneralCvs = [],
  onSaveGeneralCv,
  onDeleteGeneralCv,
  onNotify,
}: UseGeneralCvSessionOptions) {
  const [profileRevision, setProfileRevision] = useState(0);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CvDocument | null>(null);
  const [syncedRevision, setSyncedRevision] = useState(0);
  const [layoutId, setLayoutId] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState<PageSize | null>(null);
  const [saving, setSaving] = useState(false);

  const saveTimerRef = useRef<number | null>(null);
  const initializedFromSavedRef = useRef(false);

  const activeSavedVersion = useMemo(
    () =>
      activeVersionId
        ? savedGeneralCvs.find((v) => v.id === activeVersionId) ?? null
        : null,
    [savedGeneralCvs, activeVersionId]
  );

  // When persisted General CVs load at startup, automatically select the primary version.
  useEffect(() => {
    if (!initializedFromSavedRef.current && savedGeneralCvs.length > 0) {
      initializedFromSavedRef.current = true;
      const primary =
        savedGeneralCvs.find((v) => v.isPrimary) ?? savedGeneralCvs[0];
      setActiveVersionId(primary.id);
      setDraft(primary.document);
      setLayoutId(primary.layoutId);
      setPageSize(primary.pageSize);
      setSyncedRevision(profileRevision);
    }
  }, [savedGeneralCvs, profileRevision]);

  // Cleanup any pending debounce timer on unmount.
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const baseDocument = useMemo(() => buildGeneralCvDocument(profile), [profile]);
  const document = draft ?? activeSavedVersion?.document ?? baseDocument;
  const isCustomized = draft !== null || activeSavedVersion !== null;
  const profileOutOfSync = isCustomized && syncedRevision !== profileRevision;
  const effectiveLayoutId =
    layoutId ?? activeSavedVersion?.layoutId ?? defaultLayoutId;
  const effectivePageSize =
    pageSize ?? activeSavedVersion?.pageSize ?? defaultPageSize;

  const activeLanguageCode =
    activeSavedVersion?.languageCode ?? getLanguageCode(document.language);
  const activeLanguageName =
    activeSavedVersion?.languageName ??
    getDisplayLanguageName(document.language);

  const persistVersion = useCallback(
    async (
      nextDoc: CvDocument,
      nextLayoutId: string,
      nextPageSize: PageSize,
      overrides?: {
        id?: string | null;
        languageCode?: string;
        languageName?: string;
        isPrimary?: boolean;
      }
    ): Promise<GeneralCvRecord | null> => {
      if (!onSaveGeneralCv) return null;
      const targetId =
        overrides?.id !== undefined
          ? overrides.id
          : (activeSavedVersion?.id ?? null);
      const targetCode =
        overrides?.languageCode ??
        activeSavedVersion?.languageCode ??
        getLanguageCode(nextDoc.language);
      const targetName =
        overrides?.languageName ??
        activeSavedVersion?.languageName ??
        getDisplayLanguageName(nextDoc.language);
      const isPrimary =
        overrides?.isPrimary ??
        (activeSavedVersion ? activeSavedVersion.isPrimary : savedGeneralCvs.length === 0);

      setSaving(true);
      try {
        const saved = await onSaveGeneralCv({
          id: targetId,
          languageCode: targetCode,
          languageName: targetName,
          isPrimary,
          document: {
            ...nextDoc,
            language: nextDoc.language || targetCode,
          },
          layoutId: nextLayoutId,
          pageSize: nextPageSize,
        });
        initializedFromSavedRef.current = true;
        setActiveVersionId(saved.id);
        return saved;
      } catch {
        // Error notification is handled by onSaveGeneralCv in App.
        return null;
      } finally {
        setSaving(false);
      }
    },
    [onSaveGeneralCv, activeSavedVersion, savedGeneralCvs.length]
  );

  const scheduleAutoSave = useCallback(
    (
      nextDoc: CvDocument,
      nextLayoutId: string,
      nextPageSize: PageSize,
      overrides?: {
        id?: string | null;
        languageCode?: string;
        languageName?: string;
        isPrimary?: boolean;
      }
    ) => {
      if (!onSaveGeneralCv) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void persistVersion(nextDoc, nextLayoutId, nextPageSize, overrides);
      }, 450);
    },
    [onSaveGeneralCv, persistVersion]
  );

  const handleDocumentChange = useCallback(
    (next: CvDocument) => {
      if (draft === null) {
        setSyncedRevision(profileRevision);
      }
      setDraft(next);
      scheduleAutoSave(next, effectiveLayoutId, effectivePageSize);
    },
    [draft, profileRevision, effectiveLayoutId, effectivePageSize, scheduleAutoSave]
  );

  const handleLayoutChange = useCallback(
    (nextLayoutId: string) => {
      setLayoutId(nextLayoutId);
      if (draft !== null || activeSavedVersion !== null) {
        scheduleAutoSave(document, nextLayoutId, effectivePageSize);
      }
    },
    [draft, activeSavedVersion, document, effectivePageSize, scheduleAutoSave]
  );

  const handlePageSizeChange = useCallback(
    (nextPageSize: PageSize) => {
      setPageSize(nextPageSize);
      if (draft !== null || activeSavedVersion !== null) {
        scheduleAutoSave(document, effectiveLayoutId, nextPageSize);
      }
    },
    [draft, activeSavedVersion, document, effectiveLayoutId, scheduleAutoSave]
  );

  const handleSwitchHeadersLanguage = useCallback(
    async (languageCode: string, languageName: string) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const nextDoc = applyLanguagePresetToDocument(document, languageCode);
      setDraft(nextDoc);
      setSyncedRevision(profileRevision);
      await persistVersion(nextDoc, effectiveLayoutId, effectivePageSize, {
        languageCode,
        languageName,
      });
      onNotify(`CV headers switched to ${languageName}.`);
    },
    [
      document,
      profileRevision,
      effectiveLayoutId,
      effectivePageSize,
      persistVersion,
      onNotify,
    ]
  );

  const handleCreateLanguageVersion = useCallback(
    async (params: {
      document: CvDocument;
      languageCode: string;
      languageName: string;
      usedAi: boolean;
      providerUsed?: string;
    }) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      // If no General CV was saved yet, snapshot the current English/base version first
      // so the user doesn't lose their original version when adding a second language.
      if (onSaveGeneralCv && savedGeneralCvs.length === 0) {
        const baseLangCode = getLanguageCode(document.language);
        const baseLangName = getDisplayLanguageName(document.language);
        if (baseLangCode !== params.languageCode) {
          await onSaveGeneralCv({
            id: null,
            languageCode: baseLangCode,
            languageName: baseLangName,
            isPrimary: true,
            document: {
              ...document,
              language: document.language || baseLangCode,
            },
            layoutId: effectiveLayoutId,
            pageSize: effectivePageSize,
          }).catch(() => {});
        }
      }

      const nextDoc: CvDocument = {
        ...params.document,
        language: params.languageCode,
      };
      setDraft(nextDoc);
      setSyncedRevision(profileRevision);
      const saved = await persistVersion(
        nextDoc,
        effectiveLayoutId,
        effectivePageSize,
        {
          id: null,
          languageCode: params.languageCode,
          languageName: params.languageName,
          isPrimary: false,
        }
      );
      if (saved) {
        setActiveVersionId(saved.id);
      }
      onNotify(
        params.usedAi
          ? `Created ${params.languageName} General CV with ${params.providerUsed ?? "AI"}.`
          : `Created ${params.languageName} General CV. Edit any header or field to customize.`
      );
    },
    [
      onSaveGeneralCv,
      savedGeneralCvs.length,
      document,
      effectiveLayoutId,
      effectivePageSize,
      profileRevision,
      persistVersion,
      onNotify,
    ]
  );

  const handleTranslateCurrentVersion = useCallback(
    async (params: {
      document: CvDocument;
      languageCode: string;
      languageName: string;
      usedAi: boolean;
      providerUsed?: string;
    }) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const nextDoc: CvDocument = {
        ...params.document,
        language: params.languageCode,
      };
      setDraft(nextDoc);
      setSyncedRevision(profileRevision);
      await persistVersion(nextDoc, effectiveLayoutId, effectivePageSize, {
        languageCode: params.languageCode,
        languageName: params.languageName,
      });
      onNotify(
        params.usedAi
          ? `Translated General CV to ${params.languageName} with ${params.providerUsed ?? "AI"}.`
          : `Updated CV headers to ${params.languageName}.`
      );
    },
    [
      profileRevision,
      effectiveLayoutId,
      effectivePageSize,
      persistVersion,
      onNotify,
    ]
  );

  const handleSelectVersion = useCallback(
    (id: string) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        void persistVersion(document, effectiveLayoutId, effectivePageSize);
      }
      const target = savedGeneralCvs.find((v) => v.id === id);
      if (!target) return;
      setActiveVersionId(target.id);
      setDraft(target.document);
      setLayoutId(target.layoutId);
      setPageSize(target.pageSize);
      setSyncedRevision(profileRevision);
    },
    [
      savedGeneralCvs,
      document,
      effectiveLayoutId,
      effectivePageSize,
      persistVersion,
      profileRevision,
    ]
  );

  const handleDeleteVersion = useCallback(
    async (version: GeneralCvRecord) => {
      if (!onDeleteGeneralCv) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      await onDeleteGeneralCv(version.id);
      if (activeVersionId === version.id) {
        const remaining = savedGeneralCvs.filter((v) => v.id !== version.id);
        if (remaining.length > 0) {
          const next = remaining.find((v) => v.isPrimary) ?? remaining[0];
          setActiveVersionId(next.id);
          setDraft(next.document);
          setLayoutId(next.layoutId);
          setPageSize(next.pageSize);
        } else {
          setActiveVersionId(null);
          setDraft(null);
        }
      }
    },
    [onDeleteGeneralCv, activeVersionId, savedGeneralCvs]
  );

  const handleResetToProfile = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (activeSavedVersion) {
      // Preserve the active CV's language & custom labels when syncing entries from Profile.
      const freshFromProfile: CvDocument = {
        ...buildGeneralCvDocument(profile),
        language: activeSavedVersion.document.language ?? activeSavedVersion.languageCode,
        labels: activeSavedVersion.document.labels ?? null,
      };
      setDraft(freshFromProfile);
      setSyncedRevision(profileRevision);
      void persistVersion(freshFromProfile, effectiveLayoutId, effectivePageSize);
    } else {
      setDraft(null);
      setSyncedRevision(profileRevision);
    }
    onNotify("General CV synced with your latest Profile.");
  }, [
    activeSavedVersion,
    profile,
    profileRevision,
    effectiveLayoutId,
    effectivePageSize,
    persistVersion,
    onNotify,
  ]);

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
    saving,
    savedVersions: savedGeneralCvs,
    activeVersionId,
    activeLanguageCode,
    activeLanguageName,
    setLayoutId: handleLayoutChange,
    setPageSize: handlePageSizeChange,
    handleDocumentChange,
    handleSwitchHeadersLanguage,
    handleCreateLanguageVersion,
    handleTranslateCurrentVersion,
    handleSelectVersion,
    handleDeleteVersion,
    handleResetToProfile,
    handleProfileSaved,
    handleTemplateDeleted,
  };
}
