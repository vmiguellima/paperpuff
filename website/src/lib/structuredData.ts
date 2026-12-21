import { siteConfig } from "@/config/site";
import { FAQ_ITEMS } from "@/lib/faqData";

export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildHomeJsonLd(): Record<string, unknown> {
  const siteUrl = siteConfig.siteUrl;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: siteConfig.name,
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/images/paperpuff-logo.png`,
        },
        sameAs: [
          siteConfig.githubUrl,
          siteConfig.githubSponsorsUrl,
          siteConfig.buyMeACoffeeUrl,
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: siteConfig.name,
        description: siteConfig.description,
        inLanguage: "en",
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteUrl}/#software`,
        name: siteConfig.name,
        alternateName: [
          "PaperPuff Resume Builder",
          "PaperPuff CV Maker",
          "PaperPuff CV Tailor",
        ],
        url: siteUrl,
        downloadUrl: siteConfig.releasesUrl,
        installUrl: `${siteUrl}/#download`,
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Resume Builder, CV Maker & Job Application Tracker",
        operatingSystem: "macOS 12+, Windows 10, Windows 11",
        softwareRequirements:
          "macOS 12 or newer (Apple Silicon & Intel) or 64-bit Windows 10/11",
        isAccessibleForFree: true,
        license: "https://opensource.org/licenses/MIT",
        description: siteConfig.description,
        screenshot: `${siteUrl}/images/showcase-workspace.png`,
        image: `${siteUrl}${siteConfig.ogImage.url}`,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
        },
        featureList: [
          "Free offline general resume builder and CV maker (no AI required)",
          "Honest per-job CV tailor and resume tailor with deterministic Rust factual grounding",
          "Guided Skill Check-In to confirm real unmentioned skills before tailoring",
          "PDF, DOCX, TXT, and Markdown resume/CV import to prefill your master Profile",
          "ATS-friendly Classic Editorial and two-column Modern Executive layouts plus Visual & AI Template Studio",
          "1:1 text-selectable vector PDF export in A4 and US Letter",
          "Custom CV sections including Open Source, Projects, Publications, Certifications, Speaking, and Awards",
          "Built-in job application tracker with frozen tailored CV snapshots and interview notes",
          "AES-256-GCM encrypted local SQLite storage and OS Keychain / Credential Manager secret storage",
          "Optional AI via Sign in with ChatGPT, OpenAI API, Anthropic Claude, Google Gemini, Ollama, LM Studio, or offline matcher",
        ],
        author: {
          "@id": `${siteUrl}/#organization`,
        },
      },
    ],
  };
}

export function buildFeaturesJsonLd(options: {
  name: string;
  description: string;
}): Record<string, unknown> {
  const siteUrl = siteConfig.siteUrl;
  const pageUrl = `${siteUrl}/features`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: options.name,
        description: options.description,
        inLanguage: "en",
        isPartOf: {
          "@id": `${siteUrl}/#website`,
        },
        about: {
          "@id": `${siteUrl}/#software`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: siteConfig.name,
            item: `${siteUrl}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Features & How It Works",
            item: pageUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        url: `${pageUrl}#faq`,
        mainEntity: FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function buildSubpageJsonLd(options: {
  path: string;
  name: string;
  description: string;
  breadcrumbName: string;
}): Record<string, unknown> {
  const siteUrl = siteConfig.siteUrl;
  const pageUrl = `${siteUrl}${options.path}`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: options.name,
        description: options.description,
        inLanguage: "en",
        isPartOf: {
          "@id": `${siteUrl}/#website`,
        },
        about: {
          "@id": `${siteUrl}/#software`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: siteConfig.name,
            item: `${siteUrl}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: options.breadcrumbName,
            item: pageUrl,
          },
        ],
      },
    ],
  };
}
