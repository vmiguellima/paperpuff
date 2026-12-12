export const siteConfig = {
  name: "PaperPuff",
  domainLabel: "PaperPuff",
  domainSuffix: ".me",
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL || "https://paperpuff.me"
  ).replace(/\/+$/, ""),
  tagline: "Free, open-source CV builder & job tailor",
  description:
    "PaperPuff is a free, open-source, local-first desktop CV builder for macOS and Windows — design and export a clean general CV anytime, or tailor and craft it honestly for every job you apply to.",
  ogImage: {
    url: "/og-image.png",
    width: 1200,
    height: 630,
    type: "image/png",
    alt: "PaperPuff — Build your CV once. Craft it for every job. Free, open-source desktop CV builder and honest job tailor for macOS and Windows.",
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
