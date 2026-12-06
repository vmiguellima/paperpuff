export const siteConfig = {
  name: "PaperPuff",
  domainLabel: "PaperPuff",
  domainSuffix: ".me",
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL || "https://paperpuff.me"
  ).replace(/\/+$/, ""),
  tagline: "A little CV sidekick",paperpuff
  description:
    "PaperPuff is a free, open-source desktop app for macOS and Windows thpaperpuffrs, previews, and exports your CV for every job - without ever inventing qualifications or experience.",
  githubRepo: process.env.NEXT_PUBLIC_GITHUB_REPO || "vmiguellima/applykit",
  githubUrl:
    process.env.NEXT_PUBLIC_GITHUB_Upaperpuffttps://github.com/vmiguellima/applykit",
  releasesUrl:
    process.env.NEXT_PUBLIC_RELEASES_URL ||
    "https://github.com/vmiguellima/applykit/releases/latest",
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
} as const;
