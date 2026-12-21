export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "what-is-paperpuff",
    question: "What is PaperPuff?",
    answer:
      "PaperPuff is a free, open-source, local-first desktop resume builder, CV maker, and honest CV & resume tailor for macOS and Windows. Keep your full career history in one encrypted local Profile, export an ATS-friendly general resume or curriculum vitae offline anytime, or tailor role-specific versions for every job without inventing qualifications.",
  },
  {
    id: "is-paperpuff-free",
    question:
      "Is PaperPuff really a free resume builder and CV maker with no paywalls?",
    answer:
      "Yes. PaperPuff is 100% free and open source under the MIT License - with no subscriptions, no paywalled PDF downloads, no watermarks, and no user accounts required. You can create, style, tailor, and export unlimited resumes and CVs directly on your computer.",
  },
  {
    id: "how-cv-tailor-works",
    question:
      "How does PaperPuff's CV tailor and resume tailor work without hallucinating?",
    answer:
      "When you paste a job URL or description, PaperPuff's deterministic Rust grounding engine anchors every tailored role, employer, degree, date, skill, language, and custom section entry to verified IDs in your master Profile. Any unverified skill or invented claim is automatically blocked, while real missing requirements are listed separately in the Fact Check tab and Guided Skill Check-In.",
  },
  {
    id: "vs-online-resume-builders",
    question: "How is PaperPuff different from an online resume builder?",
    answer:
      "Unlike online resume builders and cloud CV makers that upload your curriculum vitae to remote servers or charge monthly fees to export a PDF, PaperPuff is a native desktop app that keeps everything on your machine. Your master Profile, custom templates, and job application history are encrypted at rest with AES-256-GCM in local SQLite storage, and general CV creation works 100% offline.",
  },
  {
    id: "use-without-ai",
    question: "Can I use PaperPuff as a resume creator without AI?",
    answer:
      "Yes. You never need AI, an API key, or an internet connection to build, customize, and export a clean general resume or CV. Whenever you want faster per-job tailoring, you can optionally connect Sign in with ChatGPT, OpenAI API, Anthropic Claude, Google Gemini, local models via Ollama or LM Studio, or PaperPuff's zero-network offline matcher.",
  },
  {
    id: "ats-friendly",
    question: "Does PaperPuff create ATS-friendly resumes and CVs?",
    answer:
      "Yes. PaperPuff exports crisp, text-selectable vector PDFs in A4 and US Letter with embedded Liberation Sans and Liberation Serif fonts. Its built-in Classic Editorial layout uses a clean single-column hierarchy designed for strict Applicant Tracking Systems (ATS), alongside the two-column Modern Executive layout and full Visual Style Studio.",
  },
  {
    id: "import-existing-cv",
    question: "Can I import an existing PDF or Word (.docx) resume or CV?",
    answer:
      "Yes. Drop an existing PDF, Word (.docx), TXT, or Markdown resume or curriculum vitae - or paste plain text - to prefill your master Profile in seconds. PaperPuff extracts your work history, education, skills, languages, and custom sections like Projects, Certifications, or Publications so you can review every field before saving.",
  },
  {
    id: "supported-platforms",
    question: "Which operating systems does PaperPuff support?",
    answer:
      "PaperPuff offers prebuilt native desktop installers for macOS (both Apple Silicon M1-M4 and Intel Macs, macOS 12 or newer) and Windows (64-bit Windows 10 and Windows 11 in .exe and .msi formats). Because the project is MIT open source and built with Tauri v2 and Rust, Linux users can also build directly from source.",
  },
];
