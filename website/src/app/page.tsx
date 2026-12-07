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
                    Free desktop app for macOS &amp; Windows
                  </span>
                  <span className="hero-copy-mobile">
                    Free desktop app · macOS &amp; Windows
                  </span>
                </span>
                <h1>
                  One CV for every job?{" "}
                  <span className="highlight">Bold strategy.</span>
                </h1>
                <p className="hero-lead">
                  <span className="hero-copy-desktop">
                    Meet PaperPuff: the friendly desktop app that helps you
                    tailor your CV to each role, keep track of applications, and
                    stay entirely yourself.
                  </span>
                  <span className="hero-copy-mobile">
                    Tailor your CV to each role, track applications, and stay
                    entirely yourself.
                  </span>
                </p>
              </div>

              <div className="hero-footer-copy">
                <HeroDownloadCta />

                <p className="proof-line">
                  <strong>100% still you.</strong> The AI can rephrase. It
                  can&apos;t invent a secret career as an astronaut.
                </p>
              </div>
            </div>

            <HeroAppShowcase />
          </div>
        </section>

        {/* Ticker */}
        <div className="ticker" aria-label="Highlights">
          <div className="wrap ticker-inner">
            <span>Sign in with ChatGPT</span>
            <b aria-hidden="true">✳</b>
            <span>Guided Skill Check-In</span>
            <b aria-hidden="true">✳</b>
            <span>Classic &amp; Modern Executive layouts</span>
            <b aria-hidden="true">✳</b>
            <span>Custom &amp; AI Template Studio</span>
            <b aria-hidden="true">✳</b>
            <span>Prefill from PDF &amp; DOCX</span>
            <b aria-hidden="true">✳</b>
            <span>Crisp vector PDF export</span>
          </div>
        </div>

        {/* Real Product Screenshots Showcase */}
        <ProductShowcase />

        {/* Interactive Guided Skill Check-In Showcase */}
        <SkillCheckInSection />

        {/* Short CV Templates & AI Studio Teaser */}
        <TemplatesTeaserSection />

        {/* Bring Your ChatGPT / Connect AI in One Click */}
        <ConnectAiSection />

        {/* Features */}
        <section className="content-section" id="features">
          <div className="wrap">
            <div className="section-heading">
              <h2>Your job hunt, less all-over-the-place.</h2>
              <p>
                One place for the details you always reuse, the CVs you tailor,
                and the applications you don&apos;t want to forget.
              </p>
            </div>

            <div className="features">
              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ✎
                </span>
                <h3>Make it fit the role</h3>
                <p>
                  Start with your real experience and a job listing URL.
                  PaperPuff highlights your most relevant details and flags real
                  vacancy gaps separately - never inventing qualifications.
                </p>
              </article>

              <article className="feature">
                <span className="feature-icon" aria-hidden="true">
                  ☻
                </span>
                <h3>Style &amp; edit before it leaves</h3>
                <p>
                  Switch between Classic Editorial, two-column Modern Executive,
                  or your own custom &amp; AI-styled templates, tweak any bullet
                  side by side, and export a crisp vector PDF.
                </p>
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
                  Drop an existing PDF, Word (.docx), or text CV - or paste your
                  resume - to prefill your profile in seconds and review every
                  field before saving.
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
              <h2>From &ldquo;maybe I should apply&rdquo; to PDF.</h2>
              <p>
                PaperPuff keeps the process short, reviewable, and grounded in
                your actual experience.
              </p>
            </div>

            <div className="steps">
              <article className="step">
                <span className="step-num">1</span>
                <h3>Prefill or save once</h3>
                <p>
                  Upload an existing PDF/DOCX CV or paste text to prefill your
                  work history, education, skills, and languages locally.
                </p>
              </article>

              <article className="step">
                <span className="step-num">2</span>
                <h3>Scan, check in &amp; tailor</h3>
                <p>
                  Paste a vacancy URL, confirm any forgotten skills in a quick
                  check-in, and generate a tailored CV grounded in your profile.
                </p>
              </article>

              <article className="step">
                <span className="step-num">3</span>
                <h3>Review and send</h3>
                <p>
                  Edit the CV side by side with a live preview, export a clean
                  PDF, and track every status in one calm workspace.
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
                A job application app should help with your information, not
                quietly collect it.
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
                    Your profile and application history live on your device in
                    an AES-256-GCM encrypted SQLite database.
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
                    ChatGPT OAuth tokens and AI API keys are kept strictly in
                    macOS Keychain or Windows Credential Manager - never written
                    to plain files.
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
                    PaperPuff can phrase and prioritize your saved experience,
                    and automatically strips any unverified skills or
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
                PaperPuff is built in the open with Tauri and Rust. Sign in with
                ChatGPT in one click, bring your own API key, or run the
                built-in offline matcher with zero accounts.
              </p>

              <div className="provider-pills" aria-label="Supported providers">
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

            <div className="code-card" aria-label="Example configuration preview">
              <div className="code-top" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
              <div className="code-line">
                <span className="pink">auth</span> ={" "}
                <span className="lime">&quot;Sign in with ChatGPT or API key&quot;</span>
              </div>
              <div className="code-line">
                <span className="pink">profile</span> ={" "}
                <span className="lime">&quot;your real experience&quot;</span>
              </div>
              <div className="code-line">
                <span className="pink">job</span> ={" "}
                <span className="lime">
                  &quot;the one you&apos;re applying for&quot;
                </span>
              </div>
              <div className="code-line">
                <span className="pink">secrets</span> ={" "}
                <span className="lime">&quot;OS credential store&quot;</span>
              </div>
              <div className="code-line">
                <span className="blue">
                  {"//"} no invented astronaut career
                </span>
              </div>
              <div className="code-note">
                Your profile stays encrypted on your computer. AI requests go
                directly to the provider you choose.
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
                  PaperPuff is free, open source, and has no subscriptions or
                  tracking. If it saves you time or helps you land an interview,
                  supporting the project means the world.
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
            <h2>Ready for calmer job applications?</h2>
            <p>
              Download PaperPuff for macOS or Windows, connect your ChatGPT
              account in one click, and export clean PDFs for every role.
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
            Made for real people, real experience, and slightly less stressful
            applications.
          </p>
          <nav className="footer-links" aria-label="Footer navigation">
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
