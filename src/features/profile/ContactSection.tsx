import type { ContactInfo } from "../../types/domain";

interface ContactSectionProps {
  contact: ContactInfo;
  summary: string;
  onContactChange: (next: ContactInfo) => void;
  onSummaryChange: (summary: string) => void;
}

export function ContactSection({
  contact,
  summary,
  onContactChange,
  onSummaryChange,
}: ContactSectionProps) {
  const update = <K extends keyof ContactInfo>(key: K, value: ContactInfo[K]) => {
    onContactChange({ ...contact, [key]: value });
  };

  return (
    <div className="section-stack">
      <div className="surface-card section-stack">
        <div>
          <h2>Contact & Header</h2>
          <p className="text-muted">
            Displayed cleanly at the top of your tailored CVs. Contact details are never altered by AI.
          </p>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-full-name">Full name</label>
            <input
              id="profile-full-name"
              className="input"
              type="text"
              value={contact.fullName}
              onChange={(e) => update("fullName", e.target.value)}
              placeholder="e.g., Alex Morgan"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-headline">Default professional headline</label>
            <input
              id="profile-headline"
              className="input"
              type="text"
              value={contact.headline}
              onChange={(e) => update("headline", e.target.value)}
              placeholder="e.g., Senior Software Engineer"
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-email">Email</label>
            <input
              id="profile-email"
              className="input"
              type="email"
              value={contact.email}
              onChange={(e) => update("email", e.target.value)}
              placeholder="alex@example.com"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-phone">Phone</label>
            <input
              id="profile-phone"
              className="input"
              type="tel"
              value={contact.phone}
              onChange={(e) => update("phone", e.target.value)}
              placeholder="+1 (555) 010-2000"
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-location">Location</label>
            <input
              id="profile-location"
              className="input"
              type="text"
              value={contact.location}
              onChange={(e) => update("location", e.target.value)}
              placeholder="e.g., Amsterdam, Netherlands"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-website">Website or Portfolio</label>
            <input
              id="profile-website"
              className="input"
              type="text"
              value={contact.website}
              onChange={(e) => update("website", e.target.value)}
              placeholder="alexmorgan.dev"
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="profile-linkedin">LinkedIn</label>
            <input
              id="profile-linkedin"
              className="input"
              type="text"
              value={contact.linkedin}
              onChange={(e) => update("linkedin", e.target.value)}
              placeholder="linkedin.com/in/alexmorgan"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-github">GitHub</label>
            <input
              id="profile-github"
              className="input"
              type="text"
              value={contact.github}
              onChange={(e) => update("github", e.target.value)}
              placeholder="github.com/alexmorgan"
            />
          </div>
        </div>
      </div>

      <div className="surface-card section-stack">
        <div>
          <h2>Base Professional Summary</h2>
          <p className="text-muted">
            Write a factual 2–4 sentence overview of your background. Tailoring adapts tone and emphasis using only your verified details.
          </p>
        </div>
        <div className="field">
          <label htmlFor="profile-summary" className="sr-only">
            Professional summary
          </label>
          <textarea
            id="profile-summary"
            className="textarea"
            rows={4}
            value={summary}
            onChange={(e) => onSummaryChange(e.target.value)}
            placeholder="Software engineer with 6 years of experience building reliable web and desktop applications..."
          />
        </div>
      </div>
    </div>
  );
}
