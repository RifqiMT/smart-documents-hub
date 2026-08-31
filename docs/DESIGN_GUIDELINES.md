# Design Guidelines

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased  
**Surfaces:** Next.js web console (`apps/web`), Expo mobile app (`apps/mobile`)  
**Character:** An operations desk, not a consumer chatbot. Paper, ink, a red stamp, and a forest mark for “good work.”  
**Aligned with source:** 31 August 2026

These guidelines describe the **shipped** visual system. New screens should reuse tokens and components rather than introducing a second palette.

---

## 1. Design principles

1. **Documentary, not decorative.** The UI should feel like a well-printed form: generous type, hairline rules, and a light lift on raised surfaces — not heavy drop shadows.
2. **Stamp for irreversible or extractive acts.** The stamp red is for OCR extract, primary marketing CTA, and errors — not for every button.
3. **Ink for commitment.** Filled ink buttons confirm convert/merge/save. Outline ink is secondary.
4. **One family, two weights.** **Manrope** is used for headings and body (same approach as [UMKM Hub](https://umkm-hub-web.vercel.app/)). Titles are extra-bold with tight tracking; UI copy is regular/semibold.
5. **One theme.** There is no dark-mode product theme. The sidebar is dark; the canvas is paper. Mobile follows the same colors. `viewport.colorScheme` is `light`.
6. **Errors are readable.** API `detail` strings appear in stamp color; do not toast them away.
7. **Charts use the same ink/stamp/forest family** so Statistics belongs to the same desk.

---

## 2. Color palettes

### 2.1 Core product theme (web + mobile)

Defined in `apps/web/src/app/globals.css`, `apps/web/tailwind.config.ts`, and mobile tab options.

| Token | CSS / Tailwind | Hex | RGB | Role |
| --- | --- | --- | --- | --- |
| Paper | `--paper`, `paper`, `bg-paper` | `#EFE7D9` | 239, 231, 217 | Page background, sidebar active nav, mobile tab bar, landing |
| Ink | `--ink`, `ink`, `text-ink`, `bg-ink` | `#1A1714` | 26, 23, 20 | Body text, primary filled buttons, most chart ink |
| Stamp | `--stamp`, `stamp`, `text-stamp`, `bg-stamp` | `#9B2C2C` | 155, 44, 44 | Extractive CTA, kicker labels, errors, mobile active tab, conversions series |
| Forest | `forest` | `#1F4D3A` | 31, 77, 58 | Positive/operational accent; merges series on Statistics |
| Rule | `rule`, `border-rule` | `#D6CBB8` | 214, 203, 184 | Table rules, card dividers, mobile tab border |
| Rail | `rail`, `bg-rail` | `#221E1A` | 34, 30, 26 | Sidebar, table headers, mobile header |
| Muted | `muted` | `#5C564E` | 92, 86, 78 | Supporting body copy on paper |
| Slate ink | `slateink` | `#2C3338` | 44, 51, 56 | Reserved darker slate (available; use sparingly) |

**CSS variables (canvas):**

```css
:root {
  --paper: #efe7d9;
  --ink: #1a1714;
  --stamp: #9b2c2c;
  --forest: #1f4d3a;
  --rule: #d6cbb8;
  --rail: #221e1a;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --sdh-bundle: 1; /* StyleRecovery sentinel — production stylesheet loaded */
}
```

**Additional tokens**

| Token | Hex | Role |
| --- | --- | --- |
| Sepia | `#7C5A2B` | Tailwind `sepia`; supporting warm accent (use sparingly) |
| Grid | `#E5D9C6` | Chart grid (Recharts `CartesianGrid` / ring strokes) |
| Inactive (mobile) | `#8A8175` | Inactive tab labels |

### 2.2 Chrome and sidebar

The authenticated web chrome is a two-value theme: **dark rail** + **paper canvas**.

| Token | Hex | Role |
| --- | --- | --- |
| Sidebar / header bar (mobile) | `#221e1a` | Web `<aside>`, mobile `headerStyle.backgroundColor` |
| Paper on dark | `#EFE7D9` | Brand wordmark, active nav pill, mobile header tint |
| White / 50% | `text-white/50` | Eyebrow “Smart Documents Hub” |
| White / 75% | `text-white/75` | Inactive nav |
| White / 60% | `text-white/60` | Operator name block |
| White / 10% | `border-white/10` | Sidebar right border |
| Ink / 10% | `border-ink/10` | Card borders on paper |
| Ink / 15% | `border-ink/15` | Landing aside |
| Ink / 50% | `text-ink/50` | Uppercase legends, empty states |
| Ink / 60% | `text-ink/60` | Header subtitle, captions |
| Ink / 65–75% | `text-ink/65`, `text-ink/70`, `text-ink/75` | Body supporting copy |
| Ink / 90% | `text-ink/90` | Brief and answer body |

### 2.3 Surfaces

| Surface | Background | Foreground | Border |
| --- | --- | --- | --- |
| Marketing landing | Paper | Ink | Ink/10 rules |
| Auth pages | Paper (same family) | Ink | Ink buttons |
| Workspace canvas | Paper | Ink | — |
| Cards, tables, forms | `#FFFFFF` | Ink | Ink/10 |
| Table header | `#221e1a` | Paper | — |
| Sidebar | `#221e1a` | Paper | White/10 |
| Active nav item | Paper | Ink | None (block) |
| Error text | — | Stamp | — |
| Credit footer | Paper | Ink/45 copy | Ink/10 top rule; icon buttons white/80 |

Do **not** introduce a second card background (grey-100, zinc, etc.) on web. White on paper is the only raised surface.

### 2.4 Statistics chart palette

| Series / mark | Hex | Token | Used for |
| --- | --- | --- | --- |
| Uploads | `#1A1714` | Ink | Timeline line |
| Conversions | `#9B2C2C` | Stamp | Timeline line |
| Merges | `#1F4D3A` | Forest | Timeline line |
| OCR jobs | `#7C5A2B` | Sepia (chart-only) | Timeline line |
| Grid | `#E5D9C6` | Warm grid | Cartesian grid |
| Category / type bars | Ink / stamp fills | Ranked meters or vertical bars |
| High confidence | Forest `#1F4D3A` | Quality mix |
| Medium confidence | Sepia `#7C5A2B` | Quality mix |
| Low confidence | Stamp `#9B2C2C` | Quality mix |

`#7C5A2B` is also available as Tailwind `sepia` for OCR series and medium-confidence marks.

### 2.5 Mobile theme

| Element | Value |
| --- | --- |
| Header background | `#221e1a` |
| Header tint | `#EFE7D9` |
| Tab active | `#9B2C2C` (stamp) |
| Tab inactive | `#8A8175` |
| Tab bar background | `#EFE7D9` (paper) |
| Tab bar top border | `#D6CBB8` (rule) |
| User interface style | `light` (`app.json`) |

`#8A8175` is mobile-only inactive chrome. Do not use it for error or CTA.

### 2.6 Semantic color usage

| Meaning | Color | Examples |
| --- | --- | --- |
| Neutral information | Ink | Body, tables, convert confirm |
| Extract / important kicker | Stamp | “Extract & categorize”, “Language model”, section kickers |
| Danger / failure | Stamp (text) | `error` strings, failed jobs (status still ink in tables) |
| Success | Forest or plain ink | Prefer copy (“Key saved”) over green toasts; forest is for charts and rare positive marks |
| Disabled | 50% opacity | Buttons with `disabled:opacity-50` |

There is no dedicated “warning orange.” Do not add one without updating this document. Password-strength step 2 uses **sepia**, not orange.

### 2.7 Contrast notes

- Ink on paper is the body combination.
- Paper on `#221e1a` is the inverse combination for navigation.
- Stamp on paper is for short labels and buttons, not long paragraphs.
- White cards on paper provide only a slight lift; borders (`ink/10`) do the structure.

---

## 3. Typography

### 3.1 Families

| Role | Family | Source |
| --- | --- | --- |
| Display / titles | **Manrope** 700–800, `tracking-tight` (−0.03em) | `next/font/google` as `--font-ui` |
| UI / body | **Manrope** 400–600 | Same family; `body` in `globals.css` |
| Mobile | **Manrope** 400/500/600/700/800 | `@expo-google-fonts/manrope` |

Loaded in `apps/web/src/app/layout.tsx` and `apps/mobile/app/_layout.tsx`. Do not reintroduce a second display serif.

### 3.2 Scale (web)

| Style | Classes (typical) | Use |
| --- | --- | --- |
| Page title | `text-3xl font-bold tracking-tight md:text-4xl` | Convert, OCR, Stats, Settings |
| Marketing hero | `text-4xl font-extrabold tracking-tight md:text-6xl lg:text-7xl leading-[1.05]` | Landing h1 |
| Section title | `text-2xl font-bold tracking-tight` | Cards, JSON header |
| Card title | `text-xl font-bold tracking-tight` | Overview quick links |
| Stat numeral | `text-3xl font-bold tracking-tight` | Overview/Stats cards |
| Body | `text-lg` (landing), `text-sm` / `text-[15px]` (app) | Supporting copy, briefs |
| Eyebrow | `text-[10px]`–`text-xs uppercase tracking-[0.16em]`–`tracking-[0.28em]` | Product name, kickers |
| Table | `text-sm` | Jobs ledger |
| Caption | `text-xs text-ink/60` | Email, storage, model name |

**Tracking:** Tight tracking on titles. Wide tracking is reserved for uppercase eyebrows (`tracking-[0.16em]` to `tracking-[0.28em]`), never for body.

### 3.3 Hierarchy rules

- One `h1` per workspace page, Manrope bold.
- Kickers above titles use stamp or ink/50 uppercase — not a second typeface.
- Briefs and answers: `FormattedText` maps headings to stamp uppercase, lists to disc/decimal, body to 15px ink/90.

---

## 4. Layout and spacing

| Token | Value | Use |
| --- | --- | --- |
| Sidebar width | `232px` (`lg:grid-cols-[232px_minmax(0,1fr)]`) | Authenticated web |
| Workspace canvas | `.canvas` — `px-4 sm:px-5 lg:px-6`, no max-width cap | Feature pages use the full rail |
| Marketing shell | `.page-shell` — `max-w-[1440px] px-4 sm:px-6 lg:px-8` | Landing |
| Feature desk | `.desk` — main column + sticky `22rem` rail from `lg` | Convert, Merge, OCR, Settings |
| File rail | `.file-rail` — sticky under the header | Q&A / Practice picker |
| Card padding | `p-5` | White cards |
| Section gaps | `mt-6`, `gap-4` / `gap-5` | Vertical rhythm |

**Grid:** Overview stats `sm:grid-cols-2 xl:grid-cols-4`; landing capabilities `sm:grid-cols-2 lg:grid-cols-3`; stats charts `lg:grid-cols-2`.

**Radius:** Cards `rounded-xl` (~1rem). Buttons, chips, and fields `rounded-lg` (~0.65rem). Pills and meters `rounded-full`. Match UMKM Hub’s soft geometry without cloning its green theme.

**Shadow:** Soft lift only — `shadow-soft` on cards, `shadow-lift` on hover. Do not add heavy drop shadows.

---

## 5. Components

### 5.1 Buttons

| Variant | Appearance | Use |
| --- | --- | --- |
| Stamp filled | `bg-stamp px-5 py-2.5 text-sm font-medium text-paper` | OCR extract, landing “Start processing”, destructive-adjacent primary |
| Ink filled | `bg-ink px-5 py-2 text-paper` (or `px-4 py-2`) | Convert, merge, register, save settings |
| Ink outline | `border border-ink px-5 py-3 text-sm` | Secondary (demo login, copy JSON, format chips idle) |
| Nav text | Sidebar link | Navigation |
| Text / underline | `text-sm underline` | Mobile sign out in header |
| Chip selected | `bg-ink px-3 py-1.5 text-sm text-paper` | Convert target |
| Chip idle | `border border-ink px-3 py-1.5 text-sm` | Convert target |

Disabled: `disabled:opacity-50`. Minimum copy: verb + object (“Extract & categorize”, “Sign out”).

### 5.2 Navigation

**Web sidebar**

- Dark rail, product eyebrow, “Workspace” Manrope title, operator avatar initial at the foot.
- Grouped items: **Desk** (Overview); **Process** (Convert, Merge, OCR); **Read** (Q&A, Practice); **Workspace** (Library, Statistics, Settings).
- Active: paper background, ink text, rounded-lg. Match is exact path or prefix except Overview (`/app`).
- Header chip: “Model on” when Groq is configured, otherwise a link to Settings.
- Drawer on small screens; sticky 232px column from `lg`.

**Mobile tabs**

- Home, Convert, Merge, OCR, Q&A, Library, Stats, Settings.
- Stamp active tint; paper bar.

### 5.3 Cards and tables

- White surface, hairline ink/10 border, inset highlight, soft lift shadow. Overflow clipped so headers stay square.
- **Head / body / foot:** `.card-head` (paper wash), `.card-body`, `.card-foot`. Kickers in stamp, titles Manrope bold.
- Interactive cards (`.card-hover`, `StatCard`, overview shortcuts) lift 3px and show a stamp hairline.
- Table header `#221e1a` / paper; row hover `table-row` (paper/70).
- File type marks (`FileTypeMark`) sit beside filenames in lists and the library.
- Convert / Merge / OCR use numbered `StepLabel`s (files → action → result), with the action living in the card footer.
- Empty state: centered card with a folder mark, one operational sentence, and a primary action.

### 5.4 Forms

- Settings: white panel with three sections — **Profile**, **Password**, **Language model**. Stamp kickers; Manrope titles. Web hash `#profile` / `#password` / `#model`. Mobile uses `SegmentedTabs`.
- Inputs inherit Manrope; keep borders ink/10 or native.
- **PasswordField** (web) and **SecretField** (mobile): masked input plus Show / Hide (`.field-secret` / `.field-secret-toggle`). Never echo a stored hash or a Groq key after save; show `hint` instead. Hide the browser’s native reveal control (`::-ms-reveal`).
- Password strength meter (Settings only): three segments. Score 1 = stamp, score 2 = sepia, score 3 = forest. Labels: “Too short”, “Usable”, “Strong enough for this desk.” Client hint only.
- Groq key field uses the same secret pattern. Model choices are labeled radios (GPT-OSS 120B / 20B / Qwen 3.6 27B).

### 5.5 Uploader and document list

Shared web component `Uploader.tsx` / `DocumentList`.

- Label as legend (`Add source files`).
- Selected rows must be obvious (ink treatment); merge order is the selection order plus move controls.

### 5.6 OCR JSON panel

- Category kicker in stamp, pretty-printed JSON in a readable mono or default pre on white.
- Actions: Copy JSON, download `.extracted.json`.
- Completeness and confidence as percents beside the title.

### 5.7 Document Q&A (`DocumentAi`)

- Gate: if Groq not configured, explain and link to Settings — do not show a fake composer.
- Suggested questions from `QUESTION_STARTERS` (plain operational questions).
- Thread scrolls; operator messages vs assistant `FormattedText`.
- Busy states: “Writing a brief…” / pending question text — not skeleton theater.

### 5.8 Practice (`DocumentPractice`)

- Same Groq gate as Q&A when the page is standalone; on document detail the Q&A gate is enough.
- Count chips 6 / 8 / 12; generate replaces the set.
- One question at a time. Multiple-choice submits on tap. Short answer uses Check answer.
- Feedback (Correct / Not yet + explanation) stays until Continue, including the last question.
- Topic bars use forest when mastered, ink otherwise. No confetti.

### 5.9 Statistics

- KPI cards identical in structure to Overview (`label` uppercase, Manrope numeral).
- Sticky **StatsToolbar**: Existing / Deleted / All scope chips with counts; section jump (Overview, Activity, Pipeline, Quality, Library).
- Line chart 14-day activity; bar charts for category, file type, language.
- Tooltip/legend allowed (Recharts default); grid `#E5D9C6`.

### 5.10 Landing

- Header: product name eyebrow, Sign in, filled ink “Open workspace”.
- Hero: stamp kicker “Document intelligence”, extra-bold Manrope headline, body ink/75, stamp CTA + outline secondary.
- Aside: white card “Accepted sources”.
- Capability strip: numbered kickers 01–06, bold titles, top hairline `border-t border-ink/10`.

### 5.11 Confirm dialog, credit footer, and style recovery

- Destructive library delete uses `ConfirmDialog` (web). Do not fire `DELETE` or bulk-delete without an explicit confirm.
- **CreditFooter** sits on the landing page, login, register, authenticated workspace chrome, and every mobile `Screen`. Copy: “Developed, managed, and maintained by Rifqi Tjahyono,” with LinkedIn and website icon links. Muted ink; do not turn it into a marketing banner.
- `StyleRecovery` reloads once in production if `--sdh-bundle` is missing (stale HTML after redeploy). Do not enable that path in development.

### 5.12 Library filters

- Facets: search, kind, format, classified type, OCR yes/no, sort.
- Active filters summarize as removable chips on small screens.
- Client-side only; do not invent a filtered list API unless a later PRD requires it.

---

## 6. Iconography and imagery

- Web navigation uses **lucide-react** icons beside labels for scanability. Labels remain required; do not ship icon-only primary nav.
- Below `lg`, the web rail becomes a slide-over drawer with a menu button in the sticky header.
- No product illustration system in 1.0.0. Do not add 3D document heroes.
- Favicon / app icon: not specified in source; if added, use paper field with stamp mark, not a generic blue file glyph.

---

## 7. Motion

- Focus ring: 2px stamp outline, 2px offset (`:focus-visible`).
- Hover/press transitions: 150ms ease-out on buttons, chips, nav, and cards. Honor `prefers-reduced-motion`.
- Polling is 1s while jobs run (up to 90s) — no progress bar component; use button label “Reading…” / busy flags.
- Clipboard confirmation flips label to “Copied” for 1.5s.
- Charts: Recharts monotone lines, `dot={false}` on the timeline.

Keep motion functional. Do not add bounce or confetti.

---

## 8. Copy tone

| Do | Do not |
| --- | --- |
| “Write a brief of an imported file” | “Unleash AI on your docs” |
| “The file does not say.” | “I’m not sure, but…” |
| “Extract & categorize” | “Magic scan” |
| “Document processing console” | “Command center” |
| Sentence case for buttons and stories | Title Case Everywhere |

Voice: calm, specific, operations English. See LLM prompts in `apps/api/app/routers/llm.py` for the same tone.

---

## 9. Accessibility

- `html lang="en"`.
- Do not rely on color alone for job status; status is written (`queued`, `processing`, `completed`, `failed`).
- Buttons have text labels, not icon-only in primary flows.
- Contrast: ink on paper and paper on `#221e1a` are the approved pairs.
- Mobile permission strings explain camera and library use in `app.json`.
- Hit targets: tab bar and `py-2` nav links; do not shrink chips below `px-3 py-1.5`.

Known gaps (do not pretend they are done): empty tables still need a dedicated empty-state illustration. Improvements must add tokens here first.

---

## 10. Component inventory (web routes)

| Screen | Key components | Palette notes |
| --- | --- | --- |
| `/` | Header, hero, capability grid, sources aside, `CreditFooter` | Stamp CTA |
| `/login`, `/register` | Auth form, `PasswordField`, ink submit, `CreditFooter` | Paper canvas |
| `/app` | Stat cards, quick links, jobs table | Dark table header |
| `/app/documents` | `LibraryFilters`, table, View, Details, bulk delete + `ConfirmDialog` | Filter chips |
| `/app/documents/[id]` | `DocumentViewer`, `DocumentDetails`, `DocumentActions`, OCR, `DocumentAi`, `DocumentPractice` | |
| `/app/stats` | `StatsToolbar`, `StatsDashboard` | Chart palette §2.4; scope chips |
| `/app/settings` | Profile / Password / Language model; `PasswordField`; strength meter | Hash sections |
| `/app/convert` | `FilePickerRail` / Uploader, chips, ink convert | Chip selection ink |
| `/app/merge` | `MergePacketBuilder`, order controls | |
| `/app/ocr` | Uploader, stamp extract, JSON panel | Stamp primary |
| `/app/ask` | File picker + `DocumentAi` | |
| `/app/practice` | File picker + `DocumentPractice` | Forest topic bars when mastered |

---

## 11. Adding a token

1. Add the hex to `tailwind.config.ts` (and CSS variables if used on `body`).
2. Add a row to §2 of this document (token, hex, role).
3. If it is chart-only, say so.
4. Do not add a second primary red. Stamp is the only red.

---

## 12. Theme summary poster

| Layer | Colors |
| --- | --- |
| Canvas | Paper `#EFE7D9` |
| Text | Ink `#1A1714` |
| Accent / extract / error | Stamp `#9B2C2C` |
| Operational / merge | Forest `#1F4D3A` |
| Rules | Rule `#D6CBB8` |
| Inverse chrome | `#221e1a` + Paper |
| Raised surface | White + Ink/10 border + `shadow-soft` |
| Type | Manrope 400–800 |
