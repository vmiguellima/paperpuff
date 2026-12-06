# CV Templates & AI Template Studio

Paperpuff includes curated built-in CV layouts, a visual **Template Studio** for crafting custom designs, and an injection-free **AI Template Generator** that works with any connected AI provider or completely offline. Every built-in and custom template renders with 1:1 parity between the live React preview and native Rust vector PDF export.

> Want to try the declarative template engine in your browser first? Explore the interactive playground at [paperpuff.me/templates](https://paperpuff.me/templates).

---

## Built-In Layouts

Paperpuff ships with two immutable, print-tested layouts that support both `A4` and `US Letter` paper sizes:

| Layout | ID | Structure | Best For |
| :--- | :--- | :--- | :--- |
| **Classic Editorial** *(default)* | `classic-editorial` | Single-column Swiss editorial flow | Strict ATS parsers, traditional industries, dense career histories |
| **Modern Executive** | `modern-executive` | Two-column architectural layout with tinted left sidebar | Product, engineering, leadership, and modern portfolios |

- **Classic Editorial** uses a single-column vertical hierarchy in Liberation Sans with subtle hairline dividers, right-aligned date columns, and grouped inline skills.
- **Modern Executive** pairs a tinted left sidebar (contact details, skill pills, and languages) with Liberation Serif headings + Liberation Sans body text (**Editorial Pairing**), left accent bars, dash bullets, and continuous full-height sidebar chrome across multi-page PDF exports.
- Both built-in layouts can be duplicated in one click (**Customize copy**) as a starting point for your own custom variant.

---

## Template Studio (`Templates` View)

Open **Templates** from the left sidebar (or click **Studio** from any application's CV preview toolbar) to access three tabs alongside a live zoomable `A4` / `US Letter` paper preview:

### 1. Library

- Browse **Built-in Templates** and **Your Custom Templates** (up to **50** saved templates per device).
- Click **Set as default** on any built-in or custom template to use it for new applications (also configurable in **Settings → Default CV layout**).
- Click **Customize copy** or **Duplicate** to branch an existing design without modifying the original.
- Click **Edit style** to refine any saved custom template, or delete unused custom templates. If you delete a template that is set as your default or referenced by an existing application, Paperpuff safely falls back to **Classic Editorial**.
- Export a **Sample PDF** directly from the preview toolbar using your current profile (or sample content if your profile is still empty) to verify the printed output before applying.

### 2. Customize Style

Fine-tune every declarative visual token with instant live preview:

- **Template Details**: Name (2-60 characters) and short description (up to 240 characters).
- **Page Structure & Sidebar**: Switch between **Single Column** and **Two-Column Sidebar** (**Left** or **Right** sidebar).
- **Header Style**: `Left-Aligned`, `Centered`, `Accent Banner` (full-width accent band with automatic high-contrast text), or `Split` (name on the left, stacked contact details on the right).
- **Section Headings**: `Uppercase + Rule`, `Left Accent Bar`, `Subtle Tinted Strip`, or `Minimal Accent Underline`.
- **Color Palette**: Choose from 6 curated presets (**Executive Navy**, **Forest Editorial**, **Swiss Monochrome**, **Classic Burgundy**, **Nordic Teal**, **Warm Terracotta**) or customize `#RRGGBB` hex colors individually for Accent, Primary Ink, Body Ink, Muted Metadata, Divider Rule, and Surface Tint. A live **WCAG AA** badge flags low-contrast choices immediately.
- **Typography**: Pick from 3 bundled font pairings backed by embedded TrueType fonts (`src-tauri/assets/fonts/`):
  - **Clean Sans** (Liberation Sans throughout)
  - **Classic Serif** (Liberation Serif throughout)
  - **Editorial Pairing** (Liberation Serif headings + Liberation Sans body)
  - Bounded sliders for **Name size** (`16-24 pt`), **Body size** (`8.5-10.8 pt`), and **Line height** (`1.28-1.62`).
- **Spacing & Formatting**:
  - **Whitespace density**: `Compact`, `Balanced`, or `Spacious`
  - **Page margin** (`12-24 mm`) and **Section gap** (`3.5-8.5 mm`)
  - **Skills display**: `Grouped Inline`, `Skill Pills / Tags`, or `Stacked Categories`
  - **Bullet marker**: `Disc`, `Dash`, or `Square`
- **Section Order**: Reorder the 5 canonical CV sections (`Profile Summary`, `Work Experience`, `Education`, `Skills`, `Languages`) with accessible up/down controls.

### 3. AI Generator (Online or Offline)

Describe the aesthetic you want in plain English and let Paperpuff generate a validated, print-safe template draft:

1. Open **Templates → AI Generator**.
2. Enter a style description (5-1000 characters) mentioning structure, color mood, typography, spacing, skills format, or section order - or click one of the **Quick inspiration** chips.
3. Optionally check **Refine the currently previewed template style instead of starting fresh** to iterate on an existing layout (for example, changing only its palette or density).
4. Pick any configured provider:
   - **Sign in with ChatGPT** (Plus / Pro plan via OAuth)
   - **OpenAI API Key**, **Anthropic (Claude)**, **Google Gemini**, or **OpenAI-Compatible** (Ollama, LM Studio, OpenRouter, Groq)
   - **Built-in Offline Matcher**: Runs 100% locally with zero network calls using a deterministic style synthesizer that parses layout, color, typography, header, skill, density, and section-order cues directly from your prompt.
5. Inspect the live preview and any automatic readability/contrast adjustment notes, tweak tokens further in **Customize Style** if desired, and click **Save template**.

---

## Using Templates Per Application

Every tailored application stores its chosen `layoutId` independently:

- Switch between **Classic Editorial**, **Modern Executive**, and any saved custom template directly from the **Layout** dropdown in the application's preview toolbar.
- Changes update the live paper preview immediately and apply to both browser **Print** and native **Export PDF**.

---

## 1:1 Preview & Native Vector PDF Parity

Both the React preview (`src/layouts/configurable/ConfigurableTemplateLayout.tsx`) and the native Rust PDF renderer (`src-tauri/src/pdf/styled_renderer.rs`) consume the exact same declarative `CvTemplateStyle` contract:

- **Embedded Fonts & Exact Widths**: Bundles Liberation Sans and Liberation Serif (`Regular`, `Bold`, `Italic`) and measures line wrapping with ISO 32000 TrueType EM font metrics (`src-tauri/src/pdf/fonts.rs`) so exported PDFs remain crisp, selectable text with no clipping or overflow.
- **Multi-Page Continuity**: Two-column templates preserve full-height tinted sidebar chrome, section dividers, and orphan/widow heading protection across page breaks (`src-tauri/src/pdf/canvas.rs`).

---

## Security, Privacy & Print-Safety Guardrails

Unlike tools that ask LLMs for raw HTML or CSS, Paperpuff enforces strict backend validation on every custom and AI-generated template (`src-tauri/src/domain/template.rs`):

| Control | How Paperpuff Enforces It |
| :--- | :--- |
| **Zero HTML / CSS / JS Injection** | Templates use a closed, strongly typed `CvTemplateStyle` JSON schema mapped strictly to validated CSS custom properties and Rust `printpdf` drawing primitives - never raw HTML, dynamic `<style>` tags, scripts, or external URLs. |
| **WCAG 2.1 AA Contrast Checks** | Colors must be valid `#RRGGBB` hex values. `sanitize_template_style()` verifies `>= 4.5:1` contrast for primary and body ink against both white paper and tinted surfaces, enforces light printable surface tints (`relative_luminance >= 0.80`), keeps accents visible (`>= 2.6:1`), and automatically selects `#FFFFFF` or `#111827` for `Accent Banner` text (`>= 4.5:1`). Any automatic correction is surfaced in the UI. |
| **Printable Bounds & Text Sanitization** | Font sizes, line height, margins, and section gaps are clamped to printable bounds; `sectionOrder` is normalized to a complete deduplicated permutation of the 5 canonical sections; names and descriptions strip control and Unicode bidi-override characters; custom IDs are locked to the `custom-` namespace. |
| **Zero PII Sent During AI Generation** | `generate_cv_template` sends only your length-bounded, XML-delimited `<style_request>` (and optional `<base_style_tokens>` when refining). Your name, contact info, employers, and CV content never leave your device for template generation. |
| **Encrypted Local Storage** | Saved custom templates are stored in the `custom_templates` table inside `paperpuff.db`, encrypted at rest with **AES-256-GCM** using your OS keyring device key. |
