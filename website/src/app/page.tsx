import Link from "next/link";
import { PaperPuffBrandMark } from "@/components/BrandMark";
import { BuyMeACoffeeButton } from "@/components/BuyMeACoffeeButton";
import { ConnectAiSection } from "@/components/ConnectAiSection";
import { DownloadProvider } from "@/components/DownloadProvider";
import { DownloadSection } from "@/components/DownloadSection";
import { HeroAppShowcase } from "@/components/HeroAppShowcase";
import { HeroDownloadCta } from "@/components/HeroDownloadCta";
import { Navbar } from "@/components/Navbar";
import { ProductShowcase } from "@/components/ProductShowcase";
import { SkillCheckInSection } from "@/components/SkillCheckInSection";
import { TemplatesTeaserSection } from "@/components/TemplatesTeaserSection";
import { siteConfig } from "@/config/site";

const AI_PROVIDERS = [
  "Zero AI (Offline)",
  "Sign in with ChatGPT",
  "OpenAI API",
  "Anthropic Claude",
  "Google Gemini",
  "Ollama / Local",
  "Offline Matcher",
];

export default function HomePage() {
  return (
    <DownloadProvider>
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
                    Free &amp; open-source CV builder · macOS &amp; Windows
                  </span>
                  <span className="hero-copy-mobile">
                    Free open-source CV builder · macOS &amp; Win
                  </span>
                </span>
                <h1>
                  Build your CV once.{" "}
                  <span className="highlight">Craft it</span> for every job.
                </h1>
                <p className="hero-lead">
                  <span className="hero-copy-desktop">
                    Meet PaperPuff: the free, local-first CV builder that lets
                    you design and export a sharp general CV anytime — and
                    tailor it honestly to each role you apply for.
                  </span>
                  <span className="hero-copy-mobile">
                    Build a crisp general CV offline — and tailor it honestly to
                    every job you apply for.
                  </span>
                </p>
              </div>

              <div className="hero-footer-copy">
                <HeroDownloadCta />

                <p className="proof-line">
                  <strong>100% free &amp; 100% still you.</strong> Build offline
                  with zero AI — or tailor per role without ever inventing a
                  secret career as an astronaut.
                </p>
              </div>
            </div>

            <HeroAppShowcase />
          </div>
        </section>

        {/* Ticker */}
        <div className="ticker" aria-label="Highlights">
          <div className="wrap ticker-inner">
            <span>General CV Builder</span>
            <b aria-hidden="true">✳</b>
            <span>Per-Job CV Tailoring</span>
            <b aria-hidden="true">✳</b>
            <span>Custom CV Sections</span>
            <b aria-hidden="true">✳</b>
            <span>Guided Skill Check-In</span>
            <b aria-hidden="true">✳</b>
            <span>Visual &amp; AI Template Studio</span>
            <b aria-hidden="true">✳</b>
            <span>Crisp vector PDF export</span>
          </div>
        </div>

        {/* Two Workflows, One Master Profile */}
        <section className="workflows-section" id="workflows">
          <div className="wrap">
            <div className="section-heading">
              <span className="section-pill">
                One Master Profile · Two Calm Workflows
              </span>
              <h2>
                A complete CV builder first. A sharp job tailor whenever you
                need one.
              </h2>
              <p>
                Keep your full career history in one private local Profile.
                Export a clean general-purpose CV in seconds, or spin off
                role-specific versions without duplicating files across folders.
              </p>
            </div>

            <div className="workflows-grid">
              <article className="workflow-card">
                <div className="workflow-card-top">
                  <span className="workflow-badge is-builder">
                    01 · General CV Builder
                  </span>
                  <span className="workflow-meta">
                    No AI or job link required
                  </span>
                </div>
                <h3>Build &amp; export a polished CV anytime.</h3>
                <p className="workflow-lead">
                  Just need an up-to-date resume for your portfolio, networking,
                  or a recruiter intro? Build directly from your saved Profile
                  with zero prompts or subscriptions.
                </p>
                <ul className="workflow-list">
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Prefill in 10 seconds</strong> from an existing
                      PDF, DOCX, TXT, or pasted text.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Add Custom Sections</strong> — Open Source,
                      Projects, Publications, Certifications, Volunteering,
                      Speaking, or Awards.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Curate without overwriting</strong> — toggle
                      entries, reorder bullets, tweak wording locally, and sync
                      from Profile anytime.
                    </span>
                  </li>
                  <li>
                    <span className="wf-check is-pink" aria-hidden="true">
                      ✓
                    </span>
                    <span>
                      <strong>Export crisp vector PDFs</strong> in A4 or US
                      Letter with exact live-preview parity.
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
                    02 · Tailor &amp; Craft per Job
                  </span>
                  <span className="workflow-meta is-pink">
                    Strict anti-hallucination
                  </span>
                </div>
                <h3>Adapt your CV to every role — honestly.</h3>
                <p className="workflow-lead">
                  Found a role you care about? Paste the job link or description
                  and craft a targeted version that highlights your most
                  relevant verified work.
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
                      every role, date, skill, and custom item to your Profile —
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
                      exact CV version, status, date, and notes per role.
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

        {/* Real Product Screenshots Showcase */}
        <ProductShowcase />

        {/* Interactive Guided Skill Check-In Showcase */}
        <SkillCheckInSection />

        {/* Short CV Templates & AI Studio Teaser */}
        <TemplatesTeaserSection />

        {/* AI Options: Offline, 1-Click ChatGPT, or BYOK */}
        <ConnectAiSection />

        {/* Features */}
        <section className="content-section" id="features">
          <div className="wrap">
            <div className="section-heading">
              <h2>Everything you need to build, tailor, and track.</h2>
              <p>
                One calm desktop workspace for your reusable master Profile,
                General CV exports, role-specific CVs, and tracked applications.
              </p>
            </div>

            <div className="features">
              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ▤
                </span>
                <h3>Build a General CV offline</h3>
                <p>
                  Preview, toggle entries, reorder highlights, and export a
                  clean general-purpose PDF directly from your master Profile —
                  zero AI or target job required.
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
                  or your own custom sections — supported in General CV, AI
                  tailoring, and PDF export.
                </p>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ✎
                </span>
                <h3>Tailor honestly to each role</h3>
                <p>
                  Paste a job listing URL or description to emphasize your most
                  relevant experience while flagging genuine vacancy gaps
                  separately — never inventing qualifications.
                </p>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ☻
                </span>
                <h3>Style &amp; align before it leaves</h3>
                <p>
                  Switch between Classic Editorial, two-column Modern Executive,
                  or custom &amp; AI-styled templates, adjust paragraph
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
                  Save each tailored CV snapshot alongside the job details,
                  date, notes, and status so you always know which version you
                  sent where.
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
                  Drop an existing PDF, Word (.docx), or text CV — or paste your
                  resume — to prefill your master Profile (including custom
                  sections) in seconds.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Direct macOS & Windows Download Section */}
        <DownloadSection />

        {/* How It Works */}
        <section className="how" id="how">
          <div className="wrap">
            <div className="section-heading">
              <h2>From blank page (or old PDF) to ready-to-send.</h2>
              <p>
                PaperPuff keeps both general CV building and per-job tailoring
                short, reviewable, and grounded in your real career.
              </p>
            </div>

            <div className="steps">
              <article className="step">
                <span className="step-num">1</span>
                <h3>Prefill or build once</h3>
                <p>
                  Upload an existing PDF/DOCX CV or enter your work history,
                  education, skills, languages, and custom sections locally into
                  your encrypted Profile.
                </p>
              </article>

              <article className="step">
                <span className="step-num">2</span>
                <h3>Export general — or tailor per job</h3>
                <p>
                  Curate and export a clean General CV immediately offline, or
                  paste a job posting, run a quick skill check-in, and craft a
                  grounded role-specific version.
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
                A CV builder should help with your career information, not lock
                it behind a subscription or quietly collect it.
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
                    strictly in macOS Keychain or Windows Credential Manager —
                    never written to plain files.
                  </p>
                </div>
              </article>

              <article className="privacy-item">
                <span className="icon" aria-hidden="true">
                  ✓
                </span>
                <div>
                  <h3>No CV fiction</h3>
                  <p>
                    When you tailor for a role, PaperPuff prioritizes your saved
                    experience and automatically strips any unverified skills or
                    qualifications.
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
                PaperPuff is free, MIT-licensed software built in the open with
                Tauri and Rust. Build general CVs completely offline, or plug in
                ChatGPT, Claude, Gemini, Ollama, or the built-in offline matcher
                to tailor per role.
              </p>

              <div className="provider-pills" aria-label="Supported modes and providers">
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
                <a className="text-link light-link" href="#download">
                  Download installer
                </a>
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
                  [&quot;General CV Builder&quot;, &quot;Per-Job Tailoring&quot;]
                </span>
              </div>
              <div className="code-line">
                <span className="pink">custom_sections</span> ={" "}
                <span className="lime">
                  [&quot;Open Source&quot;, &quot;Projects&quot;, &quot;Publications&quot;]
                </span>
              </div>
              <div className="code-line">
                <span className="pink">ai_required</span> ={" "}
                <span className="lime">false</span>
              </div>
              <div className="code-line">
                <span className="pink">storage</span> ={" "}
                <span className="lime">&quot;AES-256-GCM local SQLite&quot;</span>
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
            <h2>Ready to build your best CV?</h2>
            <p>
              Download PaperPuff free for macOS or Windows — design and export
              your general CV offline today, and tailor it honestly for every
              role you apply to.
            </p>
            <div className="final-actions">
              <a className="button" href="#download">
                Download PaperPuff free
              </a>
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
            Free, open-source CV builder &amp; honest job tailor — made for real
            people and real experience.
          </p>
          <nav className="footer-links" aria-label="Footer navigation">
            <a href="#workflows">Builder &amp; Tailor</a>
            <a href="#download">Download</a>
            <Link href="/templates">Templates</Link>
            <Link href="/applications">Applications</Link>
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
