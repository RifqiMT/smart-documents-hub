# Documentation Standard

**Product:** Smart Documents Hub  
**Applies to:** Product documentation in `docs/`, the root README and changelog, OpenAPI descriptions, schema field text, and module docstrings in source.  
**Aligned with source:** 31 August 2026

This standard exists so product, design, and engineering can share one vocabulary. New pages, APIs, and fields should be documented in the same shape as the files already in this folder.

---

## 1. Purpose

Documentation for Smart Documents Hub must let a new teammate answer, without tribal knowledge:

- What the product is and is not.
- Who it is for, and which job each persona is doing.
- Which features exist, and which stories they satisfy (including account profile and password).
- What every important variable means, how it is calculated, where it appears, and an example.
- How success is measured (product metrics and OKRs).
- How the interface looks and behaves.
- How a requirement maps to code and tests.
- What the team must not do, technically or commercially.

---

## 2. File inventory (required)

| Document | Location | Required content |
| --- | --- | --- |
| README | `/README.md` | Overview, benefits, stack, features, local and Docker start, layout, security, links into `docs/` |
| Changelog | `/CHANGELOG.md` | Keep a Changelog format, newest first, versioned |
| Documentation index | `docs/README.md` | Navigation and reading order |
| Product documentation | `docs/PRODUCT.md` | Positioning, benefits, capabilities, journeys, stack |
| PRD | `docs/PRD.md` | Problem, goals, scope, requirements, acceptance, risks |
| Personas | `docs/PERSONAS.md` | Named personas with goals, context, frustrations, success |
| User stories | `docs/USER_STORIES.md` | ID, persona, story, acceptance, mapping to features |
| Variables | `docs/VARIABLES.md` | Name, friendly name, definition, formula, location, example; relationship charts |
| Metrics | `docs/METRICS.md` | Product KPIs and team OKRs with formulas and owners |
| Design guidelines | `docs/DESIGN_GUIDELINES.md` | Palette, type, components, motion, chart colors, mobile |
| Traceability | `docs/TRACEABILITY.md` | Requirement ↔ story ↔ API ↔ source ↔ test |
| Guardrails | `docs/GUARDRAILS.md` | Hard limits, non-goals, safety, data handling |
| Architecture | `docs/ARCHITECTURE.md` | Runtime, jobs, storage, clients |
| API | `docs/API.md` | Endpoints, auth, payloads |
| Data model | `docs/DATA_MODEL.md` | Entities and relationships |
| Extraction schema | `docs/EXTRACTION_SCHEMA.md` | OCR JSON contract |
| Features | `docs/FEATURES.md` | Capability catalog |
| Business guidelines | `docs/BUSINESS_GUIDELINES.md` | Operating rules |
| Technical guidelines | `docs/TECH_GUIDELINES.md` | Stack, conventions, scale path |
| Glossary | `docs/GLOSSARY.md` | Terms used across the set |

---

## 3. Voice and wording

Write in complete professional sentences. Prefer the product’s own UI language:

| Prefer | Avoid |
| --- | --- |
| Workspace | Platform / portal (unless describing deployment) |
| Operator | User (when the persona is the desk operator) |
| Brief | Summary (except the API field `summary`) |
| Extracted JSON | “AI output” |
| Language model / Groq | Generic “AI” as a feature name |
| Document type / category | “Label” without context |

Rules:

- Use the **variable name** in `code` and the **friendly name** in prose.
- State formulas as equations, then in words.
- Give at least one concrete example per variable.
- Do not invent capabilities that are not in source.
- Demo credentials may be documented; production secrets must not.

---

## 4. Variable catalog format

Every catalog row must include:

| Column | Meaning |
| --- | --- |
| Variable name | Canonical identifier as it appears in code, JSON, or environment |
| Friendly name | Phrase used in UI or stakeholder conversation |
| Definition | What the value represents |
| Formula | How it is produced, or “Assigned” / “User input” / “System generated” |
| Location in the apps | API path, database table, and UI screen |
| Example | A realistic value |

Group variables by domain (identity, documents, jobs, OCR, extraction JSON, statistics, settings, configuration). Include at least one relationship chart showing how variables feed one another.

---

## 5. Source-code documentation

Source must carry the same names and meanings as this set:

- **FastAPI:** application description, OpenAPI tags, and route summaries.
- **Pydantic schemas:** `Field(description=...)` on public request and response fields.
- **Settings:** documented environment variables in `.env.example` and `docs/VARIABLES.md`.
- **SQLAlchemy models:** class docstrings that name the table’s role.
- **Python modules:** a short module docstring stating purpose.
- **TypeScript API types:** comments only where a field’s meaning is not obvious from the name.

Do not add narrating comments that restate the next line of code.

---

## 6. Change control

When a feature, field, formula, limit, color, or endpoint changes:

1. Update the source (schema, UI copy, or config).
2. Update `docs/VARIABLES.md` if a field or formula changed.
3. Update the PRD, features, stories, and traceability if scope changed.
4. Update design guidelines if visual tokens changed.
5. Add a changelog entry under Unreleased (or the next version).
6. Adjust guardrails if a limit moved.
7. Set the **Status** date on `docs/README.md` to the day the set was last aligned with source.

The changelog follows [Keep a Changelog](https://keepachangelog.com/) and [Semantic Versioning](https://semver.org/). Source remains authoritative when a document and the code disagree; in that case, update the document.

---

## 7. Diagrams

Use Mermaid for relationship, sequence, and entity charts so the diagrams stay in Git and render in GitHub, Cursor, and most Markdown previews. Keep node IDs stable (`User`, `OcrResult`, `completeness`) so later edits do not break references.
