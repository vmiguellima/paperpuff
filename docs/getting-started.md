# Getting Started with Paperpuff

Welcome to **Paperpuff** - a local-first desktop app for tailoring CVs to job vacancies without ever inventing qualifications or experience.

## 1. Install Paperpuff

Download the latest installer from the [Releases page](https://github.com/vmiguellima/paperpuff/releases/latest) (or directly from the Paperpuff website):

- **macOS (Apple Silicon - M1/M2/M3/M4)**: `Paperpuff_*_aarch64.dmg`
- **macOS (Intel)**: `Paperpuff_*_x64.dmg`
- **Windows (64-bit)**: `Paperpuff_*_x64-setup.exe` (recommended) or `*.msi`

> **Note on unsigned preview builds:** If macOS shows an unidentified developer warning on early preview releases, right-click `Paperpuff.app` in Applications and choose **Open** once. On Windows SmartScreen, click **More info → Run anyway**.

## 2. Choose How You Connect AI

Open **Settings → AI Provider** and pick the option that fits you best:

1. **Sign in with ChatGPT (Easiest - No API Key)**
   - Select **OpenAI (ChatGPT)** → **ChatGPT Account** → click **Continue with ChatGPT**.
   - Approve Paperpuff in your browser to use your eligible ChatGPT Plus or Pro plan within limits you control.
   - Paperpuff never sees your ChatGPT conversations or memories. Manage usage or disconnect anytime via **Manage usage** (ChatGPT Settings → Usage).
2. **Use Your Own API Key**
   - Pick **OpenAI**, **Anthropic (Claude)**, **Google Gemini**, or **OpenAI-Compatible** (OpenRouter, Groq, etc.).
   - Switch to **API Key** (if applicable) and paste your key - it is saved strictly inside your OS credential store (macOS Keychain, Windows Credential Manager, or Linux Secret Service).
3. **Run Locally or Completely Offline (Zero Accounts)**
   - **Built-in Offline Matcher**: Works out of the box with zero network calls and zero accounts.
   - **Ollama / LM Studio**: Select **OpenAI-Compatible (Local / Custom)** and point it to `http://localhost:11434/v1` (or your local server URL).

## 3. Prefill Your Master Profile Once

Go to **Profile** and click **Import existing CV**:

- Drop a `.pdf`, `.docx`, `.txt`, or `.md` resume - or paste your resume/LinkedIn text.
- Review every detected item (Contact, Summary, Experience, Education, Skills, Languages), choose **Merge** or **Replace**, and save.
- Your master profile is stored locally on your device in an AES-256-GCM encrypted SQLite database.

## 4. Tailor, Fact-Check, and Export PDF

1. Click **New tailored application** from **Applications**.
2. Paste a job vacancy URL (or paste the job description directly for login-gated boards).
3. Review the extracted role details and click **Generate tailored CV**.
4. Inspect the **Fact Check** tab to see matched strengths, missing vacancy requirements (reported honestly instead of fabricated), and verified source counts.
5. Pick a layout (**Classic Editorial**, **Modern Executive**, or any saved custom template) from the **Layout** selector, tweak bullets or toggle sections side by side with the live A4 / US Letter preview, then click **Export PDF**.

## 5. Customize or Generate CV Templates (Optional)

Open **Templates** in the sidebar (or click **Studio** from any application preview toolbar) to personalize how your CVs look:

- **Library**: Preview the built-in **Classic Editorial** (single-column) and **Modern Executive** (two-column sidebar) layouts, set your default layout, or click **Customize copy** to create your own variant.
- **Customize Style**: Adjust structure (single-column or left/right sidebar), header style, section headings, color palette (with live WCAG AA contrast checks), bundled Liberation Sans & Serif font pairings, spacing, skill styles, bullet markers, and section order - then test with **Sample PDF**.
- **AI Generator**: Describe a visual style in plain English (or refine your current style) using ChatGPT, OpenAI API, Claude, Gemini, Ollama, or the zero-network **Built-in Offline Matcher**. Only your visual style prompt is used - your personal CV data is never sent during template generation.

See [CV Templates & AI Template Studio](templates.md) for the full list of styling options and print-safety guardrails.
