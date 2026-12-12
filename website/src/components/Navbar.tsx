"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { siteConfig } from "@/config/site";
import { PaperPuffBrandMark } from "./BrandMark";
import { BuyMeACoffeeButton } from "./BuyMeACoffeeButton";
import { GitHubIcon, GitHubNavButton } from "./GitHubNavButton";

interface NavbarProps {
  isSubpage?: boolean;
}

const MOBILE_NAV_MEDIA_QUERY = "(max-width: 860px)";

export function Navbar({ isSubpage = false }: NavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const pendingHashRef = useRef<string | null>(null);

  const normalizedPath = (pathname || "/").replace(/\/+$/, "") || "/";

  const navItems = [
    { href: isSubpage ? "/#workflows" : "#workflows", label: "Builder & Tailor", isRoute: false },
    { href: isSubpage ? "/#showcase" : "#showcase", label: "Workspace", isRoute: false },
    { href: "/templates", label: "Templates", isRoute: true },
    { href: "/applications", label: "Applications", isRoute: true },
    { href: isSubpage ? "/#connect-ai" : "#connect-ai", label: "AI Options", isRoute: false },
    { href: isSubpage ? "/#privacy" : "#privacy", label: "Privacy", isRoute: false },
  ];

  const downloadHref = isSubpage ? "/#download" : "#download";

  useEffect(() => {
    if (!menuOpen) return;

    const mobileNavQuery = window.matchMedia(MOBILE_NAV_MEDIA_QUERY);
    if (!mobileNavQuery.matches) {
      setMenuOpen(false);
      return;
    }

    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const prevBodyTop = document.body.style.top;

    document.documentElement.classList.add("mobile-menu-open");
    document.body.classList.add("mobile-menu-open");
    document.body.style.top = `-${scrollY}px`;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onViewportChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    mobileNavQuery.addEventListener("change", onViewportChange);

    return () => {
      document.documentElement.classList.remove("mobile-menu-open");
      document.body.classList.remove("mobile-menu-open");
      document.body.style.top = prevBodyTop;
      window.removeEventListener("keydown", onKeyDown);
      mobileNavQuery.removeEventListener("change", onViewportChange);

      const pendingHash = pendingHashRef.current;
      pendingHashRef.current = null;

      window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });

      if (pendingHash) {
        if (pendingHash === "#top") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          const target = document.querySelector(pendingHash);
          target?.scrollIntoView({ behavior: "smooth" });
        }
        window.history.replaceState(null, "", pendingHash);
      }
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const handleMobileAnchorClick = (
    e: MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (!menuOpen) return;
    if (href.startsWith("#")) {
      e.preventDefault();
      pendingHashRef.current = href;
    }
    setMenuOpen(false);
  };

  return (
    <>
      <header className={`site-header ${menuOpen ? "is-menu-open" : ""}`}>
        <div className="wrap nav">
          {isSubpage ? (
            <Link
              className="brand"
              href="/"
              aria-label="PaperPuff home"
              onClick={closeMenu}
            >
              <PaperPuffBrandMark />
              <span className="brand-name">
                {siteConfig.domainLabel}
                <span>{siteConfig.domainSuffix}</span>
              </span>
            </Link>
          ) : (
            <a
              className="brand"
              href="#top"
              aria-label="PaperPuff home"
              onClick={(e) => handleMobileAnchorClick(e, "#top")}
            >
              <PaperPuffBrandMark />
              <span className="brand-name">
                {siteConfig.domainLabel}
                <span>{siteConfig.domainSuffix}</span>
              </span>
            </a>
          )}

          {/* Desktop Navigation */}
          <nav className="navlinks" aria-label="Main navigation">
            {navItems.map((item) =>
              item.isRoute ? (
                <Link
                  key={item.href}
                  href={item.href}
                  className={normalizedPath === item.href ? "nav-active" : undefined}
                  aria-current={normalizedPath === item.href ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ) : (
                <a key={item.href} href={item.href}>
                  {item.label}
                </a>
              )
            )}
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
            {navItems.map((item, idx) =>
              item.isRoute ? (
                <Link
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
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  className="mobile-nav-link"
                  style={{ transitionDelay: menuOpen ? `${80 + idx * 45}ms` : "0ms" }}
                  tabIndex={menuOpen ? 0 : -1}
                  onClick={(e) => handleMobileAnchorClick(e, item.href)}
                >
                  <span>{item.label}</span>
                  <span className="mobile-nav-arrow" aria-hidden="true">
                    →
                  </span>
                </a>
              )
            )}
          </nav>

          <div
            className="mobile-overlay-actions"
            style={{ transitionDelay: menuOpen ? "260ms" : "0ms" }}
          >
            <a
              className="button button-primary mobile-download-btn"
              href={downloadHref}
              tabIndex={menuOpen ? 0 : -1}
              onClick={(e) => handleMobileAnchorClick(e, downloadHref)}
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
