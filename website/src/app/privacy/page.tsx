import type { Metadata } from "next";
import { LegalPageLayout } from "@/components/LegalPageLayout";
import { siteConfig } from "@/config/site";

const pageTitle = "Privacy Policy - PaperPuff";
const pageDescription =
  "How PaperPuff handles your data: local-first, encrypted on your device, zero accounts, and zero tracking.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: "/privacy",
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
    images: [siteConfig.ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: [
      {
        url: siteConfig.ogImage.url,
        alt: siteConfig.ogImage.alt,
      },
    ],
  },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageLayout
      activePage="privacy"
      eyebrow="Privacy Policy"
      title="Your data stays on your computer."
      lastUpdated="December 2026"
      summary="PaperPuff is a local-first desktop app. We don't run user accounts, we don't collect or sell your CVs or personal details, and we never see your API keys or ChatGPT tokens."
    >
      <section>
        <h2>1. Desktop App Data (Local-First)</h2>
        <p>
          Your master profile, imported CVs, tailored resumes, job descriptions,
          and application notes are stored locally on your device in an
          AES-256-GCM encrypted SQLite database. PaperPuff operates no backend
          servers and never uploads your profile or documents to us.
        </p>
      </section>

      <section>
        <h2>2. API Keys &amp; OAuth Tokens</h2>
        <p>
          Any AI API keys or OAuth tokens (such as Sign in with ChatGPT) are
          stored strictly inside your operating system&apos;s native credential
          store (macOS Keychain, Windows Credential Manager, or Linux Secret
          Service). They are never sent to PaperPuff&apos;s maintainers or
          logged.
        </p>
      </section>

      <section>
        <h2>3. Direct Connections to Third Parties</h2>
        <p>
          When you choose an online AI provider (OpenAI / Sign in with ChatGPT,
          Anthropic, Google Gemini, or a custom endpoint) or paste a public job
          URL to fetch, your device communicates directly with that third-party
          service. Any data sent to a third-party AI provider or website is
          governed solely by that third party&apos;s privacy policy and terms -
          not PaperPuff.
        </p>
        <p>
          If you prefer zero cloud transmission, use PaperPuff&apos;s Built-in
          Offline Matcher or a local model server such as Ollama.
        </p>
      </section>

      <section>
        <h2>4. Website &amp; External Links</h2>
        <p>
          This website is a static site with no user accounts, no advertising
          trackers, and no analytics cookies. To display the latest macOS and
          Windows installers, your browser may fetch public release metadata
          directly from GitHub. Voluntary links to GitHub, GitHub Sponsors, and
          Buy Me a Coffee are governed by those platforms&apos; own privacy
          policies.
        </p>
      </section>

      <section>
        <h2>5. Your Control &amp; Contact</h2>
        <p>
          You can delete your local PaperPuff database, remove stored keys from
          Settings, or revoke OAuth access in your provider&apos;s settings at
          any time. Because we do not collect personal data, we hold no copy to
          retain or delete. Questions or privacy inquiries can be sent to{" "}
          <a href={`mailto:${siteConfig.contactEmail}`}>
            {siteConfig.contactEmail}
          </a>{" "}
          or opened on our{" "}
          <a
            href={`${siteConfig.githubUrl}/issues`}
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub repository
          </a>
          .
        </p>
      </section>
    </LegalPageLayout>
  );
}
