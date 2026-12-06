export const siteConfig = {
  name: "PaperPuff",
  domainLabel: "PaperPuff",
  domainSuffix: ".me",
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL || "https://paperpuff.me"
  ).replace(/\/+$/, ""),
  tagline: "A little CV sidekick",
  description:
    "PaperPuff is a free, open-source desktop app for macOS and Windows that tailors, previews, and exports your CV for every job - without ever inventing qualifications or experience.",
  ogImage: {
    url: "/og-image.png",
    width: 1200,
    height: 630,
    type: "image/png",
    alt: "PaperPuff — One CV for every job? Bold strategy. Free, open-source desktop app for macOS and Windows that tailors your CV honestly.",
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
