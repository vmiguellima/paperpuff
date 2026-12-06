"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";
import { PaperPuffBrandMark } from "./BrandMark";
import { BuyMeACoffeeButton } from "./BuyMeACoffeeButton";
import { GitHubIcon, GitHubNavButton } from "./GitHubNavButton";

const NAV_ITEMS = [
  { href: "#showcase", label: "See the app" },
  { href: "#connect-ai", label: "Connect AI" },
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#privacy", label: "Privacy" },
];

const MOBILE_NAV_MEDIA_QUERY = "(max-width: 860px)";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;

    const mobileNavQuery = window.matchMedia(MOBILE_NAV_MEDIA_QUERY);
    if (!mobileNavQuery.matches) {
      setMenuOpen(false);
      return;
    }

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onViewportChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    mobileNavQuery.addEventListener("change", onViewportChange);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener("keydown", onKeyDown);
      mobileNavQuery.removeEventListener("change", onViewportChange);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <header className="site-header">
        <div className="wrap nav">
          <a
            className="brand"
            href="#top"
            aria-label="PaperPuff home"
            onClick={closeMenu}
          >
            <PaperPuffBrandMark />
            <span className="brand-name">
              {siteConfig.domainLabel}
              <span>{siteConfig.domainSuffix}</span>
            </span>
          </a>

          {/* Desktop Navigation */}
          <nav className="navlinks" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
            <BuyMeACoffeeButton variant="compact" label="Support" />
            <GitHubNavButton />
          </nav>

          {/* Animated Mobile Hamburger Toggle */}
          <button
            type="button"
            className={`menu-button ${menuOpen ? "is-open" : ""}`}
            id="menu-button"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-fullscreen-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="menu-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </button>
        </div>
      </header>

      {/* Full-Screen Animated Mobile Menu */}
      <div
        id="mobile-fullscreen-menu"
        className={`mobile-overlay ${menuOpen ? "is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        aria-hidden={!menuOpen}
      >
        <div className="mobile-overlay-blob" aria-hidden="true" />
        <div className="mobile-overlay-inner">
          <nav className="mobile-nav-list" aria-label="Mobile sections">
            {NAV_ITEMS.map((item, idx) => (
              <a
                key={item.href}
                href={item.href}
                className="mobile-nav-link"
                style={{ transitionDelay: menuOpen ? `${80 + idx * 45}ms` : "0ms" }}
                tabIndex={menuOpen ? 0 : -1}
                onClick={closeMenu}
              >
                <span>{item.label}</span>
                <span className="mobile-nav-arrow" aria-hidden="true">
                  →
                </span>
              </a>
            ))}
          </nav>

          <div
            className="mobile-overlay-actions"
            style={{ transitionDelay: menuOpen ? "260ms" : "0ms" }}
          >
            <a
              className="button button-primary mobile-download-btn"
              href="#download"
              tabIndex={menuOpen ? 0 : -1}
              onClick={closeMenu}
            >
              Download for macOS &amp; Windows
            </a>
            <div className="mobile-secondary-row">
              <BuyMeACoffeeButton label="Buy me a coffee" />
              <a
                className="text-link mobile-github-link"
                href={siteConfig.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open source on GitHub"
                tabIndex={menuOpen ? 0 : -1}
                onClick={closeMenu}
              >
                <GitHubIcon size={16} />
                <span>Open source</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
