import Link from "next/link";
import { PaperPuffBrandMark } from "@/components/BrandMark";
import { BuyMeACoffeeButton } from "@/components/BuyMeACoffeeButton";
import { DownloadProvider } from "@/components/DownloadProvider";
import { DownloadSection } from "@/components/DownloadSection";
import { HeroAppShowcase } from "@/components/HeroAppShowcase";
import { HeroDownloadCta } from "@/components/HeroDownloadCta";
import { Navbar } from "@/components/Navbar";
import { ProductShowcase } from "@/components/ProductShowcase";
import { siteConfig } from "@/config/site";
import { buildHomeJsonLd, serializeJsonLd } from "@/lib/structuredData";

const HOME_JSON_LD = serializeJsonLd(buildHomeJsonLd());

const OVERVIEW_CARDS = [
  {
    step: "01 · Offline Builder",
    icon: "▤",
    tone: "is-lime",
    title: "Resume & CV creator",
    description:
      "Import a PDF or build from scratch, add custom sections, and export crisp vector PDFs offline.",
    href: "/features#workflows",
    cta: "See workflows →",
  },
  {
    step: "02 · Honest Tailor",
    icon: "✦",
    tone: "is-pink",
    title: "Per-job CV tailor",
    description:
      "Match verified experience to any role with Guided Skill Check-In and zero invented claims.",
    href: "/features#skill-check-in",
    cta: "Try Skill Check-In →",
  },
  {
    step: "03 · Layouts",
    icon: "◧",
    tone: "is-blue",
    title: "ATS templates & studio",
    description:
      "Pick Classic Editorial, two-column Modern Executive, or style custom layouts with exact PDF parity.",
    href: "/templates",
    cta: "Explore templates →",
  },
  {
    step: "04 · Pipeline",
    icon: "✓",
    tone: "is-coffee",
    title: "Application tracker",
    description:
      "Keep every tailored CV snapshot, vacancy link, status, and interview note organized locally.",
    href: "/applications",
    cta: "Explore tracker →",
  },
];

const TRUST_HIGHLIGHTS = [
  { label: "AES-256 encrypted locally", href: "/features#privacy" },
  { label: "Offline, ChatGPT, Claude, Gemini & Ollama", href: "/features#connect-ai" },
  { label: "100% free & MIT open source", href: "/features#open-source" },
];

export default function HomePage() {
  return (
    <DownloadProvider>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: HOME_JSON_LD }}
      />
      <Navbar />

      <main id="main">
        {/* Hero */}
        <section className="hero" id="top">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <div className="hero-intro">
                <span className="eyebrow">
                  <i aria-hidden="true" />{" "}
                  <span className="hero-copy-desktop">
                    Free open-source resume &amp; CV builder · macOS &amp;
                    Windows
                  </span>
                  <span className="hero-copy-mobile">
                    Free resume &amp; CV builder · macOS &amp; Win
                  </span>
                </span>
                <h1>
                  Build your resume once.{" "}
                  <span className="highlight">Tailor your CV</span> for every
                  job.
                </h1>
                <p className="hero-lead">
                  <span className="hero-copy-desktop">
                    Free, offline-first desktop resume maker and honest CV
                    tailor. Export ATS-friendly PDFs anytime with zero
                    subscriptions or invented skills.
                  </span>
                  <span className="hero-copy-mobile">
                    Free offline resume maker &amp; honest CV tailor for every
                    role.
                  </span>
                </p>
              </div>

              <div className="hero-footer-copy">
                <HeroDownloadCta />

                <p className="proof-line">
                  <strong>100% free &amp; local-first.</strong> Build offline
                  with zero AI, or tailor per role with zero fiction.
                </p>
              </div>
            </div>

            <HeroAppShowcase />
          </div>
        </section>

        {/* Ticker */}
        <div className="ticker" aria-label="Highlights">
          <div className="wrap ticker-inner">
            <span>Free Resume &amp; CV Builder</span>
            <b aria-hidden="true">✳</b>
            <span>Honest CV Tailor</span>
            <b aria-hidden="true">✳</b>
            <span>Custom CV Sections</span>
            <b aria-hidden="true">✳</b>
            <span>Guided Skill Check-In</span>
            <b aria-hidden="true">✳</b>
            <span>ATS-Friendly Templates</span>
            <b aria-hidden="true">✳</b>
            <span>Vector PDF Export</span>
          </div>
        </div>

        {/* High-Level Overview */}
        <section className="overview-section" id="overview">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">One calm desktop app</span>
              <h2>Build offline. Tailor honestly. Stay organized.</h2>
              <p>
                Keep your career in one private local Profile - export anytime,
                or adapt for each job in seconds.
              </p>
            </div>

            <div className="overview-grid">
              {OVERVIEW_CARDS.map((card) => (
                <article
                  key={card.title}
                  className={`overview-card ${card.tone}`}
                >
                  <div className="overview-card-top">
                    <span className="overview-icon" aria-hidden="true">
                      {card.icon}
                    </span>
                    <span className="overview-step">{card.step}</span>
                  </div>
                  <h3>{card.title}</h3>
                  <p>{card.description}</p>
                  <Link className="feature-link" href={card.href}>
                    {card.cta}
                  </Link>
                </article>
              ))}
            </div>

            <div className="overview-dive-bar">
              <div className="overview-trust-pills" aria-label="Key guarantees">
                {TRUST_HIGHLIGHTS.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="overview-trust-pill"
                  >
                    <span aria-hidden="true">✓</span>
                    {item.label}
                  </Link>
                ))}
              </div>
              <Link className="button overview-dive-cta" href="/features">
                See all features, AI options &amp; FAQ →
              </Link>
            </div>
          </div>
        </section>

        {/* Real Product Screenshots Showcase */}
        <ProductShowcase />

        {/* Direct macOS & Windows Download Section */}
        <DownloadSection />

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
            <h2>Ready to build your best resume &amp; CV?</h2>
            <p>
              Free, open source, and encrypted on your machine - no accounts,
              subscriptions, or watermarks.
            </p>
            <div className="final-actions">
              <a className="button" href="#download">
                Download PaperPuff free
              </a>
              <Link className="text-link" href="/features">
                Explore all features →
              </Link>
              <BuyMeACoffeeButton label="Buy me a coffee" />
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap footer-row">
          <a className="brand" href="#top" aria-label="PaperPuff home">
            <PaperPuffBrandMark />
            <span className="brand-name">
              {siteConfig.domainLabel}
              <span>{siteConfig.domainSuffix}</span>
            </span>
          </a>
          <p>
            Free, open-source desktop resume builder, CV maker &amp; honest CV
            tailor.
          </p>
          <nav className="footer-links" aria-label="Footer navigation">
            <Link href="/features">Features</Link>
            <Link href="/templates">Templates</Link>
            <Link href="/applications">Applications</Link>
            <a href="#download">Download</a>
            <Link href="/features#faq">FAQ</Link>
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
            <a
              href={siteConfig.githubSponsorsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Sponsor
            </a>
            <a
              href={siteConfig.buyMeACoffeeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Buy me a coffee
            </a>
          </nav>
        </div>
      </footer>
    </DownloadProvider>
  );
}
