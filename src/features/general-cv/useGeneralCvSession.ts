import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CvDocument,
  CvLabels,
  GeneralCvInput,
  GeneralCvRecord,
  PageSize,
  ProfileRecord,
  UserProfile,
} from "../../types/domain";
import {
  buildGeneralCvDocument,
  hasExportableProfileContent,
} from "../cv/cvDocumentBuilder";
import {
  applyLanguagePresetToDocument,
  findLanguagePreset,
  getDisplayLanguageName,
  getLanguageCode,
} from "../cv/cvLanguages";

interface UseGeneralCvSessionOptions {
  profile: UserProfile;
  profiles?: ProfileRecord[];
  defaultLayoutId: string;
  defaultPageSize: PageSize;
  savedGeneralCvs?: GeneralCvRecord[];
  onSaveGeneralCv?: (input: GeneralCvInput) => Promise<GeneralCvRecord>;
  onDeleteGeneralCv?: (id: string) => Promise<void>;
  onNotify: (message: string, tone?: "info" | "error") => void;
}

function normalizeCode(code?: string | null): string {
  return getLanguageCode(code).toLowerCase();
}

function hasOnlyHeaderOrLanguageChanged(prev: CvDocument, next: CvDocument): boolean {
  return (
    prev.targetRole === next.targetRole &&
    prev.summary === next.summary &&
    prev.contact === next.contact &&
    prev.experiences === next.experiences &&
    prev.education === next.education &&
    prev.skills === next.skills &&
    prev.languages === next.languages &&
    prev.customSections === next.customSections
  );
}

/**
 * Manages the General CV workspace session:
 * - Connects directly to your saved multi-language Profiles as the factual source of truth
 * - Persists selected General CV language, section header translations (CvLabels), layout,
 *   page size, and optional local General CV tweaks encrypted on device
 * - Auto-reflects Profile updates when General CV body content hasn't been customized locally,
 *   and offers per-language non-destructive sync when local General CV tweaks exist
 */
