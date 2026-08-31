# Smart Documents Hub — Product Documentation Set

**Product:** Smart Documents Hub  
**Version:** 1.0.0 plus Unreleased (practice, Groq catalog, preview, soft delete, statistics scope, account settings)  
**Audience:** Product, engineering, design, operations, and compliance stakeholders  
**Status:** Current as of 31 August 2026 (web console, Expo mobile clients, and FastAPI core)

This folder is the canonical product documentation set for Smart Documents Hub. It describes what the product is, who it serves, how it behaves, which variables and metrics it exposes, and the limits that govern further development.

Use the root [README](../README.md) for installation and day-to-day engineering. Use this set for product definition, requirements, measurement, and design.

---

## How to read this set

| If you need… | Start here |
| --- | --- |
| A full product brief | [Product documentation](./PRODUCT.md) |
| Requirements, scope, and acceptance | [Product requirements (PRD)](./PRD.md) |
| Who the product is for | [User personas](./PERSONAS.md) |
| Jobs to be done, as stories | [User stories](./USER_STORIES.md) |
| Named fields, formulas, and examples | [Variables catalog](./VARIABLES.md) |
| Product KPIs and team OKRs | [Metrics and OKRs](./METRICS.md) |
| Visual language and components | [Design guidelines](./DESIGN_GUIDELINES.md) |
| Requirement → feature → test mapping | [Traceability matrix](./TRACEABILITY.md) |
| Hard limits and non-goals | [Guardrails](./GUARDRAILS.md) |
| Historical development log | [Changelog](../CHANGELOG.md) |
| Runtime architecture | [Architecture](./ARCHITECTURE.md) |
| HTTP contract | [API reference](./API.md) |
| Persistence and entities | [Data model](./DATA_MODEL.md) |
| OCR JSON contract | [Extraction schema](./EXTRACTION_SCHEMA.md) |
| Capability catalog | [Features](./FEATURES.md) |
| Operating rules | [Business guidelines](./BUSINESS_GUIDELINES.md) |
| Stack and engineering practice | [Technical guidelines](./TECH_GUIDELINES.md) |
| Shared vocabulary | [Glossary](./GLOSSARY.md) |
| How this documentation is written | [Documentation standard](./DOCUMENTATION_STANDARD.md) |

---

## Product in one paragraph

Smart Documents Hub is a workspace for turning inbound files into usable packets and structured facts. Operators upload images and office documents, convert or merge them into PDF (or export PDF into office and image formats), run OCR with document-type classification, download a complete extraction JSON file, optionally write a language-model brief, ask questions about a file, and generate practice questions to master its topics. Convert and merge outputs are classified automatically so they are ready for Q&A and Practice. The same FastAPI service powers a Next.js console and an Expo iOS/Android app. Operators can update their display name and password from Settings. Workspace statistics show volume, quality, job pipeline, library composition, OCR text volume, language-model engagement, and fourteen-day activity, with a scope toggle for existing, deleted, or all files.

---

## Current surface

| Surface | Path | Primary jobs |
| --- | --- | --- |
| Marketing landing | Web `/` | Explain capabilities and open a workspace |
| Authentication | Web `/login`, `/register`; mobile login | Register, sign in, obtain a JWT |
| Overview | Web `/app`; mobile Home | Volume snapshot and recent jobs |
| Convert | Web `/app/convert`; mobile Convert | Upload → choose target → download |
| Merge | Web `/app/merge`; mobile Merge | Order sources → merge to PDF |
| OCR | Web `/app/ocr`; mobile OCR | Extract, classify, copy/download JSON |
| Q&A | Web `/app/ask`; mobile Q&A; document detail | Brief a file and ask about it |
| Practice | Web `/app/practice`; mobile Q&A Practice mode; document detail | Generate questions from a file and master its topics |
| Library | Web `/app/documents` and `/app/documents/[id]`; mobile Library tab and `/document/[id]` | Browse, filter, **Details**, **view originals**, download, soft-delete, inspect OCR, ask |
| Statistics | Web `/app/stats`; mobile Stats | Operational dashboards with Existing / Deleted / All scope |
| Settings | Web `/app/settings`; mobile Settings | Profile (display name), password, Groq API key and model |
| API | `http://localhost:8000/docs` | OpenAPI for the same capabilities |

---

## Documentation principles

1. **Describe the product as shipped.** Statements in this set match the current source under `apps/api`, `apps/web`, and `apps/mobile`.
2. **Name variables once.** The [variables catalog](./VARIABLES.md) is the glossary of fields, formulas, and UI locations. Other documents refer to those names rather than inventing synonyms.
3. **Separate intent from implementation.** The PRD and stories say *what* must be true. Architecture and technical guidelines say *how* it is built.
4. **Trace every requirement.** The [traceability matrix](./TRACEABILITY.md) links personas, stories, features, APIs, source files, and tests.
5. **State limits explicitly.** The [guardrails](./GUARDRAILS.md) document is the source of truth for technical and business constraints.

Questions about a field, formula, or screen should be answerable from this set without reading the source. The source remains authoritative when a document and the code disagree; in that case, update the document.
