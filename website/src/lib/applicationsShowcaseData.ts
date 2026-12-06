export type DemoApplicationStatus =
  | "draft"
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected"
  | "withdrawn";

export interface DemoStatusOption {
  value: DemoApplicationStatus;
  label: string;
  dotColor: string;
  badgeBg: string;
  badgeText: string;
  description: string;
}

export interface DemoApplication {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  employmentType: string;
  jobUrl: string;
  status: DemoApplicationStatus;
  appliedDate: string;
  layoutName: string;
  providerUsed: string;
  notes: string;
  requirements: string[];
  cvSummary: string;
  cvHighlights: string[];
  verifiedSourceCount: number;
  matchedStrengths: string[];
  missingRequirements: string[];
}

export const DEMO_STATUS_OPTIONS: DemoStatusOption[] = [
  {
    value: "draft",
    label: "Draft",
    dotColor: "#8692ad",
    badgeBg: "#f4f4f8",
    badgeText: "#435070",
    description:
      "Tailored CV generated and ready for your final wording review before you hit send.",
  },
  {
    value: "applied",
    label: "Applied",
    dotColor: "#2563eb",
    badgeBg: "#eff6ff",
    badgeText: "#1d4ed8",
    description:
      "Submitted with a frozen CV snapshot, application date, and original vacancy link.",
  },
  {
    value: "interviewing",
    label: "Interviewing",
    dotColor: "#e0007a",
    badgeBg: "#fff0f7",
    badgeText: "#b80064",
    description:
      "Active conversations underway - keep interviewer notes, questions, and Fact Check gaps handy.",
  },
  {
    value: "offer",
    label: "Offer",
    dotColor: "#10b981",
    badgeBg: "#ecfdf5",
    badgeText: "#047857",
    description:
      "Offer received - compare compensation notes, role scope, and timelines in one calm spot.",
  },
  {
    value: "rejected",
    label: "Rejected",
    dotColor: "#dc2626",
    badgeBg: "#fef2f2",
    badgeText: "#b91c1c",
    description:
      "Closed out cleanly with feedback notes preserved so you can learn for the next role.",
  },
  {
    value: "withdrawn",
    label: "Withdrawn",
    dotColor: "#94a0b8",
    badgeBg: "#f4f4f8",
    badgeText: "#596580",
    description:
      "Decided not to proceed - archived out of your active pipeline without losing history.",
  },
];