export function useGeneralCvSession({
  profile,
  profiles = [],
  defaultLayoutId,
  defaultPageSize,
  savedGeneralCvs = [],
  onSaveGeneralCv,
  onDeleteGeneralCv,
  onNotify,
}: UseGeneralCvSessionOptions) {
  const [profileRevision, setProfileRevision] = useState(0);
  const [activeLanguageCode, setActiveLanguageCode] = useState<string | null>(null);
  const [draft, setDraft] = useState<CvDocument | null>(null);
  const [draftContentCustomized, setDraftContentCustomized] = useState(false);
  const [syncedRevision, setSyncedRevision] = useState(0);
  const [layoutId, setLayoutId] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState<PageSize | null>(null);
  const [saving, setSaving] = useState(false);

  const saveTimerRef = useRef<number | null>(null);
  const initializedRef = useRef(false);

  const primaryProfileRecord = useMemo(
    () => profiles.find((p) => p.isPrimary) ?? profiles[0] ?? null,
    [profiles]
  );

  // Initialize active language once saved General CVs or Profiles load.
  useEffect(() => {
    if (initializedRef.current) return;
    if (savedGeneralCvs.length > 0) {
      initializedRef.current = true;
      const primaryGen =
        savedGeneralCvs.find((v) => v.isPrimary) ?? savedGeneralCvs[0];
      const genCode = normalizeCode(primaryGen.languageCode);
      const matchingProfile =
        profiles.length === 0 ||
        profiles.some((p) => normalizeCode(p.languageCode) === genCode);
      if (matchingProfile) {
        setActiveLanguageCode(genCode);
        setLayoutId(primaryGen.layoutId);
        setPageSize(primaryGen.pageSize);
        if (primaryGen.contentCustomized) {
          setDraft(primaryGen.document);
          setDraftContentCustomized(true);
        }
        setSyncedRevision(profileRevision);
      } else if (primaryProfileRecord) {
        setActiveLanguageCode(normalizeCode(primaryProfileRecord.languageCode));
        setSyncedRevision(profileRevision);
      }
    } else if (primaryProfileRecord) {
      initializedRef.current = true;
      setActiveLanguageCode(normalizeCode(primaryProfileRecord.languageCode));
      setSyncedRevision(profileRevision);
    }
  }, [savedGeneralCvs, profiles, primaryProfileRecord, profileRevision]);

  // If the active language profile was deleted or renamed, fall back cleanly to primary profile.
  useEffect(() => {
    if (!activeLanguageCode || profiles.length === 0) return;
    const stillExists = profiles.some(
      (p) => normalizeCode(p.languageCode) === activeLanguageCode
    );
    if (!stillExists && primaryProfileRecord) {
      setActiveLanguageCode(normalizeCode(primaryProfileRecord.languageCode));
      setDraft(null);
      setDraftContentCustomized(false);
    }
  }, [activeLanguageCode, profiles, primaryProfileRecord]);

  // Cleanup any pending debounce timer on unmount.
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const effectiveLanguageCode =
    activeLanguageCode ??
    (primaryProfileRecord ? normalizeCode(primaryProfileRecord.languageCode) : "en");

  const activeProfileRecord = useMemo(
    () =>
      profiles.find(
        (p) => normalizeCode(p.languageCode) === effectiveLanguageCode
      ) ?? primaryProfileRecord,
    [profiles, effectiveLanguageCode, primaryProfileRecord]
  );

  const sourceProfile = activeProfileRecord?.profile ?? profile;

  const activeSavedVersion = useMemo(
    () =>
      savedGeneralCvs.find(
        (v) => normalizeCode(v.languageCode) === effectiveLanguageCode
      ) ?? null,
    [savedGeneralCvs, effectiveLanguageCode]
  );

  const activeLanguageName =
    activeProfileRecord?.languageName ??
    activeSavedVersion?.languageName ??
    getDisplayLanguageName(effectiveLanguageCode);

  const baseDocument = useMemo(() => {
    const built = buildGeneralCvDocument(sourceProfile);
    const presetLabels = findLanguagePreset(effectiveLanguageCode)?.labels ?? null;
    const labels: CvLabels | null =
      activeSavedVersion?.document.labels ?? presetLabels;
    return {
      ...built,
      language: effectiveLanguageCode,
      labels,
    };
  }, [sourceProfile, effectiveLanguageCode, activeSavedVersion?.document.labels]);

  const isCustomized =
    draftContentCustomized || Boolean(activeSavedVersion?.contentCustomized);

  const document: CvDocument = useMemo(() => {
    if (draft !== null) {
      return draft;
    }
    if (activeSavedVersion?.contentCustomized) {
      return activeSavedVersion.document;
    }
    return baseDocument;
  }, [draft, activeSavedVersion, baseDocument]);

  const profileOutOfSync = useMemo(() => {
    if (!isCustomized) return false;
    const savedStamp = activeSavedVersion?.profileUpdatedAt;
    const currentStamp = activeProfileRecord?.updatedAt || sourceProfile.updatedAt;
    if (savedStamp && currentStamp) {
      return savedStamp !== currentStamp;
    }
    return syncedRevision !== profileRevision;
  }, [
    isCustomized,
    activeSavedVersion?.profileUpdatedAt,
    activeProfileRecord?.updatedAt,
    sourceProfile.updatedAt,
    syncedRevision,
    profileRevision,
  ]);

  const effectiveLayoutId =
    layoutId ?? activeSavedVersion?.layoutId ?? defaultLayoutId;
  const effectivePageSize =
    pageSize ?? activeSavedVersion?.pageSize ?? defaultPageSize;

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
        contentCustomized?: boolean;
        profileUpdatedAt?: string | null;
      }
    ): Promise<GeneralCvRecord | null> => {
      if (!onSaveGeneralCv) return null;
      const targetCode = normalizeCode(
        overrides?.languageCode ?? effectiveLanguageCode
      );
      const matchedSaved = savedGeneralCvs.find(
        (v) => normalizeCode(v.languageCode) === targetCode
      );
      const matchedProfile = profiles.find(
        (p) => normalizeCode(p.languageCode) === targetCode
      );
      const targetId =
        overrides?.id !== undefined ? overrides.id : (matchedSaved?.id ?? null);
      const targetName =
        overrides?.languageName ??
        matchedProfile?.languageName ??
        matchedSaved?.languageName ??
        getDisplayLanguageName(targetCode);
      const isPrimary =
        overrides?.isPrimary ??
        (matchedSaved ? matchedSaved.isPrimary : savedGeneralCvs.length === 0);
      const contentCustomized =
        overrides?.contentCustomized ??
        (draftContentCustomized || Boolean(matchedSaved?.contentCustomized));
      const profileUpdatedAt =
        overrides?.profileUpdatedAt !== undefined
          ? overrides.profileUpdatedAt
          : (matchedSaved?.profileUpdatedAt ??
            matchedProfile?.updatedAt ??
            (sourceProfile.updatedAt || null));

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
          contentCustomized,
          profileUpdatedAt,
        });
        initializedRef.current = true;
        return saved;
      } catch {
        return null;
      } finally {
        setSaving(false);
      }
    },
    [
      onSaveGeneralCv,
      effectiveLanguageCode,
      savedGeneralCvs,
      profiles,
      draftContentCustomized,
      sourceProfile.updatedAt,
    ]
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
        contentCustomized?: boolean;
        profileUpdatedAt?: string | null;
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
      const onlyHeadersChanged = hasOnlyHeaderOrLanguageChanged(document, next);
      const nextContentCustomized = onlyHeadersChanged ? isCustomized : true;
      const profileStamp =
        activeProfileRecord?.updatedAt || sourceProfile.updatedAt || null;

      if (!onlyHeadersChanged && !draftContentCustomized) {
        setSyncedRevision(profileRevision);
      }
      setDraft(next);
      setDraftContentCustomized(nextContentCustomized);
      scheduleAutoSave(next, effectiveLayoutId, effectivePageSize, {
        contentCustomized: nextContentCustomized,
        profileUpdatedAt: nextContentCustomized
          ? (activeSavedVersion?.profileUpdatedAt ?? profileStamp)
          : profileStamp,
      });
    },
    [
      document,
      isCustomized,
      activeProfileRecord?.updatedAt,
      sourceProfile.updatedAt,
      draftContentCustomized,
      profileRevision,
      effectiveLayoutId,
      effectivePageSize,
      activeSavedVersion?.profileUpdatedAt,
      scheduleAutoSave,
    ]
  );

  const handleLayoutChange = useCallback(
    (nextLayoutId: string) => {
      setLayoutId(nextLayoutId);
      scheduleAutoSave(document, nextLayoutId, effectivePageSize, {
        contentCustomized: isCustomized,
      });
    },
    [document, effectivePageSize, isCustomized, scheduleAutoSave]
  );

  const handlePageSizeChange = useCallback(
    (nextPageSize: PageSize) => {
      setPageSize(nextPageSize);
      scheduleAutoSave(document, effectiveLayoutId, nextPageSize, {
        contentCustomized: isCustomized,
      });
    },
    [document, effectiveLayoutId, isCustomized, scheduleAutoSave]
  );

  /**
   * Switches General CV to another saved Profile language, loading its saved General CV
   * headers/layout (and any local tweaks) or building cleanly from that language Profile,
   * and persists it as the active General CV language.
   */
  const handleSelectProfileLanguage = useCallback(
    async (languageCode: string, silent = false) => {
      const targetCode = normalizeCode(languageCode);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        await persistVersion(document, effectiveLayoutId, effectivePageSize);
      }

      const targetProfileRec = profiles.find(
        (p) => normalizeCode(p.languageCode) === targetCode
      );
      const targetSaved = savedGeneralCvs.find(
        (v) => normalizeCode(v.languageCode) === targetCode
      );
      const targetName =
        targetProfileRec?.languageName ??
        targetSaved?.languageName ??
        getDisplayLanguageName(targetCode);

      const nextLayout = targetSaved?.layoutId ?? effectiveLayoutId;
      const nextPage = targetSaved?.pageSize ?? effectivePageSize;
      const nextCustomized = Boolean(targetSaved?.contentCustomized);

      const nextDoc: CvDocument =
        targetSaved && nextCustomized
          ? targetSaved.document
          : {
              ...buildGeneralCvDocument(targetProfileRec?.profile ?? profile),
              language: targetCode,
              labels:
                targetSaved?.document.labels ??
                findLanguagePreset(targetCode)?.labels ??
                null,
            };

      initializedRef.current = true;
      setActiveLanguageCode(targetCode);
      setLayoutId(nextLayout);
      setPageSize(nextPage);
      setDraft(nextCustomized ? nextDoc : null);
      setDraftContentCustomized(nextCustomized);
      setSyncedRevision(profileRevision);

      await persistVersion(nextDoc, nextLayout, nextPage, {
        id: targetSaved?.id ?? null,
        languageCode: targetCode,
        languageName: targetName,
        isPrimary: true,
        contentCustomized: nextCustomized,
        profileUpdatedAt:
          targetSaved?.profileUpdatedAt ??
          targetProfileRec?.updatedAt ??
          null,
      });

      if (!silent) {
        onNotify(`General CV switched to ${targetName}.`);
      }
    },
    [
      document,
      effectiveLayoutId,
      effectivePageSize,
      persistVersion,
      profiles,
      savedGeneralCvs,
      profile,
      profileRevision,
      onNotify,
    ]
  );

  /**
   * Switches only the section headers & Present date label of the current General CV
   * to a language preset (offline), without disconnecting from the active Profile language.
   */
  const handleSwitchHeadersLanguage = useCallback(
    async (presetCode: string, presetName: string) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const preset = findLanguagePreset(presetCode);
      const nextDoc: CvDocument = preset
        ? {
            ...document,
            language: effectiveLanguageCode,
            labels: { ...preset.labels },
          }
        : applyLanguagePresetToDocument(document, presetCode);

      setDraft(nextDoc);
      await persistVersion(nextDoc, effectiveLayoutId, effectivePageSize, {
        languageCode: effectiveLanguageCode,
        languageName: activeLanguageName,
        contentCustomized: isCustomized,
      });
      onNotify(`CV headers switched to ${presetName}.`);
    },
    [
      document,
      effectiveLanguageCode,
      activeLanguageName,
      effectiveLayoutId,
      effectivePageSize,
      isCustomized,
      persistVersion,
      onNotify,
    ]
  );

  const handleSelectVersion = useCallback(
    (id: string) => {
      const target = savedGeneralCvs.find((v) => v.id === id);
      if (!target) return;
      void handleSelectProfileLanguage(target.languageCode, true);
    },
    [savedGeneralCvs, handleSelectProfileLanguage]
  );

  const handleDeleteVersion = useCallback(
    async (version: GeneralCvRecord) => {
      if (!onDeleteGeneralCv) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      await onDeleteGeneralCv(version.id);
      if (normalizeCode(version.languageCode) === effectiveLanguageCode) {
        setDraft(null);
        setDraftContentCustomized(false);
      }
    },
    [onDeleteGeneralCv, effectiveLanguageCode]
  );

  const handleResetToProfile = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const profileStamp =
      activeProfileRecord?.updatedAt || sourceProfile.updatedAt || null;
    const preservedLabels =
      document.labels ??
      activeSavedVersion?.document.labels ??
      findLanguagePreset(effectiveLanguageCode)?.labels ??
      null;

    const freshFromProfile: CvDocument = {
      ...buildGeneralCvDocument(sourceProfile),
      language: effectiveLanguageCode,
      labels: preservedLabels,
    };

    setDraft(null);
    setDraftContentCustomized(false);
    setSyncedRevision(profileRevision);

    if (activeSavedVersion || preservedLabels) {
      void persistVersion(freshFromProfile, effectiveLayoutId, effectivePageSize, {
        contentCustomized: false,
        profileUpdatedAt: profileStamp,
      });
    }
    onNotify(
      profiles.length > 1
        ? `General CV synced with your latest ${activeLanguageName} Profile.`
        : "General CV synced with your latest Profile."
    );
  }, [
    activeProfileRecord?.updatedAt,
    sourceProfile,
    document.labels,
    activeSavedVersion,
    effectiveLanguageCode,
    activeLanguageName,
    profiles.length,
    profileRevision,
    effectiveLayoutId,
    effectivePageSize,
    persistVersion,
    onNotify,
  ]);

  const handleProfileSaved = useCallback(
    (saved: UserProfile, savedLanguageCode?: string) => {
      const nextRevision = profileRevision + 1;
      setProfileRevision(nextRevision);
      const affectedCode = savedLanguageCode
        ? normalizeCode(savedLanguageCode)
        : effectiveLanguageCode;
      if (affectedCode === effectiveLanguageCode) {
        if (!isCustomized || !hasExportableProfileContent(saved)) {
          // Live-sync uncustomized General CV directly from updated Profile (preserving headers!).
          setDraft(null);
          setDraftContentCustomized(false);
          setSyncedRevision(nextRevision);
        }
      }
    },
    [profileRevision, effectiveLanguageCode, isCustomized]
  );

  const handleTemplateDeleted = useCallback((deletedTemplateId: string) => {
    setLayoutId((prev) => (prev === deletedTemplateId ? null : prev));
  }, []);

  return {
    activeProfile: sourceProfile,
    document,
    isCustomized,
    profileOutOfSync,
    layoutId: effectiveLayoutId,
    pageSize: effectivePageSize,
    saving,
    savedVersions: savedGeneralCvs,
    activeVersionId: activeSavedVersion?.id ?? null,
    activeLanguageCode: effectiveLanguageCode,
    activeLanguageName,
    setLayoutId: handleLayoutChange,
    setPageSize: handlePageSizeChange,
    handleDocumentChange,
    handleSelectProfileLanguage,
    handleSwitchHeadersLanguage,
    handleSelectVersion,
    handleDeleteVersion,
    handleResetToProfile,
    handleProfileSaved,
    handleTemplateDeleted,
  };
}
