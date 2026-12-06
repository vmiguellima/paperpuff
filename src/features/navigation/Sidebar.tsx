import paperpuffLogo from "../../assets/paperpuff-logo.png";
import { IconBriefcase, IconSettings, IconUser } from "../../components/Icons";
import type { SecurityStatus } from "../../types/domain";

export type AppRoute = "applications" | "profile" | "settings";

interface SidebarProps {
  activeRoute: AppRoute;
  applicationCount: number;
  profileReady: boolean;
  securityStatus: SecurityStatus | null;
  onNavigate: (route: AppRoute) => void;
}

export function Sidebar({
  activeRoute,
  applicationCount,
  profileReady,
  securityStatus,
  onNavigate,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <img src={paperpuffLogo} alt="Paperpuff logo" />
          </div>
          <div>
            <span className="brand-name">Paperpuff</span>
            <span className="brand-tagline">Factual CV Tailoring</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main sections">
          <button
            type="button"
            id="nav-applications"
            className="nav-item"
            aria-current={activeRoute === "applications" ? "page" : undefined}
            onClick={() => onNavigate("applications")}
          >
            <span className="nav-item-left">
              <IconBriefcase size={16} />
              <span>Applications</span>
            </span>
            <span className="nav-count" aria-label={`${applicationCount} applications`}>
              {applicationCount}
            </span>
          </button>

          <button
            type="button"
            id="nav-profile"
            className="nav-item"
            aria-current={activeRoute === "profile" ? "page" : undefined}
            onClick={() => onNavigate("profile")}
          >
            <span className="nav-item-left">
              <IconUser size={16} />
              <span>Profile</span>
            </span>
            {!profileReady && (
              <span className="nav-count" title="Complete your profile to tailor CVs">
                Setup
              </span>
            )}
          </button>

          <button
            type="button"
            id="nav-settings"
            className="nav-item"
            aria-current={activeRoute === "settings" ? "page" : undefined}
            onClick={() => onNavigate("settings")}
          >
            <span className="nav-item-left">
              <IconSettings size={16} />
              <span>Settings</span>
            </span>
          </button>
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="security-pill">
          <span
            className={`security-dot ${
              securityStatus?.credentialStoreAvailable === false ? "warn" : ""
            }`}
            aria-hidden="true"
          />
          <span>
            {securityStatus?.dataEncryptedAtRest
              ? "Encrypted on device"
              : "Stored locally on device"}
          </span>
        </div>
      </div>
    </aside>
  );
}
