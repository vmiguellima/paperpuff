"use client";

import { useLatestRelease, useVisitorOs } from "@/lib/useLatestRelease";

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

export function DownloadSection() {
  const visitorOs = useVisitorOs();
  const release = useLatestRelease();

  const macPrimaryHref = release.macosApple?.url ?? release.releasePageUrl;
  const macIsDirect = Boolean(release.macosApple?.url);
  const winHref = release.windows?.url ?? release.releasePageUrl;
  const winIsDirect = Boolean(release.windows?.url);

  return (
    <section className="download-section" id="download">
      <div className="wrap">
        <div className="section-heading">
          <span className="section-pill">
            Free desktop app{release.version ? ` · ${release.version}` : ""}
          </span>
          <h2>Download PaperPuff in one click.</h2>
          <p>
            No account, no subscription, and no developer tools needed. Pick
            your computer and start tailoring in under a minute.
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
              {visitorOs === "macos" && (
                <span className="recommended-pill">Recommended for your Mac</span>
              )}
            </div>

            <h3>PaperPuff for macOS</h3>
            <p className="download-sub">
              Universal / Apple Silicon &amp; Intel installer (.dmg). Requires
              macOS 12 or newer.
            </p>

            <div className="download-actions">
              <a
                className="button button-primary download-btn"
                href={macPrimaryHref}
                {...(macIsDirect
                  ? { download: release.macosApple?.fileName }
                  : { target: "_blank", rel: "noopener noreferrer" })}
              >
                <span>
                  Download for macOS
                  {release.macosApple?.sizeLabel
                    ? ` (${release.macosApple.sizeLabel})`
                    : ""}
                </span>
              </a>

              {release.macosIntel &&
                release.macosIntel.url !== release.macosApple?.url && (
                  <a
                    className="download-alt-link"
                    href={release.macosIntel.url}
                    download={release.macosIntel.fileName}
                  >
                    Using an older Intel Mac? Download Intel installer
                    {release.macosIntel.sizeLabel
                      ? ` (${release.macosIntel.sizeLabel})`
                      : ""}
                  </a>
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
              {visitorOs === "windows" && (
                <span className="recommended-pill">Recommended for your PC</span>
              )}
            </div>

            <h3>PaperPuff for Windows</h3>
            <p className="download-sub">
              64-bit Windows installer (.exe / .msi). Works on Windows 10 and
              Windows 11.
            </p>

            <div className="download-actions">
              <a
                className="button download-btn download-btn-win"
                href={winHref}
                {...(winIsDirect
                  ? { download: release.windows?.fileName }
                  : { target: "_blank", rel: "noopener noreferrer" })}
              >
                <span>
                  Download for Windows
                  {release.windows?.sizeLabel
                    ? ` (${release.windows.sizeLabel})`
                    : ""}
                </span>
              </a>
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
