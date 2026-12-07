"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";

export type VisitorOs = "macos" | "windows" | "other";
export type MacArchitecture = "apple" | "intel" | "unknown";

export interface ReleaseAssetInfo {
  url: string;
  fileName: string;
  sizeLabel: string;
}

export interface LatestReleaseInfo {
  version: string | null;
  macosApple: ReleaseAssetInfo | null;
  macosIntel: ReleaseAssetInfo | null;
  windows: ReleaseAssetInfo | null;
  windowsMsi: ReleaseAssetInfo | null;
  releasePageUrl: string;
  loading: boolean;
}

interface GithubAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GithubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  assets?: GithubAsset[];
}

interface NavigatorUAData {
  getHighEntropyValues?: (
    hints: string[]
  ) => Promise<{ architecture?: string }>;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function pickAssets(assets: GithubAsset[]): {
  macosApple: ReleaseAssetInfo | null;
  macosIntel: ReleaseAssetInfo | null;
  windows: ReleaseAssetInfo | null;
  windowsMsi: ReleaseAssetInfo | null;
} {
  const toInfo = (a: GithubAsset): ReleaseAssetInfo => ({
    url: a.browser_download_url,
    fileName: a.name,
    sizeLabel: formatSize(a.size),
  });

  const dmgAssets = assets.filter((a) => a.name.toLowerCase().endsWith(".dmg"));
  const macosIntelAsset =
    dmgAssets.find((a) => /x64|x86_64|intel/i.test(a.name)) ?? null;
  const macosAppleAsset =
    dmgAssets.find((a) => /aarch64|arm64|universal/i.test(a.name)) ??
    dmgAssets.find((a) => a !== macosIntelAsset) ??
    null;

  const winExeAsset =
    assets.find((a) => /x64-setup\.exe$/i.test(a.name)) ??
    assets.find((a) => /\.exe$/i.test(a.name)) ??
    null;
  const winMsiAsset =
    assets.find((a) => /\.msi$/i.test(a.name)) ?? null;
  const winAsset = winExeAsset ?? winMsiAsset;

  return {
    macosApple: macosAppleAsset ? toInfo(macosAppleAsset) : null,
    macosIntel: macosIntelAsset ? toInfo(macosIntelAsset) : null,
    windows: winAsset ? toInfo(winAsset) : null,
    windowsMsi:
      winMsiAsset && winMsiAsset !== winAsset ? toInfo(winMsiAsset) : null,
  };
}

export function useVisitorOs(): VisitorOs {
  const [os, setOs] = useState<VisitorOs>("other");

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    const platform = (navigator.platform || "").toLowerCase();
    if (platform.includes("mac") || ua.includes("macintosh") || ua.includes("mac os")) {
      setOs("macos");
    } else if (platform.includes("win") || ua.includes("windows")) {
      setOs("windows");
    } else {
      setOs("other");
    }
  }, []);

  return os;
}

/**
 * Best-effort macOS CPU architecture detection via User-Agent Client Hints
 * (available in Chromium browsers). Falls back to "unknown" in Safari/Firefox
 * because navigator.userAgent reports Intel on Apple Silicon Macs too.
 */
export function useMacArchitecture(visitorOs: VisitorOs): MacArchitecture {
  const [arch, setArch] = useState<MacArchitecture>("unknown");

  useEffect(() => {
    if (visitorOs !== "macos") {
      setArch("unknown");
      return;
    }

    let cancelled = false;
    const uaData = (navigator as Navigator & { userAgentData?: NavigatorUAData })
      .userAgentData;

    if (!uaData?.getHighEntropyValues) {
      return;
    }

    uaData
      .getHighEntropyValues(["architecture"])
      .then((values) => {
        if (cancelled) return;
        const detected = (values.architecture || "").toLowerCase();
        if (detected.includes("arm")) {
          setArch("apple");
        } else if (detected.includes("x86")) {
          setArch("intel");
        }
      })
      .catch(() => {
        // Ignore browsers that reject high-entropy hints
      });

    return () => {
      cancelled = true;
    };
  }, [visitorOs]);

  return arch;
}

/**
 * Fetches the latest GitHub Release assets directly in the browser so non-technical visitors
 * get instant 1-click macOS (.dmg) and Windows (.exe/.msi) download buttons right on the website.
 */
export function useLatestRelease(): LatestReleaseInfo {
  const [state, setState] = useState<LatestReleaseInfo>(() => ({
    version: null,
    macosApple: siteConfig.macosAppleDownloadUrl
      ? {
          url: siteConfig.macosAppleDownloadUrl,
          fileName: "PaperPuff-macOS-Apple-Silicon.dmg",
          sizeLabel: "",
        }
      : null,
    macosIntel: siteConfig.macosIntelDownloadUrl
      ? {
          url: siteConfig.macosIntelDownloadUrl,
          fileName: "PaperPuff-macOS-Intel.dmg",
          sizeLabel: "",
        }
      : null,
    windows: siteConfig.windowsDownloadUrl
      ? {
          url: siteConfig.windowsDownloadUrl,
          fileName: "PaperPuff-Windows-Setup.exe",
          sizeLabel: "",
        }
      : null,
    windowsMsi: null,
    releasePageUrl: siteConfig.releasesUrl,
    loading: true,
  }));

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${siteConfig.githubRepo}/releases/latest`,
          {
            headers: { Accept: "application/vnd.github+json" },
          }
        );
        if (!res.ok) {
          if (!cancelled) setState((prev) => ({ ...prev, loading: false }));
          return;
        }
        const data = (await res.json()) as GithubReleaseResponse;
        if (cancelled) return;
        const picked = pickAssets(data.assets ?? []);
        setState((prev) => ({
          version: data.tag_name ?? prev.version,
          macosApple: prev.macosApple ?? picked.macosApple,
          macosIntel: prev.macosIntel ?? picked.macosIntel,
          windows: prev.windows ?? picked.windows,
          windowsMsi: prev.windowsMsi ?? picked.windowsMsi,
          releasePageUrl: data.html_url ?? prev.releasePageUrl,
          loading: false,
        }));
      } catch {
        if (!cancelled) setState((prev) => ({ ...prev, loading: false }));
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
