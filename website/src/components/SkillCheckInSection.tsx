"use client";

import Link from "next/link";
import { useState } from "react";

interface DemoSkill {
  id: string;
  name: string;
  category: string;
  priority: "core" | "preferred";
  inHistory?: boolean;
  quoteBefore: string;
  quoteHighlight: string;
  quoteAfter: string;
}

type Decision = "pending" | "yes" | "no";

const BASE_MATCHED = 5;

const DEMO_SKILLS: DemoSkill[] = [
  {
    id: "graphql",
    name: "GraphQL",
    category: "Frameworks & Libraries",
    priority: "core",
    inHistory: true,
    quoteBefore: "Design and maintain performant ",
    quoteHighlight: "GraphQL APIs",
    quoteAfter: " and real-time sync layers for our web and desktop clients.",
  },
  {
    id: "kubernetes",
    name: "Kubernetes",
    category: "Tools & Infrastructure",
    priority: "core",
    quoteBefore: "Deploy and scale containerized backend services running on ",
    quoteHighlight: "Kubernetes",
    quoteAfter: " in production.",
  },
  {
    id: "playwright",
    name: "Playwright",
    category: "Tools & Infrastructure",
    priority: "preferred",
    quoteBefore: "Own end-to-end reliability with automated browser tests in ",
    quoteHighlight: "Playwright",
    quoteAfter: " is a plus.",
  },
];

