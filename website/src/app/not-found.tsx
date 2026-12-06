import type { Metadata } from "next";
import Link from "next/link";
import { PaperPuffBrandMark, PaperPuffMiniMark } from "@/components/BrandMark";
import { GitHubNavButton } from "@/components/GitHubNavButton";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: `Page Not Found - ${siteConfig.name}`,
  description: `This page could not be found on ${siteConfig.name}.`,
};

export default function NotFound() {
  return (
    <div className="not-found-shell">
      <header className="site-header">
        <div className="wrap nav">
          <Link className="brand" href="/" aria-label="PaperPuff home">
            <PaperPuffBrandMark />
            <span className="brand-name">
              {siteConfig.domainLabel}
              <span>{siteConfig.domainSuffix}</span>
            </span>
          </Link>

          <nav className="not-found-top-nav" aria-label="Primary navigation">
            <Link href="/" className="legal-nav-pill">
              Home
            </Link>
            <Link href="/privacy" className="legal-nav-pill">
              Privacy
            </Link>
            <Link href="/terms" className="legal-nav-pill">
              Terms
            </Link>
            <GitHubNavButton />
          </nav>
        </div>
      </header>

      <main id="main" className="not-found-main">
        <div className="wrap not-found-grid">
          <div className="not-found-copy">
            <span className="eyebrow">
              <i aria-hidden="true" /> Error 404 · Page not found
            </span>
            <h1>
              This page isn&apos;t on our{" "}
              <span className="highlight">resume.</span>
            </h1>
            <p className="hero-lead">
              We checked every draft and folder, and we refuse to invent a page
              that doesn&apos;t exist. Let&apos;s get you back to PaperPuff.
            </p>

            <div className="not-found-actions">
              <Link className="button button-primary" href="/">
                Back to home
              </Link>
              <Link className="button" href="/#download">
                Download PaperPuff
              </Link>
            </div>

            <div className="not-found-links">
              <span>Looking for something else?</span>
              <div className="not-found-link-row">
                <Link href="/privacy">Privacy Policy</Link>
                <span aria-hidden="true">·</span>
                <Link href="/terms">Terms of Service</Link>
                <span aria-hidden="true">·</span>
                <a
                  href={`mailto:${siteConfig.contactEmail}`}
                  title={siteConfig.contactEmail}
                >
                  Contact
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href={siteConfig.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub
                </a>
              </div>
            </div>
          </div>

          <div className="not-found-art" aria-label="404 Page Not Found card">
            <div className="not-found-blob" aria-hidden="true" />

            <div className="not-found-window">
              <div className="window-bar">
                <div className="window-logo">
                  <PaperPuffMiniMark />
                  <span>PaperPuff - Fact Check</span>
                </div>
                <div className="window-dots not-found-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
              </div>

              <div className="not-found-window-body">
                <div className="not-found-status-row">
                  <span className="not-found-code">404</span>
                  <span className="not-found-mono-pill">HTTP NOT_FOUND</span>
                </div>

                <div className="not-found-checklist">
                  <div className="not-found-check-item">
                    <span className="check" aria-hidden="true">
                      ✓
                    </span>
                    <span>Zero invented pages or ghost routes</span>
                  </div>
                  <div className="not-found-check-item">
                    <span className="check" aria-hidden="true">
                      ✓
                    </span>
                    <span>Home, Privacy, and Terms are live and verified</span>
                  </div>
                </div>

                <div className="not-found-gap-note">
                  <strong>Gap flagged:</strong> The link you followed isn&apos;t
                  in our local route list. Double-check the URL or jump back
                  home.
                </div>

                <div className="not-found-card-footer">
                  <Link className="not-found-card-cta" href="/">
                    Open PaperPuff home →
                  </Link>
                </div>
              </div>
            </div>

            <div className="sticker not-found-sticker" aria-hidden="true">
              404
              <br />
              NO FICTION
            </div>

            <img
              src="/images/paperpuff-mascot.png"
              alt=""
              aria-hidden="true"
              className="not-found-mascot"
              width={142}
              height={141}
            />
          </div>
        </div>
      </main>

      <footer>
        <div className="wrap footer-row">
          <Link className="brand" href="/" aria-label="PaperPuff home">
            <PaperPuffBrandMark />
            <span className="brand-name">
              {siteConfig.domainLabel}
              <span>{siteConfig.domainSuffix}</span>
            </span>
          </Link>
          <p>
            Free, local-first, open-source software released under the MIT
            License.
          </p>
          <nav className="footer-links" aria-label="Footer navigation">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              title={siteConfig.contactEmail}
            >
              Contact
            </a>
            <a
              href={siteConfig.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
