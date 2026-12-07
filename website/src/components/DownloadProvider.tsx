"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import {
  useLatestRelease,
  useMacArchitecture,
  useVisitorOs,
} from "@/lib/useLatestRelease";
import type {
  LatestReleaseInfo,
  MacArchitecture,
  VisitorOs,
} from "@/lib/useLatestRelease";
import { DownloadThankYouModal } from "./DownloadThankYouModal";
import type { ActiveDownload } from "./DownloadThankYouModal";

interface DownloadContextValue {
  visitorOs: VisitorOs;
  macArch: MacArchitecture;
  release: LatestReleaseInfo;
  notifyDownloadStarted: (download: ActiveDownload) => void;
}

const DownloadContext = createContext<DownloadContextValue | null>(null);

export function DownloadProvider({ children }: { children: ReactNode }) {
  const visitorOs = useVisitorOs();
  const macArch = useMacArchitecture(visitorOs);
  const release = useLatestRelease();
  const [activeDownload, setActiveDownload] = useState<ActiveDownload | null>(
    null
  );

  const notifyDownloadStarted = useCallback((download: ActiveDownload) => {
    setActiveDownload(download);
  }, []);

  const handleClose = useCallback(() => {
    setActiveDownload(null);
  }, []);

  const value = useMemo<DownloadContextValue>(
    () => ({
      visitorOs,
      macArch,
      release,
      notifyDownloadStarted,
    }),
    [visitorOs, macArch, release, notifyDownloadStarted]
  );

  return (
    <DownloadContext.Provider value={value}>
      {children}
      <DownloadThankYouModal
        download={activeDownload}
        release={release}
        onClose={handleClose}
        onSwitchDownload={notifyDownloadStarted}
      />
    </DownloadContext.Provider>
  );
}

export function useDownloadContext(): DownloadContextValue {
  const ctx = useContext(DownloadContext);
  if (!ctx) {
    throw new Error(
      "useDownloadContext must be used inside a DownloadProvider"
    );
  }
  return ctx;
}
