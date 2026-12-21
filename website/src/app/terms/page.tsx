import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout } from "@/components/LegalPageLayout";
import { siteConfig } from "@/config/site";

const pageTitle = "Terms of Service - PaperPuff";
const pageDescription =
  "Simple, clear Terms of Service for PaperPuff desktop app and website.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: "/terms",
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

export default function TermsOfServicePage() {
  return (
    <LegalPageLayout
      activePage="terms"
      eyebrow="Terms of Service"
      title="Simple, fair terms."
      lastUpdated="December 2026"
      summary="PaperPuff is free, open-source software provided 'as is.' You own your CVs, you're responsible for reviewing everything before sending it to employers, and our contributors aren't liable for damages or third-party AI costs."
    >
      <section>
        <h2>1. Acceptance &amp; Open-Source License</h2>
        <p>
          By downloading or using PaperPuff or visiting this website, you agree
          to these Terms of Service and our{" "}
          <Link href="/privacy">Privacy Policy</Link>. The PaperPuff source code
          is licensed under the{" "}
          <a
            href={`${siteConfig.githubUrl}/blob/main/LICENSE`}
            target="_blank"
            rel="noopener noreferrer"
          >
            MIT License
          </a>
          .
        </p>
      </section>

      <section>
        <h2>2. Your Content &amp; Responsibility</h2>
        <p>
          You retain full ownership of your profile, resumes, and edits. AI
          models can make mistakes, omit details, or misformat content despite
          PaperPuff&apos;s factual grounding safeguards.{" "}
          <strong>
            You are solely responsible for reviewing, verifying, and approving
            every CV before submitting it to any employer.
          </strong>{" "}
          PaperPuff makes no guarantee of interviews, job offers, or hiring
          outcomes.
        </p>
      </section>

      <section>
        <h2>3. Third-Party Services &amp; Websites</h2>
        <p>
          You are responsible for complying with the terms, rate limits, and
          billing policies of any AI provider you connect (such as OpenAI /
          ChatGPT, Anthropic, Google, or local tools) and any job posting
          website you access. PaperPuff is an independent open-source project
          and is not affiliated with, endorsed by, or sponsored by OpenAI,
          Anthropic, Google, or any employer or job board.
        </p>
      </section>

      <section>
        <h2>4. Disclaimer of Warranties (&ldquo;AS IS&rdquo;)</h2>
        <p>
          To the fullest extent permitted by applicable law, PaperPuff and this
          website are provided <strong>&ldquo;AS IS&rdquo;</strong> and{" "}
          <strong>&ldquo;AS AVAILABLE&rdquo;</strong>, without warranties of any
          kind, whether express, implied, or statutory - including warranties of
          merchantability, fitness for a particular purpose, accuracy, security,
          availability, or non-infringement.
        </p>
      </section>

      <section>
        <h2>5. Limitation of Liability</h2>
        <p>
          To the maximum extent permitted by applicable law, PaperPuff&apos;s
          authors, maintainers, and contributors shall not be liable for any
          direct, indirect, incidental, special, consequential, or punitive
          damages - including loss of data, missed job opportunities, lost
          income or profits, or third-party AI usage fees - arising out of or
          related to your use of or inability to use PaperPuff or this website.
        </p>
      </section>

      <section>
        <h2>6. Voluntary Support &amp; Updates</h2>
        <p>
          Contributions via Buy Me a Coffee or GitHub Sponsors are voluntary
          donations to support independent open-source work, are non-refundable
          except where required by law, and do not create any service-level
          agreement or commercial support obligation. We may update these terms
          from time to time by updating the date at the top of this page.
        </p>
      </section>

      <section>
        <h2>7. Contact</h2>
        <p>
          If you have questions about these Terms of Service or PaperPuff, email
          us at{" "}
          <a href={`mailto:${siteConfig.contactEmail}`}>
            {siteConfig.contactEmail}
          </a>{" "}
          or open an issue on our{" "}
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
