import Link from "next/link";
import type { ReactNode } from "react";
import { siteConfig } from "@/config/site";
import { PaperPuffBrandMark } from "./BrandMark";
import { GitHubNavButton } from "./GitHubNavButton";

interface LegalPageLayoutProps {
  activePage: "privacy" | "terms";
  eyebrow: string;
  title: string;
  lastUpdated: string;
  summary: string;
  children: ReactNode;
}

export function LegalPageLayout({
  activePage,
  eyebrow,
  title,
  lastUpdated,
  summary,
  children,
}: LegalPageLayoutProps) {
  return (
    <div className="legal-shell">
      <header className="site-header">
        <div className="wrap nav">
          <Link className="brand" href="/" aria-label="PaperPuff home">
            <PaperPuffBrandMark />
            <span className="brand-name">
              {siteConfig.domainLabel}
              <span>{siteConfig.domainSuffix}</span>
            </span>
          </Link>

          <nav className="legal-top-nav" aria-label="Legal navigation">
            <Link
              href="/privacy"
              className={`legal-nav-pill ${activePage === "privacy" ? "is-active" : ""}`}
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className={`legal-nav-pill ${activePage === "terms" ? "is-active" : ""}`}
            >
              Terms of Service
            </Link>
            <GitHubNavButton />
          </nav>
        </div>
      </header>

      <main className="legal-main">
        <div className="wrap legal-wrap">
          <Link href="/" className="legal-back-link">
            ← Back to PaperPuff
          </Link>

          <article className="legal-card">
            <div className="legal-header">
              <span className="section-pill">{eyebrow}</span>
              <h1>{title}</h1>
              <p className="legal-updated">Last updated: {lastUpdated}</p>
            </div>

            <div className="legal-tldr" role="note" aria-label="Plain-English summary">
              <strong>The short version:</strong> {summary}
            </div>

            <div className="legal-prose">{children}</div>
          </article>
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