export const INITIAL_DEMO_APPLICATIONS: DemoApplication[] = [
  {
    id: "fjord-studio",
    jobTitle: "Senior Frontend & Desktop Engineer",
    company: "Fjord Studio",
    location: "Stockholm · Hybrid",
    employmentType: "Full-time",
    jobUrl: "https://fjordstudio.example/careers/senior-frontend-desktop",
    status: "interviewing",
    appliedDate: "2026-12-04",
    layoutName: "Modern Executive",
    providerUsed: "Sign in with ChatGPT",
    notes:
      "Intro call with Maja (Eng Manager) went great. Technical architecture round booked for Tuesday 14:00 CET - prepare to walk through offline-first SQLite caching and design system tokens.",
    requirements: [
      "5+ years building production React and TypeScript interfaces",
      "Experience shipping cross-platform desktop apps (Tauri or Electron)",
      "Strong eye for accessibility, keyboard navigation, and typography",
      "Bonus: Rust FFI or native OS integration experience",
    ],
    cvSummary:
      "Frontend & desktop engineer with 8+ years crafting crisp TypeScript/React interfaces, local-first Tauri desktop apps, and WCAG AA design systems.",
    cvHighlights: [
      "Shipped local-first Tauri + React desktop application with encrypted SQLite storage and native PDF export.",
      "Led migration to an accessible component library covering 48 UI primitives with full keyboard support.",
      "Cut initial bundle size by 38% and eliminated layout shift across high-density editing workspaces.",
    ],
    verifiedSourceCount: 14,
    matchedStrengths: [
      "8+ years production React & TypeScript architecture",
      "Cross-platform Tauri desktop delivery with native OS bridges",
      "WCAG 2.1 AA component design and accessibility audits",
    ],
    missingRequirements: [
      "WebGL canvas rendering (not in Profile - flagged for interview prep)",
    ],
  },
  {
    id: "small-planet",
    jobTitle: "Staff UI Systems Engineer",
    company: "Small Planet",
    location: "Remote (EU)",
    employmentType: "Full-time",
    jobUrl: "https://smallplanet.example/jobs/staff-ui-systems",
    status: "applied",
    appliedDate: "2026-12-02",
    layoutName: "Classic Editorial",
    providerUsed: "Anthropic Claude",
    notes:
      "Submitted via referral from Lukas. Sent the single-column Classic Editorial PDF (A4) to match their ATS guidance. Follow up next Wednesday if no reply.",
    requirements: [
      "Design-token architecture spanning web and documentation portals",
      "Proven track record mentoring product engineers across squads",
      "Automated visual regression and accessibility testing",
    ],
    cvSummary:
      "UI systems engineer focused on predictable design tokens, zero-runtime CSS architecture, and high-craft developer tooling for distributed teams.",
    cvHighlights: [
      "Authored cross-product token specification adopted by 6 product squads with zero breaking migrations.",
      "Established automated accessibility and contrast checks in CI, reducing UI regressions by 64%.",
      "Mentored 5 frontend engineers on state modeling, performance profiling, and API ergonomics.",
    ],
    verifiedSourceCount: 12,
    matchedStrengths: [
      "Cross-squad design token systems and CSS architecture",
      "Automated WCAG contrast verification and CI guardrails",
      "Technical mentorship across distributed engineering teams",
    ],
    missingRequirements: [
      "Storybook enterprise Chromatic setup (not in Profile)",
      "iOS SwiftUI token bridge (not in Profile)",
    ],
  },
  {
    id: "brightlabs",
    jobTitle: "Design Engineer",
    company: "BrightLabs",
    location: "Copenhagen · Remote",
    employmentType: "Full-time",
    jobUrl: "https://brightlabs.example/roles/design-engineer",
    status: "offer",
    appliedDate: "2026-11-24",
    layoutName: "Modern Executive",
    providerUsed: "Sign in with ChatGPT",
    notes:
      "Written offer received Dec 3! Base + equity breakdown saved in private notes. Team vibe was super collaborative; deadline to respond is Dec 12.",
    requirements: [
      "Bridge Figma explorations and production React code with pixel accuracy",
      "Build interactive prototypes and micro-interactions without bloat",
      "Partner directly with founders on product clarity and onboarding",
    ],
    cvSummary:
      "Design-minded engineer who turns messy workflows into calm, responsive interfaces with thoughtful typography and tactile micro-interactions.",
    cvHighlights: [
      "Redesigned end-to-end onboarding flow, lifting Day-1 task completion from 52% to 81%.",
      "Built live interactive preview studio with real-time layout tokens and zero third-party UI kits.",
      "Partnered with design leadership to unify marketing site and desktop app visual language.",
    ],
    verifiedSourceCount: 13,
    matchedStrengths: [
      "Hands-on UI craft bridging visual design and production React",
      "Interactive browser prototypes and tactile micro-interactions",
      "Direct product discovery and onboarding optimization",
    ],
    missingRequirements: [],
  },
  {
    id: "northwind-analytics",
    jobTitle: "Frontend Architect",
    company: "Northwind Analytics",
    location: "Berlin · Hybrid",
    employmentType: "Full-time",
    jobUrl: "https://northwind.example/careers/frontend-architect",
    status: "draft",
    appliedDate: "2026-12-05",
    layoutName: "Classic Editorial",
    providerUsed: "Offline Matcher",
    notes:
      "Draft tailored with the zero-network Offline Matcher. Need to tighten the top summary bullet and verify German B1 language entry before exporting PDF.",
    requirements: [
      "Architect large-scale data visualization dashboards in TypeScript",
      "Define frontend performance budgets and observability standards",
      "Strong collaboration with backend API teams",
    ],
    cvSummary:
      "Senior frontend architect specializing in maintainable TypeScript codebases, predictable state management, and fast data-heavy web applications.",
    cvHighlights: [
      "Architected modular frontend monorepo serving 120k monthly active users with strict type contracts.",
      "Introduced performance budgets and telemetry that cut p95 interaction latency by 45%.",
      "Partnered with backend engineers to design typed RPC boundaries and resilient error handling.",
    ],
    verifiedSourceCount: 11,
    matchedStrengths: [
      "TypeScript frontend architecture and typed API boundaries",
      "Performance budgets and latency reduction at scale",
    ],
    missingRequirements: [
      "Apache ECharts custom WebGL series (not in Profile)",
      "GraphQL Federation schema ownership (not in Profile)",
    ],
  },
  {
    id: "kestrel-cloud",
    jobTitle: "Lead Product Engineer",
    company: "Kestrel Cloud",
    location: "London · Remote",
    employmentType: "Full-time",
    jobUrl: "https://kestrelcloud.example/jobs/lead-product-engineer",
    status: "rejected",
    appliedDate: "2026-11-18",
    layoutName: "Modern Executive",
    providerUsed: "Google Gemini",
    notes:
      "Recruiter shared helpful feedback: they prioritized someone with deep Kubernetes operator experience. Good reminder to review Fact Check gaps early.",
    requirements: [
      "Full-stack ownership of developer console and billing workflows",
      "Production Kubernetes operator and cluster management experience",
    ],
    cvSummary:
      "Product engineer combining crisp frontend execution with practical backend services and security-conscious desktop & web tooling.",
    cvHighlights: [
      "Owned end-to-end delivery of workspace settings, OAuth sign-in, and secure credential flows.",
      "Reduced support tickets by 31% through clearer inline validation and error recovery states.",
    ],
    verifiedSourceCount: 10,
    matchedStrengths: [
      "End-to-end developer console and authentication UX",
      "Pragmatic product iteration backed by user feedback",
    ],
    missingRequirements: [
      "Production Kubernetes operator authoring (not in Profile - flagged honestly)",
    ],
  },
];

export function getStatusMeta(status: DemoApplicationStatus): DemoStatusOption {
  return (
    DEMO_STATUS_OPTIONS.find((opt) => opt.value === status) ??
    DEMO_STATUS_OPTIONS[0]
  );
}