export function SkillCheckInSection() {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({
    graphql: "pending",
    kubernetes: "pending",
    playwright: "pending",
  });
  const [activeIdx, setActiveIdx] = useState(0);
  const [showSummary, setShowSummary] = useState(false);

  const confirmedSkills = DEMO_SKILLS.filter((s) => decisions[s.id] === "yes");
  const totalSkills = BASE_MATCHED + DEMO_SKILLS.length;
  const matchedCount = BASE_MATCHED + confirmedSkills.length;
  const basePct = Math.round((BASE_MATCHED / totalSkills) * 100);
  const currentPct = Math.round((matchedCount / totalSkills) * 100);
  const baseWidthPct = (BASE_MATCHED / totalSkills) * 100;
  const addedWidthPct = (confirmedSkills.length / totalSkills) * 100;

  const currentSkill = DEMO_SKILLS[activeIdx] ?? DEMO_SKILLS[0];

  const handleDecide = (choice: "yes" | "no") => {
    const nextDecisions = {
      ...decisions,
      [currentSkill.id]: choice,
    };
    setDecisions(nextDecisions);

    const nextAfter = DEMO_SKILLS.findIndex(
      (s, idx) => idx > activeIdx && nextDecisions[s.id] === "pending"
    );
    if (nextAfter !== -1) {
      setActiveIdx(nextAfter);
      return;
    }
    const anyPending = DEMO_SKILLS.findIndex(
      (s) => nextDecisions[s.id] === "pending"
    );
    if (anyPending !== -1) {
      setActiveIdx(anyPending);
      return;
    }
    setShowSummary(true);
  };

  const handleReset = () => {
    setDecisions({
      graphql: "pending",
      kubernetes: "pending",
      playwright: "pending",
    });
    setActiveIdx(0);
    setShowSummary(false);
  };

  return (
    <section className="checkin-section" id="skill-check-in">
      <div className="wrap">
        <div className="section-heading">
          <span className="section-pill">✦ Guided Skill Check-In</span>
          <h2>Forgot a skill you actually have? PaperPuff asks first.</h2>
          <p>
            Because PaperPuff never invents skills on your CV, it compares every
            scanned job against your Profile and gives you a quick, honest
            check-in for anything you forgot to add.
          </p>
        </div>

        <div className="checkin-grid">
          {/* Interactive Mini Desktop Preview */}
          <div
            className="checkin-preview-card"
            aria-label="Interactive Guided Skill Check-In demo"
          >
            <div className="connect-preview-chrome">
              <div className="showcase-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
              <span className="showcase-chrome-title">
                PaperPuff · Quick Skill Check-In
              </span>
              <span className="checkin-chrome-tag">Try it live</span>
            </div>

            <div className="checkin-preview-body">
              {/* Live Coverage Meter */}
              <div className="checkin-meter">
                <div className="checkin-meter-row">
                  <div className="checkin-meter-left">
                    <span className="checkin-meter-label">
                      Profile Skill Coverage
                    </span>
                    {confirmedSkills.length > 0 && (
                      <span className="checkin-added-badge">
                        +{confirmedSkills.length} saved
                      </span>
                    )}
                  </div>
                  <div className="checkin-meter-right">
                    <span className="checkin-meter-fraction">
                      {matchedCount} / {totalSkills} skills
                    </span>
                    <span className="checkin-meter-pct">{currentPct}%</span>
                  </div>
                </div>
                <div
                  className="checkin-bar"
                  role="progressbar"
                  aria-label="Profile skill coverage"
                  aria-valuenow={currentPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="checkin-bar-base"
                    style={{ width: `${baseWidthPct}%` }}
                  />
                  <div
                    className="checkin-bar-added"
                    style={{ width: `${addedWidthPct}%` }}
                  />
                </div>
              </div>

              {/* Clickable Skill Queue Pills */}
              <div
                className="checkin-queue"
                role="group"
                aria-label="Missing skills in demo job"
              >
                {DEMO_SKILLS.map((skill, idx) => {
                  const state = decisions[skill.id];
                  const isCurrent = !showSummary && idx === activeIdx;
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      className={`checkin-pill is-${state} ${isCurrent ? "is-current" : ""}`}
                      onClick={() => {
                        setActiveIdx(idx);
                        setShowSummary(false);
                      }}
                    >
                      {state === "yes" ? (
                        <span aria-hidden="true">✓</span>
                      ) : state === "no" ? (
                        <span aria-hidden="true">–</span>
                      ) : (
                        <i aria-hidden="true" />
                      )}
                      <span>{skill.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Main Interactive Stage */}
              {showSummary ? (
                <div className="checkin-summary-card">
                  <div className="checkin-summary-top">
                    <div>
                      <span className="checkin-summary-kicker">
                        ✓ Check-in complete
                      </span>
                      <h3>
                        {confirmedSkills.length > 0
                          ? `Added ${confirmedSkills.length} ${confirmedSkills.length === 1 ? "skill" : "skills"} to your Profile`
                          : "Kept your Profile untouched"}
                      </h3>
                      <p>
                        {confirmedSkills.length > 0
                          ? `Your match jumped from ${basePct}% to ${currentPct}%. Confirmed skills stay in your Profile for this CV and future roles.`
                          : "Unmatched skills stay off your CV and are flagged transparently in Fact Check."}
                      </p>
                    </div>
                    <div className="checkin-lift">
                      <span>Match lift</span>
                      <strong>
                        {basePct}% <em>→</em> <b>{currentPct}%</b>
                      </strong>
                    </div>
                  </div>

                  {confirmedSkills.length > 0 && (
                    <div className="checkin-confirmed-row">
                      {confirmedSkills.map((s) => (
                        <span key={s.id} className="checkin-confirmed-chip">
                          <span aria-hidden="true">✓</span> {s.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="checkin-summary-actions">
                    <button
                      type="button"
                      className="checkin-reset-btn"
                      onClick={handleReset}
                    >
                      ↺ Try again
                    </button>
                    <Link className="checkin-dl-link" href="/#download">
                      Try it in PaperPuff →
                    </Link>
                  </div>
                </div>
              ) : (
                <div key={currentSkill.id} className="checkin-card">
                  <div className="checkin-card-stripe" aria-hidden="true" />
                  <div className="checkin-card-inner">
                    <div className="checkin-card-meta">
                      <span className="checkin-step-label">
                        Skill {activeIdx + 1} of {DEMO_SKILLS.length} · Not in
                        Profile yet
                      </span>
                      <div className="checkin-badges">
                        {currentSkill.inHistory && (
                          <span className="checkin-tag is-history">
                            ✦ In your work history
                          </span>
                        )}
                        <span
                          className={`checkin-tag ${
                            currentSkill.priority === "core"
                              ? "is-core"
                              : "is-preferred"
                          }`}
                        >
                          {currentSkill.priority === "core"
                            ? "Core requirement"
                            : "Nice to have"}
                        </span>
                      </div>
                    </div>

                    <div className="checkin-prompt">
                      <span className="checkin-prompt-eyebrow">
                        This vacancy asks for:
                      </span>
                      <div className="checkin-prompt-line">
                        <h3>{currentSkill.name}</h3>
                        <span>- do you have this skill?</span>
                      </div>
                    </div>

                    <div className="checkin-quote">
                      <span className="checkin-quote-label">
                        Mentioned in the job posting
                      </span>
                      <p>
                        &ldquo;{currentSkill.quoteBefore}
                        <mark>{currentSkill.quoteHighlight}</mark>
                        {currentSkill.quoteAfter}&rdquo;
                      </p>
                    </div>

                    <div className="checkin-actions">
                      <button
                        type="button"
                        id={`demo-checkin-yes-${currentSkill.id}`}
                        className="checkin-btn-yes"
                        onClick={() => handleDecide("yes")}
                      >
                        <span aria-hidden="true">✓</span>
                        <span>Yes, add to my Profile</span>
                      </button>
                      <button
                        type="button"
                        id={`demo-checkin-no-${currentSkill.id}`}
                        className="checkin-btn-no"
                        onClick={() => handleDecide("no")}
                      >
                        Not really · Skip
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3 Clean Value Cards */}
          <div className="connect-paths">
            <article className="connect-path-card is-featured">
              <span className="connect-path-tag">In context</span>
              <h3>See where the job asks for it</h3>
              <p>
                Every prompt includes the exact sentence from the vacancy so you
                know whether it&apos;s a core requirement or a nice-to-have
                before saying yes.
              </p>
            </article>

            <article className="connect-path-card">
              <span className="connect-path-tag tag-blue">Saved once</span>
              <h3>Grows your real Profile</h3>
              <p>
                Confirmed skills are saved straight to your local Profile with
                the right category - ready for this CV and every role after it.
              </p>
            </article>

            <article className="connect-path-card">
              <span className="connect-path-tag tag-lime">Zero fiction</span>
              <h3>Works with AI or offline</h3>
              <p>
                Runs automatically during job scanning with any AI provider or
                the built-in offline matcher, and skips itself whenever your
                Profile already covers every skill.
              </p>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
