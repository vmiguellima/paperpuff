"use client";

import Link from "next/link";
import { useState } from "react";

type DemoMode = "chatgpt" | "apikey";

function ChatGptMark() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
    </svg>
  );
}

export function ConnectAiSection() {
  const [mode, setMode] = useState<DemoMode>("chatgpt");

  return (
    <section className="connect-section" id="connect-ai">
      <div className="wrap">
        <div className="section-heading">
          <span className="section-pill">✦ AI when you want it - never forced</span>
          <h2>Build completely offline. Plug in AI to tailor faster.</h2>
          <p>
            Build and export your general resume or CV with zero AI or accounts.
            When you&apos;re ready to use PaperPuff as an AI CV &amp; resume
            tailor for a specific role, sign in with ChatGPT in one click - or
            bring your own API key, local Ollama model, or built-in offline
            matcher.
          </p>
        </div>

        <div className="connect-grid">
          {/* Interactive Preview Card mirroring Paperpuff's Settings UI */}
          <div
            className="connect-preview-card"
            aria-label="PaperPuff AI connection preview"
          >
            <div className="connect-preview-chrome">
              <div className="showcase-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
              <span className="showcase-chrome-title">
                PaperPuff - Settings · AI Provider
              </span>
            </div>

            <div className="connect-preview-body">
              <div className="connect-mode-tabs" role="tablist" aria-label="Connection methods">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "chatgpt"}
                  className={`connect-mode-tab ${mode === "chatgpt" ? "is-active" : ""}`}
                  onClick={() => setMode("chatgpt")}
                >
                  <ChatGptMark />
                  <span>ChatGPT Account</span>
                  <span className="connect-mode-badge">1-click</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "apikey"}
                  className={`connect-mode-tab ${mode === "apikey" ? "is-active" : ""}`}
                  onClick={() => setMode("apikey")}
                >
                  <span>🔑 API Key / Local</span>
                </button>
              </div>

              {mode === "chatgpt" ? (
                <div className="connect-demo-panel">
                  <div className="connect-demo-head">
                    <span className="connect-demo-avatar" aria-hidden="true">
                      <ChatGptMark />
                    </span>
                    <div>
                      <h4>Use your ChatGPT plan</h4>
                      <p>
                        Sign in through your browser and tailor CVs with your
                        eligible ChatGPT Plus or Pro plan.
                      </p>
                    </div>
                  </div>

                  <div className="connect-demo-btn-row">
                    <Link className="connect-chatgpt-btn" href="/#download">
                      <ChatGptMark />
                      <span>Continue with ChatGPT</span>
                    </Link>
                    <span className="connect-demo-status">
                      <i aria-hidden="true" /> No API key needed
                    </span>
                  </div>

                  <ul className="connect-checklist">
                    <li>
                      <span aria-hidden="true">✓</span> PaperPuff never sees your
                      ChatGPT chats or memories
                    </li>
                    <li>
                      <span aria-hidden="true">✓</span> Tokens stored strictly in
                      macOS Keychain or Windows Credential Manager
                    </li>
                    <li>
                      <span aria-hidden="true">✓</span> Manage usage limits or
                      disconnect anytime in ChatGPT Settings
                    </li>
                  </ul>

                  <div className="connect-demo-footer">
                    <span>Built on an extensible OAuth interface</span>
                    <b>Claude &amp; Gemini sign-in ready</b>
                  </div>
                </div>
              ) : (
                <div className="connect-demo-panel">
                  <div className="connect-demo-head">
                    <span className="connect-demo-avatar connect-demo-avatar-alt" aria-hidden="true">
                      🔑
                    </span>
                    <div>
                      <h4>Bring your favorite API key or local model</h4>
                      <p>
                        Prefer Claude, Gemini, OpenAI API keys, OpenRouter, or a
                        local Ollama server? Switch in seconds.
                      </p>
                    </div>
                  </div>

                  <div className="connect-provider-chips">
                    <span>OpenAI API</span>
                    <span>Anthropic Claude</span>
                    <span>Google Gemini</span>
                    <span>Ollama / LM Studio</span>
                    <span>OpenRouter</span>
                  </div>

                  <ul className="connect-checklist">
                    <li>
                      <span aria-hidden="true">✓</span> Keys locked inside your OS
                      credential store - never plain files
                    </li>
                    <li>
                      <span aria-hidden="true">✓</span> Built on an extensible
                      OAuth interface ready for Claude &amp; Gemini sign-in
                    </li>
                    <li>
                      <span aria-hidden="true">✓</span> Switch models per
                      application whenever you like
                    </li>
                  </ul>

                  <div className="connect-demo-footer">
                    <span>Or run zero-network</span>
                    <b>Built-in Offline Matcher included</b>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3 Simple Ways to Connect */}
          <div className="connect-paths">
            <article className="connect-path-card is-featured">
              <span className="connect-path-tag">Most popular</span>
              <h3>Sign in with ChatGPT</h3>
              <p>
                Already subscribe to ChatGPT Plus or Pro? Connect in one browser
                click - no tokens to copy, no separate API bill to set up.
              </p>
            </article>

            <article className="connect-path-card">
              <span className="connect-path-tag tag-blue">Flexible</span>
              <h3>Use Claude, Gemini, or Ollama</h3>
              <p>
                Already have an API key or run local models on your machine?
                Paste your key once into your OS Keychain or point at Ollama.
              </p>
            </article>

            <article className="connect-path-card">
              <span className="connect-path-tag tag-lime">Zero accounts</span>
              <h3>Build &amp; tailor 100% offline</h3>
              <p>
                Don&apos;t want to connect anything at all? Build and export
                your General CV offline - or use PaperPuff&apos;s built-in
                offline matcher to score and tailor CVs right on your computer.
              </p>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
