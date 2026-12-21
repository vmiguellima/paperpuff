import type { Metadata } from "next";
import Link from "next/link";
import { PaperPuffBrandMark } from "@/components/BrandMark";
import { BuyMeACoffeeButton } from "@/components/BuyMeACoffeeButton";
import { ConnectAiSection } from "@/components/ConnectAiSection";
import { FaqSection } from "@/components/FaqSection";
import { Navbar } from "@/components/Navbar";
import { SkillCheckInSection } from "@/components/SkillCheckInSection";
import { TemplatesTeaserSection } from "@/components/TemplatesTeaserSection";
import { siteConfig } from "@/config/site";
import { buildFeaturesJsonLd, serializeJsonLd } from "@/lib/structuredData";

const featuresTitle =
  "Features, How It Works, AI Options, Privacy & FAQ | PaperPuff";
const featuresDescription =
  "Explore everything inside PaperPuff: offline resume & CV builder, honest per-job CV tailor, Guided Skill Check-In, ChatGPT & local Ollama options, AES-256 local encryption, and FAQ.";

export const metadata: Metadata = {
  title: featuresTitle,
  description: featuresDescription,
  alternates: {
    canonical: "/features",
  },
  openGraph: {
    title: featuresTitle,
    description:
      "Deep dive into PaperPuff's offline resume & CV creator, anti-hallucination Rust grounding, Guided Skill Check-In, AI provider options, local-first security, and FAQ.",
    url: `${siteConfig.siteUrl}/features`,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
    images: [siteConfig.ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: featuresTitle,
    description: featuresDescription,
    images: [
      {
        url: siteConfig.ogImage.url,
        alt: siteConfig.ogImage.alt,
      },
    ],
  },
};

const FEATURES_JSON_LD = serializeJsonLd(
  buildFeaturesJsonLd({
    name: featuresTitle,
    description: featuresDescription,
  })
);

const AI_PROVIDERS = [
  "Zero AI (Offline)",
  "Sign in with ChatGPT",
  "OpenAI API",
  "Anthropic Claude",
  "Google Gemini",
  "Ollama / Local",
  "Offline Matcher",
];

const JUMP_LINKS = [
  { href: "#workflows", label: "Workflows" },
  { href: "#skill-check-in", label: "Skill Check-In" },
  { href: "#connect-ai", label: "AI Options" },
  { href: "#templates", label: "Templates" },
  { href: "#capabilities", label: "Capabilities" },
  { href: "#how", label: "How It Works" },
  { href: "#privacy", label: "Privacy" },
  { href: "#open-source", label: "Open Source" },
  { href: "#faq", label: "FAQ" },
];

export default function FeaturesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: FEATURES_JSON_LD }}
      />
      <Navbar isSubpage />

      <main id="main">
        {/* Subpage Hero */}
        <section className="templates-hero features-hero">
          <div className="wrap templates-hero-inner">
            <Link href="/" className="legal-back-link">
              ← Back to PaperPuff
            </Link>

            <span className="eyebrow">
              <i aria-hidden="true" /> Full Feature Guide · Workflows · Privacy
              &amp; FAQ
            </span>

            <h1>
              Everything inside{" "}
              <span className="highlight">PaperPuff.</span>
            </h1>

            <p className="templates-hero-lead">
              A closer look at how PaperPuff builds offline resumes, tailors CVs
              without hallucinations, connects optional AI providers, and keeps
              your career history encrypted on your device.
            </p>

            <div className="templates-hero-actions">
              <Link className="button button-primary" href="/#download">
                Download PaperPuff free
              </Link>
              <a className="text-link" href="#skill-check-in">
                Try Guided Skill Check-In →
              </a>
            </div>

            <nav className="features-jump-nav" aria-label="Jump to section">
              {JUMP_LINKS.map((item) => (
                <a key={item.href} href={item.href} className="features-jump-pill">
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        </section>

        {/* Two Workflows, One Master Profile */}
        <section className="workflows-section" id="workflows">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">
                One Master Profile · Two Calm Workflows
              </span>
              <h2>
                A complete resume &amp; CV builder first. An honest CV tailor
                whenever you need one.
              </h2>
              <p>
                Keep your full career history in one private local Profile.
                Create a clean general resume or curriculum vitae in seconds, or
                tailor role-specific versions without duplicating files across
                folders.
              </p>
            </div>

            <div className="workflows-grid">
              <article className="workflow-card">
                <div className="workflow-card-top">
                  <span className="workflow-badge is-builder">
                    01 · Resume &amp; CV Creator
                  </span>
                  <span className="workflow-meta">
                    No AI or job link required
                  </span>
                </div>
                <h3>Build &amp; export a polished resume or CV anytime.</h3>
                <p className="workflow-lead">
                  Need a sharp, up-to-date resume or curriculum vitae for your
                  portfolio, networking, or a recruiter intro? Build directly
                  from your saved Profile with zero prompts or subscriptions.
                </p>
                <ul className="workflow-list">
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Prefill in 10 seconds</strong> from an existing
                      PDF, DOCX, TXT, or pasted resume.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Add Custom Sections</strong> - Open Source,
                      Projects, Publications, Certifications, Volunteering,
                      Speaking, or Awards.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Curate without overwriting</strong> - toggle
                      entries, reorder bullets, tweak wording locally, and sync
                      from Profile anytime.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Export ATS-friendly vector PDFs</strong> in A4 or
                      US Letter with exact live-preview parity.
                    </span>
                  </li>
                </ul>
                <div className="workflow-foot">
                  <span>100% offline capable</span>
                  <Link className="feature-link" href="/templates">
                    Explore layouts →
                  </Link>
                </div>
              </article>

              <article className="workflow-card is-tailor">
                <div className="workflow-card-top">
                  <span className="workflow-badge is-tailor">
                    02 · CV &amp; Resume Tailor
                  </span>
                  <span className="workflow-meta is-pink">
                    Strict anti-hallucination
                  </span>
                </div>
                <h3>Tailor your CV &amp; resume to every role - honestly.</h3>
                <p className="workflow-lead">
                  Found a role you care about? Paste the job link or description
                  to craft a tailored resume that highlights your most relevant
                  verified experience.
                </p>
                <ul className="workflow-list">
                  <li>
                    <span className="wf-check is-blue" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Guided Skill Check-In</strong> asks about
                      unmentioned skills from the job before tailoring so real
                      skills aren&apos;t missed.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-blue" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Deterministic Rust Grounding</strong> anchors
                      every role, date, skill, and custom item to your Profile -
                      blocking invented claims.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-blue" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Transparent Fact Check</strong> separates matched
                      strengths from genuine vacancy gaps for interview prep.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-blue" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Frozen Application Snapshots</strong> save the
                      exact tailored CV version, status, date, and notes per
                      role.
                    </span>
                  </li>
                </ul>
                <div className="workflow-foot">
                  <span>ChatGPT, Claude, Gemini, Ollama, or Offline</span>
                  <a className="feature-link" href="#skill-check-in">
                    Try Skill Check-In →
                  </a>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Interactive Guided Skill Check-In Showcase */}
        <SkillCheckInSection />

        {/* AI Options: Offline, 1-Click ChatGPT, or BYOK */}
        <ConnectAiSection />

        {/* Templates & AI Studio Teaser */}
        <TemplatesTeaserSection />

        {/* Detailed Capabilities */}
        <section className="content-section" id="capabilities">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">Full capabilities</span>
              <h2>Everything you need to build, tailor, and track.</h2>
              <p>
                One calm desktop workspace for your reusable master Profile,
                offline resume and CV exports, honest per-job tailoring, and
                tracked applications.
              </p>
            </div>

            <div className="features">
              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ▤
                </span>
                <h3>Offline resume &amp; CV maker</h3>
                <p>
                  Preview, toggle entries, reorder highlights, and export a
                  clean general-purpose resume or curriculum vitae PDF directly
                  from your master Profile - zero AI or target job required.
                </p>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ✦
                </span>
                <h3>Custom CV sections built in</h3>
                <p>
                  Go beyond work history with Open Source, Projects,
                  Publications, Certifications, Volunteering, Speaking, Awards,
                  or your own custom sections - supported in General CV, AI
                  tailoring, and PDF export.
                </p>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ✎
                </span>
                <h3>Honest CV &amp; resume tailor</h3>
                <p>
                  Paste a job listing URL or description to tailor your resume
                  around your most relevant experience while flagging genuine
                  vacancy gaps separately - never inventing qualifications.
                </p>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ☻
                </span>
                <h3>ATS-friendly templates &amp; styling</h3>
                <p>
                  Switch between Classic Editorial, two-column Modern Executive,
                  or custom &amp; AI-styled resume templates, adjust paragraph
                  alignment, edit bullets side by side, and export crisp vector
                  PDFs.
                </p>
                <Link className="feature-link" href="/templates">
                  Try the Template Studio →
                </Link>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ✓
                </span>
                <h3>Keep your applications straight</h3>
                <p>
                  Save each tailored resume and CV snapshot alongside the job
                  details, date, notes, and status so you always know which
                  version you sent where.
                </p>
                <Link className="feature-link" href="/applications">
                  Explore application tracking →
                </Link>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ⇧
                </span>
                <h3>Skip retyping your career</h3>
                <p>
                  Drop an existing PDF, Word (.docx), or text CV - or paste your
                  resume - to prefill your master Profile (including custom
                  sections) in seconds.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="how" id="how">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">How it works</span>
              <h2>From blank page (or old PDF) to ready-to-send.</h2>
              <p>
                PaperPuff keeps both general resume creation and per-job CV
                tailoring short, reviewable, and grounded in your real career.
              </p>
            </div>

            <div className="steps">
              <article className="step">
                <span className="step-num">1</span>
                <h3>Prefill or build once</h3>
                <p>
                  Upload an existing PDF/DOCX resume or CV, or enter your work
                  history, education, skills, languages, and custom sections
                  locally into your encrypted Profile.
                </p>
              </article>

              <article className="step">
                <span className="step-num">2</span>
                <h3>Export general - or tailor per job</h3>
                <p>
                  Curate and export an ATS-friendly general resume or CV
                  immediately offline, or paste a job posting, run a quick skill
                  check-in, and craft a grounded role-specific version.
                </p>
              </article>

              <article className="step">
                <span className="step-num">3</span>
                <h3>Style, export &amp; track</h3>
                <p>
                  Edit inline beside a live A4 or Letter preview, pick any
                  template, export a crisp vector PDF, and track every
                  application in one calm workspace.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Privacy */}
        <section className="privacy" id="privacy">
          <div className="wrap privacy-box">
            <div className="privacy-heading">
              <h2>Your story stays yours.</h2>
              <p>
                A resume builder and CV maker should help with your career
                information - not lock your PDF behind an online subscription or
                quietly harvest your data.
              </p>
            </div>

            <div className="privacy-list">
              <article className="privacy-item">
                <span className="icon" aria-hidden="true">
                  ⌂
                </span>
                <div>
                  <h3>Local-first &amp; encrypted at rest</h3>
                  <p>
                    Your master Profile, custom templates, and application
                    history live on your device in an AES-256-GCM encrypted
                    SQLite database.
                  </p>
                </div>
              </article>

              <article className="privacy-item">
                <span className="icon" aria-hidden="true">
                  ⌑
                </span>
                <div>
                  <h3>Secrets stored securely</h3>
                  <p>
                    Optional ChatGPT OAuth tokens and AI API keys are kept
                    strictly in macOS Keychain or Windows Credential Manager -
                    never written to plain files.
                  </p>
                </div>
              </article>

              <article className="privacy-item">
                <span className="icon" aria-hidden="true">
                  ✓
                </span>
                <div>
                  <h3>No resume fiction</h3>
                  <p>
                    When you tailor a resume or CV for a role, PaperPuff
                    prioritizes your saved experience and automatically strips
                    any unverified skills or qualifications.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Open Source */}
        <section className="open-source" id="open-source">
          <div className="wrap source-grid">
            <div className="source-copy">
              <h2>
                Open source. <span>Your call.</span>
              </h2>
              <p>
                PaperPuff is free, MIT-licensed desktop software built in the
                open with Tauri and Rust. Use it as an offline resume creator
                and CV maker forever, or plug in ChatGPT, Claude, Gemini,
                Ollama, or the built-in offline matcher to tailor per role.
              </p>

              <div
                className="provider-pills"
                aria-label="Supported modes and providers"
              >
                {AI_PROVIDERS.map((name) => (
                  <span key={name} className="provider-pill">
                    {name}
                  </span>
                ))}
              </div>

              <div className="source-actions">
                <a
                  className="button"
                  href={siteConfig.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Browse the code
                </a>
                <Link className="text-link light-link" href="/#download">
                  Download installer
                </Link>
              </div>
            </div>

            <div
              className="code-card"
              aria-label="Example configuration preview"
            >
              <div className="code-top" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
              <div className="code-line">
                <span className="pink">workflows</span> ={" "}
                <span className="lime">
                  [&quot;Resume &amp; CV Builder&quot;, &quot;Per-Job CV
                  Tailor&quot;]
                </span>
              </div>
              <div className="code-line">
                <span className="pink">custom_sections</span> ={" "}
                <span className="lime">
                  [&quot;Open Source&quot;, &quot;Projects&quot;,
                  &quot;Publications&quot;]
                </span>
              </div>
              <div className="code-line">
                <span className="pink">ai_required</span> ={" "}
                <span className="lime">false</span>
              </div>
              <div className="code-line">
                <span className="pink">storage</span> ={" "}
                <span className="lime">
                  &quot;AES-256-GCM local SQLite&quot;
                </span>
              </div>
              <div className="code-line">
                <span className="blue">
                  {"//"} no paywalled PDFs, no invented astronaut career
                </span>
              </div>
              <div className="code-note">
                Your Profile stays encrypted on your computer. Build offline
                forever, or send optional tailoring requests directly to the AI
                provider you choose.
              </div>
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <FaqSection />

        {/* Buy Me a Coffee & GitHub Sponsors Support Section */}
        <section className="support-section" id="support">
          <div className="wrap">
            <div className="support-card">
              <div className="support-copy">
                <span className="support-pill">
                  ☕ Independent &amp; open source
                </span>
                <h2>Keep the puff caffeinated.</h2>
                <p>
                  PaperPuff is free, open source, and has no subscriptions,
                  watermarks, or tracking. If it saves you time or helps you
                  land an interview, supporting the project means the world.
                </p>
              </div>
              <div className="support-actions">
                <BuyMeACoffeeButton variant="lg" label="Buy me a coffee" />
                <a
                  className="sponsor-button"
                  href={siteConfig.githubSponsorsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span aria-hidden="true">♥</span> Sponsor on GitHub
                </a>
              </div>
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
            <h2>Ready to build your best resume &amp; CV?</h2>
            <p>
              Download PaperPuff free for macOS or Windows - build offline today
              and tailor honestly for every role.
            </p>
            <div className="final-actions">
              <Link className="button" href="/#download">
                Download PaperPuff free
              </Link>
              <Link className="text-link" href="/templates">
                Explore Templates →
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
            Free, open-source desktop resume builder, CV maker &amp; honest CV
            tailor.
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
            <a
              href={siteConfig.githubSponsorsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Sponsor
            </a>
          </nav>
        </div>
      </footer>
    </>
  );
}
