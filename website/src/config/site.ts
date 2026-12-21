export const siteConfig = {
  name: "PaperPuff",
  domainLabel: "PaperPuff",
  domainSuffix: ".me",
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL || "https://paperpuff.me"
  ).replace(/\/+$/, ""),
  tagline: "Free Open-Source Resume Builder, CV Maker & Job Tailor",
  description:
    "PaperPuff is a free, open-source, local-first desktop resume builder, CV maker, and honest CV & resume tailor for macOS and Windows. Create ATS-friendly PDFs offline or tailor your curriculum vitae to every job without invented qualifications.",
  keywords: [
    "resume builder",
    "free resume builder",
    "cv builder",
    "cv maker",
    "resume creator",
    "cv tailor",
    "resume tailor",
    "curriculum vitae maker",
    "open source resume builder",
    "offline cv builder",
    "local-first resume builder",
    "ats friendly resume builder",
    "job application tracker",
  ],
  ogImage: {
    url: "/og-image.png",
    width: 1200,
    height: 630,
    type: "image/png",
    alt: "PaperPuff - Free, open-source desktop resume builder, CV maker, and honest CV & resume tailor for macOS and Windows.",
  },
  githubRepo: process.env.NEXT_PUBLIC_GITHUB_REPO || "vmiguellima/paperpuff",
  githubUrl:
    process.env.NEXT_PUBLIC_GITHUB_URL || "https://github.com/vmiguellima/paperpuff",
  releasesUrl:
    process.env.NEXT_PUBLIC_RELEASES_URL ||
    "https://github.com/vmiguellima/paperpuff/releases/latest",
  macosAppleDownloadUrl:
    process.env.NEXT_PUBLIC_MACOS_APPLE_DOWNLOAD_URL || "",
  macosIntelDownloadUrl:
    process.env.NEXT_PUBLIC_MACOS_INTEL_DOWNLOAD_URL || "",
  windowsDownloadUrl: process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL || "",
  buyMeACoffeeUrl:
    process.env.NEXT_PUBLIC_BUY_ME_A_COFFEE_URL ||
    "https://buymeacoffee.com/paperpuff",
  githubSponsorsUrl:
    process.env.NEXT_PUBLIC_GITHUB_SPONSORS_URL ||
    "https://github.com/sponsors/vmiguellima",
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL || "inbox@paperpuff.me",
} as const;
