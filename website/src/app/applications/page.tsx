import type { Metadata } from "next";
import Link from "next/link";
import { ApplicationsTrackerShowcase } from "@/components/ApplicationsTrackerShowcase";
import { PaperPuffBrandMark } from "@/components/BrandMark";
import { BuyMeACoffeeButton } from "@/components/BuyMeACoffeeButton";
import { Navbar } from "@/components/Navbar";
import { siteConfig } from "@/config/site";
import { DEMO_STATUS_OPTIONS } from "@/lib/applicationsShowcaseData";
import { buildSubpageJsonLd, serializeJsonLd } from "@/lib/structuredData";

const applicationsTitle =
  "Job Application Tracker & Tailored Resume / CV Snapshots | PaperPuff";
const applicationsDescription =
  "Keep every job application, tailored resume and CV snapshot, vacancy link, interview note, and status stage organized locally in PaperPuff - encrypted on your device with zero spreadsheets.";

export const metadata: Metadata = {
  title: applicationsTitle,
  description: applicationsDescription,
  alternates: {
    canonical: "/applications",
  },
  openGraph: {
    title: applicationsTitle,
    description:
      "Search by role or company, filter by 6 clear stages, log interview notes, and reopen the exact tailored resume or CV version you sent for every application - all stored locally.",
    url: `${siteConfig.siteUrl}/applications`,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
    images: [siteConfig.ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: applicationsTitle,
    description: applicationsDescription,
    images: [
      {
        url: siteConfig.ogImage.url,
        alt: siteConfig.ogImage.alt,
      },
    ],
  },
};

const APPLICATIONS_JSON_LD = serializeJsonLd(
  buildSubpageJsonLd({
    path: "/applications",
    name: applicationsTitle,
    description: applicationsDescription,
    breadcrumbName: "Job Application Tracker",
  })
);

const CAPABILITIES = [
  {
    icon: "▤",
    title: "Frozen resume & CV snapshot per role",
    body: "Every application saves its own tailored CV or resume document and chosen template layout. Reopen the exact PDF content you submitted weeks later - editing or deleting one role never touches your master Profile.",
  },
  {
    icon: "✓",
    title: "Instant status filters & search",
    body: "Filter your list by stage with live counts (Draft, Applied, Interviewing, Offer, Rejected, Withdrawn), search across job titles, companies, and cities, and update any status inline without opening a menu maze.",
  },
  {
    icon: "✎",
    title: "Vacancy archive & interview log",
    body: "Keep the original job URL, extracted requirements, application date, and a dedicated Notes & interview log right next to your CV - ideal for recruiter names, referral details, follow-ups, and questions.",
  },
  {
    icon: "↻",
    title: "Re-tailor & Fact Check on demand",
    body: "Added a new project or skill to your Profile? Hit Re-tailor to refresh an application from your latest facts, and inspect the Fact Check tab before interviews to review matched strengths and honest vacancy gaps.",
  },
];

const WORKFLOW_STEPS = [
  {
    num: "1",
    title: "Paste a job URL or description",
    body: "PaperPuff fetches the public vacancy page directly from your device (or accepts pasted text when a site requires login) and extracts the role title, company, location, and key requirements for your review.",
  },
  {
    num: "2",
    title: "Review, style, and save the snapshot",
    body: "Your new application opens in a split-pane workspace with your tailored resume or CV beside a live A4 or Letter preview. Pick any built-in or custom template, tweak wording, export a vector PDF, and mark it Applied.",
  },
  {
    num: "3",
    title: "Track progress through every round",
    body: "Move roles across stages inline from the Applications list or inside Job & Status. Log recruiter calls, check flagged vacancy gaps before interviews, and always know which resume or CV version went where.",
  },
];

const PRIVACY_GUARDS = [
  {
    icon: "⌂",
    title: "AES-256-GCM encrypted on your device",
    body: "Your entire application history - roles, dates, recruiter notes, extracted job details, and tailored CV snapshots - lives locally inside an encrypted SQLite database. Nothing is uploaded to a PaperPuff server.",
  },
  {
    icon: "⌑",
    title: "No spreadsheets, accounts, or paywalls",
    body: "Track as many applications as your job search takes with zero seat limits, zero browser extensions snooping on job boards, and zero subscription lock-in to access your own history.",
  },
  {
    icon: "✓",
    title: "Safe cleanup, untouched master Profile",
    body: "Deleting a draft or closed application removes only that role and its tailored snapshot after confirmation. Your core Profile stays clean and ready for the next opportunity.",
  },
];

export default function ApplicationsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: APPLICATIONS_JSON_LD }}
      />
      <Navbar isSubpage />

      <main id="main">
        {/* Hero */}
        <section className="templates-hero">
          <div className="wrap templates-hero-inner">
            <Link href="/" className="legal-back-link">
              ← Back to PaperPuff
            </Link>

            <span className="eyebrow">
              <i aria-hidden="true" /> Built-in Job Application Tracker · Saved
              Resume &amp; CV Snapshots · Encrypted Locally
            </span>

            <h1>
              Track every application without{" "}
              <span className="highlight">spreadsheet chaos.</span>
            </h1>

            <p className="templates-hero-lead">
              Never wonder &ldquo;which resume or CV version did I send
              them?&rdquo; again. PaperPuff pairs every tracked role with its
              exact tailored CV snapshot, original job posting, interview notes,
              and Fact Check report - in one calm, local-first workspace.
            </p>

            <div className="templates-hero-actions">
              <a className="button" href="#tracker-demo">
                Try interactive tracker
              </a>
              <Link className="text-link" href="/#download">
                Download PaperPuff free →
              </Link>
            </div>
          </div>
        </section>

        {/* Interactive Tracker Demo */}
        <section className="templates-playground-section" id="tracker-demo">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">✦ Interactive preview</span>
              <h2>Click around a real PaperPuff application list.</h2>
              <p>
                Filter by stage, search by company or city, change any status
                dropdown inline, or click a role to inspect its saved notes,
                frozen CV snapshot, and Fact Check gaps.
              </p>
            </div>

            <ApplicationsTrackerShowcase />
          </div>
        </section>

        {/* Six Clear Pipeline Stages */}
        <section className="content-section" id="stages">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">Six calm stages</span>
              <h2>Clear pipeline statuses built for real job hunts.</h2>
              <p>
                No cluttered kanban boards or noisy analytics - just six honest
                stages that automatically appear as filter pills whenever you
                have applications in them.
              </p>
            </div>

            <div className="stages-grid">
              {DEMO_STATUS_OPTIONS.map((stage) => (
                <article key={stage.value} className="stage-card">
                  <div className="stage-card-top">
                    <span
                      className="tracker-status-pill"
                      style={{
                        background: stage.badgeBg,
                        color: stage.badgeText,
                      }}
                    >
                      <span
                        className="tracker-dot"
                        style={{ background: stage.dotColor }}
                        aria-hidden="true"
                      />
                      {stage.label}
                    </span>
                  </div>
                  <p>{stage.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Real Desktop App Screenshot */}
        <section className="tracker-screenshot-section" id="desktop-view">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">Inside the desktop app</span>
              <h2>One clean table. Every CV one click away.</h2>
              <p>
                Here is how the Applications view looks inside PaperPuff on
                macOS and Windows - instant status filters, live search, inline
                stage switching, and direct access to each tailored CV.
              </p>
            </div>

            <div className="showcase-frame">
              <div className="showcase-chrome" aria-hidden="true">
                <div className="showcase-dots">
                  <i />
                  <i />
                  <i />
                </div>
                <span className="showcase-chrome-title">
                  PaperPuff - Applications
                </span>
              </div>

              <div className="showcase-viewport">
                <img
                  src="/images/showcase-tracker.png"
                  alt="PaperPuff desktop app Applications view listing tracked roles, companies, dates, status filters, search box, and inline status dropdowns"
                  className="showcase-img"
                  width={1280}
                  height={820}
                />
              </div>

              <div className="showcase-caption">
                <span className="showcase-caption-badge">Calm workspace</span>
                <div>
                  <h3>Every role, date, status, and CV in sync.</h3>
                  <p>
                    Click any row or &ldquo;Open CV&rdquo; to jump straight into
                    the three-tab workspace: Edit CV, Job &amp; Status, and Fact
                    Check - right beside your live A4 or Letter preview.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="how" id="workflow">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">End-to-end flow</span>
              <h2>From saved vacancy URL to offer day.</h2>
              <p>
                Tracking isn&apos;t a separate chore bolted onto the side - it
                happens automatically every time you tailor a CV.
              </p>
            </div>

            <div className="steps">
              {WORKFLOW_STEPS.map((step) => (
                <article key={step.num} className="step">
                  <span className="step-num">{step.num}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="content-section" id="capabilities">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">What stays saved</span>
              <h2>Everything you need before the recruiter calls back.</h2>
              <p>
                When a company replies three weeks later, all the context is
                already waiting in one record.
              </p>
            </div>

            <div className="features">
              {CAPABILITIES.map((cap) => (
                <article key={cap.title} className="feature">
                  <span className="feature-icon" aria-hidden="true">
                    {cap.icon}
                  </span>
                  <h3>{cap.title}</h3>
                  <p>{cap.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Local-First Privacy */}
        <section className="privacy" id="tracker-privacy">
          <div className="wrap privacy-box">
            <div className="privacy-heading">
              <h2>Your job search stays private.</h2>
              <p>
                Where you are applying, who you are interviewing with, and what
                you wrote in your notes belong strictly on your own computer.
              </p>
            </div>

            <div className="privacy-list">
              {PRIVACY_GUARDS.map((item) => (
                <article key={item.title} className="privacy-item">
                  <span className="icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="final-cta">
          <div className="wrap final-box">
            <img
              src="/images/paperpuff-mascot.png"
              alt=""
              aria-hidden="true"
              className="final-mascot"
              width={112}
              height={111}
            />
            <h2>Tailor once per role. Never lose track again.</h2>
            <p>
              Download PaperPuff free for macOS or Windows to tailor grounded
              CVs, pick a clean template, and track every application in one
              encrypted local workspace.
            </p>
            <div className="final-actions">
              <Link className="button" href="/#download">
                Download PaperPuff free
              </Link>
              <Link className="text-link" href="/templates">
                Explore CV Templates →
              </Link>
              <BuyMeACoffeeButton label="Buy me a coffee" />
            </div>
          </div>
        </section>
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
            Made for real people, real experience, and slightly less stressful
            applications.
          </p>
          <nav className="footer-links" aria-label="Footer navigation">
            <Link href="/features">Features</Link>
            <Link href="/templates">Templates</Link>
            <Link href="/applications">Applications</Link>
            <Link href="/#download">Download</Link>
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
    </>
  );
}
