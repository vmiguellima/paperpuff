import type { Metadata } from "next";
import Link from "next/link";
import { PaperPuffBrandMark } from "@/components/BrandMark";
import { BuyMeACoffeeButton } from "@/components/BuyMeACoffeeButton";
import { MiniCvPreview } from "@/components/MiniCvPreview";
import { Navbar } from "@/components/Navbar";
import { TemplatesStudioShowcase } from "@/components/TemplatesStudioShowcase";
import { siteConfig } from "@/config/site";
import { buildSubpageJsonLd, serializeJsonLd } from "@/lib/structuredData";
import { SHOWCASE_PRESETS } from "@/lib/templateShowcaseData";

const templatesTitle =
  "Free ATS-Friendly Resume & CV Templates Studio | PaperPuff";
const templatesDescription =
  "Explore PaperPuff's built-in Classic Editorial and Modern Executive resume and CV templates, visual Style Studio, and injection-free AI template generator with 1:1 native vector PDF export.";

export const metadata: Metadata = {
  title: templatesTitle,
  description: templatesDescription,
  alternates: {
    canonical: "/templates",
  },
  openGraph: {
    title: templatesTitle,
    description:
      "Pick Classic Editorial or Modern Executive resume and CV templates, customize every design token visually, or describe a style for AI - with WCAG contrast checks and exact PDF parity.",
    url: `${siteConfig.siteUrl}/templates`,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
    images: [siteConfig.ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: templatesTitle,
    description: templatesDescription,
    images: [
      {
        url: siteConfig.ogImage.url,
        alt: siteConfig.ogImage.alt,
      },
    ],
  },
};

const TEMPLATES_JSON_LD = serializeJsonLd(
  buildSubpageJsonLd({
    path: "/templates",
    name: templatesTitle,
    description: templatesDescription,
    breadcrumbName: "Resume & CV Templates",
  })
);

const CAPABILITIES = [
  {
    icon: "◧",
    title: "Full visual style controls",
    body: "Switch between single-column and left/right two-column sidebar layouts, 4 header treatments, 4 section heading styles, 3 bundled font pairings (Liberation Sans & Serif), 3 skill displays, 3 bullet markers, density/margin sliders, and accessible section reordering.",
  },
  {
    icon: "✦",
    title: "AI template generator (online or offline)",
    body: "Describe any mood or structure in plain English using Sign in with ChatGPT, OpenAI API, Claude, Gemini, Ollama, or PaperPuff's zero-network offline style synthesizer. Generate from scratch or iteratively refine any template.",
  },
  {
    icon: "▤",
    title: "Exact 1:1 vector PDF parity",
    body: "Both the live React preview and the native Rust printpdf engine consume the exact same declarative style tokens - with ISO 32000 TrueType EM font metrics, orphan protection, and continuous multi-page sidebar chrome.",
  },
  {
    icon: "⌂",
    title: "Encrypted local template library",
    body: "Save up to 50 custom templates in your AES-256-GCM encrypted SQLite database, set any built-in or custom template as your default, duplicate built-in layouts as starting points, and swap layouts per application.",
  },
];

const SECURITY_GUARDS = [
  {
    icon: "⌑",
    title: "Zero HTML, CSS, or script injection",
    body: "Custom and AI-generated templates use a strictly typed, closed JSON token schema mapped only to validated #RRGGBB CSS custom properties and clamped numbers - never raw HTML, dynamic <style> tags, or external URLs.",
  },
  {
    icon: "✓",
    title: "Automatic WCAG 2.1 AA contrast checks",
    body: "Every palette is validated in Rust for >= 4.5:1 body and heading contrast on white and tinted surfaces, light printable sidebars, and readable banner text - surfacing any automatic adjustments transparently.",
  },
  {
    icon: "⌂",
    title: "Zero personal CV data sent to AI",
    body: "When generating a template, only your length-bounded, XML-delimited visual style prompt leaves the device. Your name, contact details, employers, and career history stay strictly local.",
  },
];

export default function TemplatesPage() {
  const classic = SHOWCASE_PRESETS[0];
  const executive = SHOWCASE_PRESETS[1];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: TEMPLATES_JSON_LD }}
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
              <i aria-hidden="true" /> ATS-Friendly Resume &amp; CV Layouts ·
              Visual Style Studio · AI Generator
            </span>

            <h1>
              Resume &amp; CV templates that look{" "}
              <span className="highlight">deliberately yours.</span>
            </h1>

            <p className="templates-hero-lead">
              Start with ATS-clean <strong>Classic Editorial</strong> or the
              two-column <strong>Modern Executive</strong> layout, customize
              every design token visually, or describe a style in plain English
              and let AI create a print-safe resume template - with exact vector
              PDF parity and zero code injection.
            </p>

            <div className="templates-hero-actions">
              <a className="button" href="#playground">
                Try interactive playground
              </a>
              <Link className="text-link" href="/#download">
                Download PaperPuff free →
              </Link>
            </div>
          </div>
        </section>

        {/* Interactive Playground */}
        <section className="templates-playground-section" id="playground">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">✦ Live browser preview</span>
              <h2>Test the Template Studio right here.</h2>
              <p>
                Switch presets, tweak layout structure, colors, typography, and
                section order, or test a style prompt - mirroring PaperPuff&apos;s
                declarative desktop engine.
              </p>
            </div>

            <TemplatesStudioShowcase />
          </div>
        </section>

        {/* Built-in Templates Comparison */}
        <section className="content-section" id="built-in">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">Built-in layouts</span>
              <h2>Two curated foundations out of the box.</h2>
              <p>
                Both built-in templates are immutable, print-tested across A4
                and US Letter, and can be duplicated in one click to create your
                own custom variant.
              </p>
            </div>

            <div className="builtin-compare-grid">
              <article className="builtin-card">
                <div className="builtin-card-preview">
                  <MiniCvPreview styleSpec={classic.style} size="compact" />
                </div>
                <div className="builtin-card-copy">
                  <div className="teaser-card-top">
                    <h3>{classic.name}</h3>
                    <span className="teaser-badge">Built-in · Default</span>
                  </div>
                  <p>{classic.description}</p>
                  <ul className="builtin-spec-list">
                    <li>Single-column vertical reading flow for strict ATS parsers</li>
                    <li>Clean Liberation Sans hierarchy with subtle hairline rules</li>
                    <li>Grouped inline skills &amp; right-aligned date columns</li>
                  </ul>
                </div>
              </article>

              <article className="builtin-card is-featured">
                <div className="builtin-card-preview">
                  <MiniCvPreview styleSpec={executive.style} size="compact" />
                </div>
                <div className="builtin-card-copy">
                  <div className="teaser-card-top">
                    <h3>{executive.name}</h3>
                    <span className="teaser-badge is-new">New built-in</span>
                  </div>
                  <p>{executive.description}</p>
                  <ul className="builtin-spec-list">
                    <li>Structured tinted sidebar for contact, skill pills &amp; languages</li>
                    <li>Editorial pairing: Liberation Serif headings + Sans body</li>
                    <li>Multi-page PDF continuity with full-height sidebar chrome</li>
                  </ul>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Full Capabilities */}
        <section className="how" id="capabilities">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">Full capabilities</span>
              <h2>Built for craft, speed, and zero surprises on export.</h2>
              <p>
                Every custom template uses the exact same typed contract across
                live editing, print preview, and native PDF generation.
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

        {/* Security & Privacy by Design */}
        <section className="privacy" id="template-security">
          <div className="wrap privacy-box">
            <div className="privacy-heading">
              <h2>AI-styled, security-hardened.</h2>
              <p>
                Most &ldquo;AI resume designers&rdquo; ask models for raw HTML
                and CSS. PaperPuff refuses to trade safety for aesthetics.
              </p>
            </div>

            <div className="privacy-list">
              {SECURITY_GUARDS.map((item) => (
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
            <h2>Design your template once. Tailor for every role.</h2>
            <p>
              Download PaperPuff free for macOS or Windows and pair your custom
              template with strictly grounded, honest CV tailoring.
            </p>
            <div className="final-actions">
              <Link className="button" href="/#download">
                Download PaperPuff free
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
