"use client";

import { useDownloadContext } from "./DownloadProvider";
import type { ActiveDownload } from "./DownloadThankYouModal";

function AppleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83ZM15.96 6.33c.67-.81 1.12-1.94 1-3.08-.96.04-2.13.64-2.82 1.45-.61.7-.115 1.85-.99 2.96 1.07.08 2.15-.52 2.81-1.33Z" />
    </svg>
  );
}

function WindowsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3 5.55 10.35 4.5v7.05H3V5.55Zm0 12.9 7.35 1.05v-6.95H3v5.9Zm8.25 1.18L21 21v-8.45h-9.75v7.08Zm0-15.26v7.18H21V3l-9.75 1.37Z" />
    </svg>
  );
}

function DownloadArrowIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4v12" />
      <path d="m7 11 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  );
}

export function DownloadSection() {
  const { visitorOs, macArch, release, notifyDownloadStarted } =
    useDownloadContext();

  const hasSeparateMacBuilds = Boolean(
    release.macosApple &&
      release.macosIntel &&
      release.macosIntel.url !== release.macosApple.url
  );

  const macPrimaryIsUniversal = Boolean(
    release.macosApple &&
      !hasSeparateMacBuilds &&
      /universal/i.test(
        `${release.macosApple.fileName} ${release.macosApple.url}`
      )
  );

  const macPrimaryIsIntelOnly = Boolean(
    !release.loading && !release.macosApple && release.macosIntel
  );

  const macPrimaryIsAppleOnly = Boolean(
    !release.loading &&
      release.macosApple &&
      !release.macosIntel &&
      !macPrimaryIsUniversal
  );

  const showDualMacButtons =
    !macPrimaryIsUniversal && !macPrimaryIsIntelOnly && !macPrimaryIsAppleOnly;

  const preferIntelFirst = macArch === "intel";

  const macSubtitle = macPrimaryIsUniversal
    ? "Universal installer (.dmg) for Apple Silicon & Intel. Requires macOS 12 or newer."
    : macPrimaryIsIntelOnly
      ? "Native Intel installer (.dmg). Requires macOS 12 or newer."
      : macPrimaryIsAppleOnly
        ? "Native Apple Silicon installer (.dmg). Requires macOS 12 or newer."
        : "Separate native .dmg installers for Apple Silicon and Intel Macs. Requires macOS 12 or newer.";

  const appleSiliconOption = {
    id: "macos-apple" as const,
    title: "Apple Silicon",
    subtitle: "M1, M2, M3, M4 Macs",
    asset: release.macosApple,
    href: release.macosApple?.url ?? release.releasePageUrl,
    isDirect: Boolean(release.macosApple?.url),
    sizeLabel: release.macosApple?.sizeLabel || ".dmg",
    activeDownload: {
      target: "macos-apple",
      label: "macOS · Apple Silicon (M1–M4)",
      os: "macos",
      asset: release.macosApple ?? {
        url: release.releasePageUrl,
        fileName: "Paperpuff_*_aarch64.dmg",
        sizeLabel: "",
      },
      isDirect: Boolean(release.macosApple?.url),
    } satisfies ActiveDownload,
  };

  const intelMacOption = {
    id: "macos-intel" as const,
    title: "Intel Mac",
    subtitle: "Intel-based Macs (x64)",
    asset: release.macosIntel,
    href: release.macosIntel?.url ?? release.releasePageUrl,
    isDirect: Boolean(release.macosIntel?.url),
    sizeLabel: release.macosIntel?.sizeLabel || ".dmg",
    activeDownload: {
      target: "macos-intel",
      label: "macOS · Intel (x64)",
      os: "macos",
      asset: release.macosIntel ?? {
        url: release.releasePageUrl,
        fileName: "Paperpuff_*_x64.dmg",
        sizeLabel: "",
      },
      isDirect: Boolean(release.macosIntel?.url),
    } satisfies ActiveDownload,
  };

  const orderedMacOptions = preferIntelFirst
    ? [intelMacOption, appleSiliconOption]
    : [appleSiliconOption, intelMacOption];

  const singleMacAsset = macPrimaryIsIntelOnly
    ? release.macosIntel
    : release.macosApple;
  const singleMacHref = singleMacAsset?.url ?? release.releasePageUrl;
  const singleMacDownload: ActiveDownload = {
    target: macPrimaryIsUniversal
      ? "macos-universal"
      : macPrimaryIsIntelOnly
        ? "macos-intel"
        : "macos-apple",
    label: macPrimaryIsUniversal
      ? "macOS · Universal"
      : macPrimaryIsIntelOnly
        ? "macOS · Intel (x64)"
        : "macOS · Apple Silicon (M1–M4)",
    os: "macos",
    asset: singleMacAsset ?? {
      url: release.releasePageUrl,
      fileName: macPrimaryIsIntelOnly
        ? "Paperpuff_*_x64.dmg"
        : "Paperpuff_*_aarch64.dmg",
      sizeLabel: "",
    },
    isDirect: Boolean(singleMacAsset?.url),
  };

  const winHref = release.windows?.url ?? release.releasePageUrl;
  const winIsDirect = Boolean(release.windows?.url);
  const winDownload: ActiveDownload = {
    target: "windows-exe",
    label: "Windows · 64-bit",
    os: "windows",
    asset: release.windows ?? {
      url: release.releasePageUrl,
      fileName: "Paperpuff_*_x64-setup.exe",
      sizeLabel: "",
    },
    isDirect: winIsDirect,
  };

  const winMsiDownload: ActiveDownload | null = release.windowsMsi
    ? {
        target: "windows-msi",
        label: "Windows · 64-bit (MSI)",
        os: "windows",
        asset: release.windowsMsi,
        isDirect: true,
      }
    : null;

  return (
    <section className="download-section" id="download">
      <div className="wrap">
        <div className="section-heading">
          <span className="section-pill">
            Free desktop app{release.version ? ` · ${release.version}` : ""}
          </span>
          <h2>Download PaperPuff in one click.</h2>
          <p>
            No account, no subscription, and no watermarks. Pick your computer
            and start building or tailoring your CV in under a minute.
          </p>
        </div>

        <div className="download-grid">
          {/* macOS Card */}
          <article
            className={`download-card ${visitorOs === "macos" ? "recommended" : ""}`}
          >
            <div className="download-card-top">
              <span className="os-badge os-mac">
                <AppleIcon />
              </span>
              {visitorOs === "macos" ? (
                <span className="recommended-pill">
                  Recommended for your Mac
                </span>
              ) : (
                <span className="arch-count-pill">Apple Silicon &amp; Intel</span>
              )}
            </div>

            <h3>PaperPuff for macOS</h3>
            <p className="download-sub">{macSubtitle}</p>

            <div className="download-actions">
              {showDualMacButtons ? (
                orderedMacOptions.map((option, idx) => (
                  <a
                    key={option.id}
                    id={`download-${option.id}`}
                    className={`download-option-btn ${
                      idx === 0
                        ? "download-option-primary"
                        : "download-option-secondary"
                    }`}
                    href={option.href}
                    onClick={() => notifyDownloadStarted(option.activeDownload)}
                    {...(option.isDirect && option.asset
                      ? { download: option.asset.fileName }
                      : { target: "_blank", rel: "noopener noreferrer" })}
                  >
                    <span className="download-option-copy">
                      <span className="download-option-title">
                        {option.title}
                      </span>
                      <span className="download-option-desc">
                        {option.subtitle}
                      </span>
                    </span>
                    <span className="download-option-meta">
                      <span className="download-option-size">
                        {option.sizeLabel}
                      </span>
                      <DownloadArrowIcon />
                    </span>
                  </a>
                ))
              ) : (
                <a
                  id="download-macos"
                  className="download-option-btn download-option-primary"
                  href={singleMacHref}
                  onClick={() => notifyDownloadStarted(singleMacDownload)}
                  {...(singleMacAsset
                    ? { download: singleMacAsset.fileName }
                    : { target: "_blank", rel: "noopener noreferrer" })}
                >
                  <span className="download-option-copy">
                    <span className="download-option-title">
                      {macPrimaryIsUniversal
                        ? "Download for macOS"
                        : macPrimaryIsIntelOnly
                          ? "Intel Mac"
                          : "Apple Silicon"}
                    </span>
                    <span className="download-option-desc">
                      {macPrimaryIsUniversal
                        ? "Apple Silicon & Intel (.dmg)"
                        : macPrimaryIsIntelOnly
                          ? "Intel-based Macs (x64)"
                          : "M1, M2, M3, M4 Macs"}
                    </span>
                  </span>
                  <span className="download-option-meta">
                    <span className="download-option-size">
                      {singleMacAsset?.sizeLabel || ".dmg"}
                    </span>
                    <DownloadArrowIcon />
                  </span>
                </a>
              )}

              {showDualMacButtons && (
                <p className="download-arch-hint">
                  <strong>Not sure which Mac?</strong> Open{" "}
                  <span>Apple menu → About This Mac</span>: <em>Chip</em> =
                  Apple Silicon, <em>Processor</em> = Intel.
                </p>
              )}
            </div>

            <p className="download-footnote">
              Open the downloaded file and drag PaperPuff into Applications.
            </p>
          </article>

          {/* Windows Card */}
          <article
            className={`download-card ${visitorOs === "windows" ? "recommended" : ""}`}
          >
            <div className="download-card-top">
              <span className="os-badge os-win">
                <WindowsIcon />
              </span>
              {visitorOs === "windows" ? (
                <span className="recommended-pill">
                  Recommended for your PC
                </span>
              ) : (
                <span className="arch-count-pill">Windows 10 &amp; 11</span>
              )}
            </div>

            <h3>PaperPuff for Windows</h3>
            <p className="download-sub">
              64-bit Windows installer (.exe / .msi). Works on Windows 10 and
              Windows 11.
            </p>

            <div className="download-actions">
              <a
                id="download-windows-exe"
                className="download-option-btn download-option-win"
                href={winHref}
                onClick={() => notifyDownloadStarted(winDownload)}
                {...(winIsDirect && release.windows
                  ? { download: release.windows.fileName }
                  : { target: "_blank", rel: "noopener noreferrer" })}
              >
                <span className="download-option-copy">
                  <span className="download-option-title">Windows 64-bit</span>
                  <span className="download-option-desc">
                    Standard installer (.exe)
                  </span>
                </span>
                <span className="download-option-meta">
                  <span className="download-option-size">
                    {release.windows?.sizeLabel || ".exe"}
                  </span>
                  <DownloadArrowIcon />
                </span>
              </a>

              {winMsiDownload && (
                <a
                  id="download-windows-msi"
                  className="download-alt-link"
                  href={winMsiDownload.asset.url}
                  download={winMsiDownload.asset.fileName}
                  onClick={() => notifyDownloadStarted(winMsiDownload)}
                >
                  Prefer MSI package? Download .msi
                  {winMsiDownload.asset.sizeLabel
                    ? ` (${winMsiDownload.asset.sizeLabel})`
                    : ""}
                </a>
              )}
            </div>

            <p className="download-footnote">
              Run the installer and PaperPuff launches right from your Start
              menu.
            </p>
          </article>
        </div>

        <p className="download-all-note">
          Looking for Linux or older builds?{" "}
          <a
            href={release.releasePageUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Browse all releases
          </a>
          .
        </p>
      </div>
    </section>
  );
}
